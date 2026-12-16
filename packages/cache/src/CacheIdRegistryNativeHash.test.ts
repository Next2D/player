import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CacheIdRegistry as Registry } from "./CacheIdRegistry";

// 実行環境のハッシュ (__next2dShape.hash) はモジュールを読み込んだときに見つけるので、
// テストごとにグローバルへ置いてから読み込み直す
const load = async (hash: (buffer: Float32Array) => number): Promise<Registry> =>
{
    (globalThis as unknown as { "__next2dShape"?: unknown }).__next2dShape = { hash };
    vi.resetModules();
    const { CacheStore } = await import("./CacheStore");
    const { CacheIdRegistry } = await import("./CacheIdRegistry");
    return new CacheIdRegistry(new CacheStore());
};

describe("CacheIdRegistry (実行環境のハッシュ)", () =>
{
    let hash: ReturnType<typeof vi.fn<(buffer: Float32Array) => number>>;
    beforeEach(() => {
        // すべて同じ値を返す = どの内容もぶつかる、いちばん厳しいハッシュ
        hash = vi.fn<(buffer: Float32Array) => number>(() => 7);
    });
    afterEach(() => {
        delete (globalThis as unknown as { "__next2dShape"?: unknown }).__next2dShape;
        vi.resetModules();
    });

    it("画像と図形のハッシュに実行環境の計算を使う (画像は同じメモリを Float32Array として渡す)", async () =>
    {
        const registry = await load(hash);
        const pixels = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
        registry.acquireBitmap({}, pixels, 2, 1);
        registry.acquireVector({}, new Float32Array([1, 2, 3]));

        expect(hash).toHaveBeenCalledTimes(2);
        const passed = hash.mock.calls[0][0];
        expect(passed).toBeInstanceOf(Float32Array);
        expect(passed.buffer).toBe(pixels.buffer);
        expect(passed.length).toBe(2);
    });

    it("ハッシュがぶつかっても、中身の違うものは別の ID、同じものは同じ ID になる", async () =>
    {
        const registry = await load(hash);
        const blue  = registry.acquireBitmap({}, new Uint8Array([0, 0, 120, 255]), 1, 1);
        const green = registry.acquireBitmap({}, new Uint8Array([8, 248, 8, 255]), 1, 1);
        expect(blue).not.toBe(green);
        expect(registry.acquireBitmap({}, new Uint8Array([0, 0, 120, 255]), 1, 1)).toBe(blue);

        const a = registry.acquireVector({}, new Float32Array([1, 2, 3]));
        expect(registry.acquireVector({}, new Float32Array([1, 2, 4]))).not.toBe(a);
        expect(registry.acquireVector({}, new Float32Array([1, 2, 3]))).toBe(a);
    });

    it("4 バイト境界に揃っていない画像は JavaScript で計算する", async () =>
    {
        const registry = await load(hash);
        const a = registry.acquireBitmap({}, new Uint8Array([1, 2, 3, 4, 5]), 5, 1);
        expect(hash).not.toHaveBeenCalled();
        expect(registry.acquireBitmap({}, new Uint8Array([1, 2, 3, 4, 5]), 5, 1)).toBe(a);
        expect(registry.acquireBitmap({}, new Uint8Array([1, 2, 3, 4, 6]), 5, 1)).not.toBe(a);
    });

    it("実行環境が計算できなかった (-1) ときは JavaScript で計算する", async () =>
    {
        const registry = await load(vi.fn(() => -1));
        const a = registry.acquireBitmap({}, new Uint8Array([1, 2, 3, 4]), 1, 1);
        expect(registry.acquireBitmap({}, new Uint8Array([1, 2, 3, 4]), 1, 1)).toBe(a);
        expect(registry.acquireBitmap({}, new Uint8Array([1, 2, 3, 5]), 1, 1)).not.toBe(a);
    });
});
