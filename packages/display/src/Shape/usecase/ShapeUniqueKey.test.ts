import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Shape } from "../../Shape";
import { renderQueue } from "@next2d/render-queue";
import { $cacheStore } from "@next2d/cache";
import { execute } from "./ShapeGenerateRenderQueueUseCase";

describe("Shape の uniqueKey", () =>
{
    const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
    const color = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
    let savedBuffer: Float32Array;
    let savedOffset: number;
    const draw = (shape: Shape): void => {
        renderQueue.offset = 0;
        execute(shape, matrix, color, 800, 600);
    };
    const bitmap = (rgba: number[], buffer = new Uint8Array(rgba)): Shape => {
        const shape = new Shape();
        shape.setBitmapBuffer(1, 1, buffer);
        draw(shape);
        return shape;
    };
    beforeEach(() => {
        savedBuffer = renderQueue.buffer;
        savedOffset = renderQueue.offset;
        renderQueue.buffer = new Float32Array(4096);
        renderQueue.offset = 0;
        $cacheStore.$removeIds.length = 0;
    });
    afterEach(() => {
        renderQueue.buffer = savedBuffer;
        renderQueue.offset = savedOffset;
        $cacheStore.$removeIds.length = 0;
    });

    // 青 (0,0,120) と緑 (8,248,8) の 1x1 画像は、以前の 24bit ハッシュが同じ値 (8710755) になり、
    // 後から描いた緑が青のテクスチャで描かれていた
    it("ハッシュが同じになる別々の画像は、別の uniqueKey になる", () =>
    {
        const blue = bitmap([0, 0, 120, 255]);
        const green = bitmap([8, 248, 8, 255]);
        expect(blue.uniqueKey).not.toBe(green.uniqueKey);
    });

    it("同じ Uint8Array を渡した Shape は、同じ uniqueKey になる (テクスチャを共有する)", () =>
    {
        const buffer = new Uint8Array([10, 20, 30, 255]);
        expect(bitmap([], buffer).uniqueKey).toBe(bitmap([], buffer).uniqueKey);
    });

    it("形が同じ図形は同じ uniqueKey、違えば別の uniqueKey になる", () =>
    {
        const rect = (width: number): Shape => {
            const shape = new Shape();
            shape.graphics.beginFill(0x3399ff).drawRect(0, 0, width, 30).endFill();
            draw(shape);
            return shape;
        };
        const a = rect(20);
        expect(rect(20).uniqueKey).toBe(a.uniqueKey);
        expect(rect(21).uniqueKey).not.toBe(a.uniqueKey);
    });

    it("描き直して誰も使わなくなった形は、Worker に削除を送る", () =>
    {
        const shape = new Shape();
        shape.graphics.beginFill(0x123456).drawRect(0, 0, 17, 19).endFill();
        draw(shape);
        const oldKey = shape.uniqueKey;

        shape.graphics.clear();
        expect($cacheStore.$removeIds).toContain(+oldKey);

        shape.graphics.beginFill(0x123456).drawRect(0, 0, 23, 29).endFill();
        draw(shape);
        expect(shape.uniqueKey).not.toBe(oldKey);
    });
});
