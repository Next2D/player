import { execute } from "./ShapeRenderRecordStoreService";
import { Shape } from "../../Shape";
import { renderQueue } from "@next2d/render-queue";
import { describe, expect, it } from "vitest";

describe("ShapeRenderRecordStoreService.js test", () =>
{
    it("stores the generated part of the render queue", () =>
    {
        const shape = new Shape();

        renderQueue.offset = 0;
        renderQueue.push2(9, 9);
        const start = renderQueue.offset;
        renderQueue.push4(1, 2, 3, 4);

        execute(shape, start);
        expect(Array.from(shape.$renderRecord as Float32Array)).toEqual([1, 2, 3, 4]);
    });

    it("reuses the array when the length is the same, and makes a new one otherwise", () =>
    {
        const shape = new Shape();

        renderQueue.offset = 0;
        renderQueue.push2(1, 2);
        execute(shape, 0);
        const record = shape.$renderRecord;

        renderQueue.offset = 0;
        renderQueue.push2(3, 4);
        execute(shape, 0);
        expect(shape.$renderRecord).toBe(record);
        expect(Array.from(shape.$renderRecord as Float32Array)).toEqual([3, 4]);

        renderQueue.offset = 0;
        renderQueue.push(5, 6, 7);
        execute(shape, 0);
        expect(shape.$renderRecord).not.toBe(record);
        expect(Array.from(shape.$renderRecord as Float32Array)).toEqual([5, 6, 7]);
    });
});
