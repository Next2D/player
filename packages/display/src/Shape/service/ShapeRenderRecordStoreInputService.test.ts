import { execute } from "./ShapeRenderRecordStoreInputService";
import { Shape } from "../../Shape";
import { stage } from "../../Stage";
import { describe, expect, it } from "vitest";

describe("ShapeRenderRecordStoreInputService.js test", () =>
{
    it("stores the references and values of the inputs", () =>
    {
        stage.rendererScale = 1;

        const shape = new Shape();
        shape.graphics.beginFill(0).drawRect(1, 2, 30, 40).endFill();
        shape.x = 7;

        const matrix = new Float32Array([2, 0, 0, 2, 3, 4]);
        const color  = new Float32Array([1, 1, 1, 0.5, 0, 0, 0, 0]);
        execute(shape, shape.graphics, matrix, color, 800, 600);

        const refs  = shape.$renderRecordRefs as unknown[];
        const input = shape.$renderRecordInput as Float64Array;
        expect(refs[0]).toBe(shape.graphics);
        expect(refs[2]).toBe(shape.$matrix);
        expect(Array.from(input.subarray(0, 6))).toEqual([2, 0, 0, 2, 3, 4]);
        expect(input[9]).toBe(0.5);
        expect(input[18]).toBe(7);
        expect(Array.from(input.subarray(28, 32))).toEqual([1, 2, 31, 42]);
        expect(input[33]).toBe(800);
        expect(input[34]).toBe(600);
        expect(input[35]).toBe(1);
    });

    it("reuses the arrays", () =>
    {
        const shape = new Shape();
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const color  = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        execute(shape, shape.graphics, matrix, color, 800, 600);
        const input = shape.$renderRecordInput;
        const refs  = shape.$renderRecordRefs;

        execute(shape, shape.graphics, matrix, color, 400, 300);
        expect(shape.$renderRecordInput).toBe(input);
        expect(shape.$renderRecordRefs).toBe(refs);
        expect((input as Float64Array)[33]).toBe(400);
    });
});
