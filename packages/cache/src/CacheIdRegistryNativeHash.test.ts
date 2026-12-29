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

    it("大きな画像は一部の区間だけを調べる。渡し直された配列が書き換わっていれば、必ず別の ID になる", async () =>
    {
        const sizes: number[] = [];
        const registry = await load((buffer) => {
            sizes.push(buffer.length);
            let sum = 1;
            const bits = new Uint32Array(buffer.buffer, buffer.byteOffset, buffer.length);
            for (let idx = 0; idx < bits.length; ++idx) { sum = Math.imul(sum ^ bits[idx], 31) }
            return sum >>> 1;
        });
        const width = 256, height = 256;
        const buffer = new Uint8Array(width * height * 4).fill(9);

        const first = registry.acquireBitmap({}, buffer, width, height);
        expect(sizes).toEqual([32 * 1024 / 4]);

        // 区間の外の 1 バイトだけを書き換える
        buffer[1024 + 100] = 1;
        const second = registry.acquireBitmap({}, buffer, width, height);
        expect(second).not.toBe(first);

        // 一度渡し直した配列は、書き換えの有無を確かに見分ける
        expect(registry.acquireBitmap({}, buffer, width, height)).toBe(second);
        buffer[1024 + 101] = 1;
        expect(registry.acquireBitmap({}, buffer, width, height)).not.toBe(second);
    });

    it("表示した後に書き換えた大きな画像を、書き換えた後と同じ中身の別の画像と取り違えない", async () =>
    {
        const registry = await load(hash);
        const width = 256, height = 256;
        const buffer = new Uint8Array(width * height * 4).fill(9);
        const first = registry.acquireBitmap({}, buffer, width, height);

        // 区間の外だけを、渡し直さずに書き換える
        buffer[1024 + 100] = 1;
        const second = registry.acquireBitmap({}, buffer.slice(), width, height);
        expect(second).not.toBe(first);

        // 全体を調べて登録した画像とは、同じ中身なら ID を共有する
        expect(registry.acquireBitmap({}, buffer.slice(), width, height)).toBe(second);
    });

    it("区間の外だけが違う画像が多くても、全体を調べるのは 1 枚につき 1 回だけ", async () =>
    {
        let whole = 0;
        const width = 256, height = 256, count = 12;
        const registry = await load((buffer) => {
            if (buffer.length === width * height) {
                whole++;
                return new Uint32Array(buffer.buffer, buffer.byteOffset, buffer.length)[300];
            }
            return 7;
        });
        const ids = new Set<string>();
        for (let idx = 0; idx < count; ++idx) {
            const image = new Uint8Array(width * height * 4);
            image[300 * 4] = idx + 1;
            ids.add(registry.acquireBitmap({}, image, width, height));
        }
        expect(ids.size).toBe(count);
        // 1 枚目は比べる相手がいないので、全体を調べない
        expect(whole).toBe(count - 1);
    });
});
