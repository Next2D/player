import { beforeEach, describe, expect, it } from "vitest";
import { CacheStore } from "./CacheStore";
import { CacheIdRegistry } from "./CacheIdRegistry";

describe("CacheIdRegistry", () =>
{
    let store: CacheStore;
    let registry: CacheIdRegistry;
    beforeEach(() => {
        store = new CacheStore();
        registry = new CacheIdRegistry(store);
    });

    // 青 (0,0,120) と緑 (8,248,8) の 1x1 画像は、以前の 24bit ハッシュが同じ値になる
    const blue  = (): Uint8Array => new Uint8Array([0, 0, 120, 255]);
    const green = (): Uint8Array => new Uint8Array([8, 248, 8, 255]);

    it("中身の違う画像は、ハッシュが同じでも別の ID になる", () =>
    {
        const a = registry.acquireBitmap({}, blue(), 1, 1);
        const b = registry.acquireBitmap({}, green(), 1, 1);
        expect(a).not.toBe(b);
    });

    it("同じ Uint8Array と、中身が同じ別の Uint8Array は同じ ID になる", () =>
    {
        const buffer = blue();
        const a = registry.acquireBitmap({}, buffer, 1, 1);
        expect(registry.acquireBitmap({}, buffer, 1, 1)).toBe(a);
        expect(registry.acquireBitmap({}, blue(), 1, 1)).toBe(a);
        expect(registry.size).toBe(1);
    });

    it("大きさが違えば、中身のバイトが同じでも別の ID になる", () =>
    {
        const bytes = new Uint8Array(16);
        expect(registry.acquireBitmap({}, bytes, 4, 1)).not.toBe(registry.acquireBitmap({}, bytes.slice(), 2, 2));
    });

    it("大きな画像は、ハッシュに使う区間の外だけが違っても別の ID になり、中身が同じなら配列の位置に関わらず同じ ID になる", () =>
    {
        // 256x256 (256 KiB)。ハッシュは 32 区間 x 1024 バイトだけから作る
        const width = 256, height = 256, bytes = width * height * 4;
        const image = (): Uint8Array => {
            const data = new Uint8Array(bytes);
            for (let idx = 0; idx < bytes; ++idx) { data[idx] = idx * 31 & 0xff }
            return data;
        };
        const a = registry.acquireBitmap({}, image(), width, height);

        // 区間と区間の間 (最初の区間の終わりから少し先) の 1 バイトだけ違う
        const other = image();
        other[1024 + 100] ^= 0xff;
        expect(registry.acquireBitmap({}, other, width, height)).not.toBe(a);

        // 同じ中身を、4 バイト境界に揃っていない位置から始まる配列で渡す
        const shifted = new Uint8Array(bytes + 1).subarray(1);
        shifted.set(image());
        expect(registry.acquireBitmap({}, shifted, width, height)).toBe(a);
    });

    it("同じ Uint8Array を書き換えて渡し直すと、別の ID になる", () =>
    {
        const buffer = blue();
        const a = registry.acquireBitmap({}, buffer, 1, 1);
        buffer.set([8, 248, 8, 255]);
        expect(registry.acquireBitmap({}, buffer, 1, 1)).not.toBe(a);
    });

    it("図形は中身で、文字列のキーは完全一致で同じ ID になる", () =>
    {
        const v = registry.acquireVector({}, new Float32Array([1, 2, 3]));
        expect(registry.acquireVector({}, new Float32Array([1, 2, 3]))).toBe(v);
        expect(registry.acquireVector({}, new Float32Array([1, 2, 4]))).not.toBe(v);
        const k = registry.acquireKey({}, "c:1:5");
        expect(registry.acquireKey({}, "c:1:5")).toBe(k);
        expect(registry.acquireKey({}, "c:1:6")).not.toBe(k);
    });

    it("ID は負の数 (0 以上の instanceId と重ならない)", () =>
    {
        expect(+registry.acquireKey({}, "a")).toBeLessThan(0);
        expect(+registry.acquireBitmap({}, blue(), 1, 1)).toBeLessThan(0);
    });

    it("全員が手放すまで ID は残り、手放したら Worker に削除を送る", () =>
    {
        const first = {};
        const second = {};
        const id = registry.acquireBitmap(first, blue(), 1, 1);
        registry.acquireBitmap(second, blue(), 1, 1);
        store.set(id, "0", true);

        registry.release(first);
        expect(store.$removeIds).toEqual([]);
        expect(store.has(id)).toBe(true);

        registry.release(second);
        expect(store.$removeIds).toEqual([+id]);
        expect(store.has(id)).toBe(false);
        expect(registry.size).toBe(0);
    });

    it("削除待ちのキャッシュも消すので、使い回した ID が後から消されない", () =>
    {
        const owner = {};
        const id = registry.acquireKey(owner, "a");
        store.set(id, "0", true);
        store.removeTimer(id);
        registry.release(owner);
        store.$removeIds.length = 0;

        registry.flush();
        expect(registry.acquireKey({}, "b")).toBe(id);
        store.set(id, "0", true);
        store.removeTimerScheduledCache();
        expect(store.$removeIds).toEqual([]);
        expect(store.has(id)).toBe(true);
    });

    it("手放した ID は、削除を送る (flush) までは使い回さない", () =>
    {
        const owner = {};
        const id = registry.acquireKey(owner, "a");
        registry.release(owner);
        expect(registry.acquireKey({}, "b")).not.toBe(id);
        registry.flush();
        expect(registry.acquireKey({}, "c")).toBe(id);
    });

    it("持ち主に別の ID を付け直すと、前の ID を手放す", () =>
    {
        const owner = {};
        const a = registry.acquireVector(owner, new Float32Array([1]));
        registry.acquireVector(owner, new Float32Array([2]));
        expect(store.$removeIds).toEqual([+a]);
        // 同じ ID を付け直しても消えない
        const b = registry.acquireKey(owner, "k");
        registry.acquireKey(owner, "k");
        expect(store.$removeIds).not.toContain(+b);
        expect(registry.size).toBe(1);
    });

    it("左端の列が同じまま中央を書き換えた同じ Uint8Array でも、別の ID になる", () =>
    {
        const buffer = new Uint8Array(64 * 64 * 4).fill(255);
        const a = registry.acquireBitmap({}, buffer, 64, 64);
        for (let y = 8; y < 56; ++y) {
            buffer.fill(0, (y * 64 + 8) * 4, (y * 64 + 56) * 4);
        }
        expect(registry.acquireBitmap({}, buffer, 64, 64)).not.toBe(a);
    });

    it("大きな Uint8Array の 1 バイトだけを書き換えても別の ID になり、書き換えなければ同じ ID のまま", () =>
    {
        const buffer = new Uint8Array(512 * 512 * 4).fill(255);
        const a = registry.acquireBitmap({}, buffer, 512, 512);
        expect(registry.acquireBitmap({}, buffer, 512, 512)).toBe(a);
        for (const position of [0, 1100, 500001, buffer.length - 1]) {
            const before = registry.acquireBitmap({}, buffer, 512, 512);
            buffer[position] ^= 1;
            expect(registry.acquireBitmap({}, buffer, 512, 512)).not.toBe(before);
        }
    });

    it("描画データを作る間は同じ配列を 1 回だけ調べ、次の回には書き換えに気づく", () =>
    {
        const buffer = new Uint8Array(64 * 64 * 4).fill(255);
        registry.beginPass();
        const a = registry.acquireBitmap({}, buffer, 64, 64);
        expect(registry.acquireBitmap({}, buffer, 64, 64)).toBe(a);
        registry.endPass();

        buffer.fill(0, 8000, 9000);
        registry.beginPass();
        expect(registry.acquireBitmap({}, buffer, 64, 64)).not.toBe(a);
        registry.endPass();
    });
});
