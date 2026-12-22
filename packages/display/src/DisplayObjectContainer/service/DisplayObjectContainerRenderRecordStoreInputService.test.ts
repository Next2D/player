import { execute } from "./DisplayObjectContainerRenderRecordStoreInputService";
import { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { stage } from "../../Stage";
import { describe, expect, it } from "vitest";

describe("DisplayObjectContainerRenderRecordStoreInputService.js test", () =>
{
    it("stores the references and values of the inputs", () =>
    {
        stage.rendererScale = 1;

        const container = new DisplayObjectContainer();
        container.x = 7;

        const matrix = new Float32Array([2, 0, 0, 2, 3, 4]);
        const color  = new Float32Array([1, 1, 1, 0.5, 0, 0, 0, 0]);
        execute(container, matrix, color, 800, 600, true);

        const refs  = container.$renderRecordRefs as unknown[];
        const input = container.$renderRecordInput as Float64Array;
        expect(refs[0]).toBe(container.$matrix);
        expect(refs[1]).toBe(container.$colorTransform);
        expect(Array.from(input.subarray(0, 6))).toEqual([2, 0, 0, 2, 3, 4]);
        expect(input[9]).toBe(0.5);
        expect(input[18]).toBe(7);
        expect(input[28]).toBe(800);
        expect(input[29]).toBe(600);
        expect(input[30]).toBe(1);
        expect(input[31]).toBe(1);
    });

    it("reuses the arrays", () =>
    {
        const container = new DisplayObjectContainer();
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const color  = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        execute(container, matrix, color, 800, 600, false);
        const input = container.$renderRecordInput;
        const refs  = container.$renderRecordRefs;

        execute(container, matrix, color, 400, 300, false);
        expect(container.$renderRecordInput).toBe(input);
        expect(container.$renderRecordRefs).toBe(refs);
        expect((input as Float64Array)[28]).toBe(400);
    });
});
