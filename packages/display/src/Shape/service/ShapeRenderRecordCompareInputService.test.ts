import { execute, $INPUT_DIFFERENT, $INPUT_MOVED, $INPUT_SAME } from "./ShapeRenderRecordCompareInputService";
import { execute as shapeRenderRecordStoreInputService } from "./ShapeRenderRecordStoreInputService";
import { Shape } from "../../Shape";
import { stage } from "../../Stage";
import { BlurFilter } from "@next2d/filters";
import { describe, expect, it, beforeEach } from "vitest";

describe("ShapeRenderRecordCompareInputService.js test", () =>
{
    const matrix = new Float32Array([1, 0, 0, 1, 10, 20]);
    const color  = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

    let shape: Shape;
    beforeEach(() =>
    {
        stage.rendererScale = 1;
        shape = new Shape();
        shape.graphics.beginFill(0xff0000).drawRect(0, 0, 10, 10).endFill();
        shape.x = 5;
    });

    it("returns different before any input is stored", () =>
    {
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe($INPUT_DIFFERENT);
    });

    it("returns same for the same inputs", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe($INPUT_SAME);
    });

    it("returns moved when only the position from the parent differs", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        expect(execute(shape, shape.graphics, new Float32Array([1, 0, 0, 1, 11, 20]), color, 800, 600)).toBe($INPUT_MOVED);
        expect(execute(shape, shape.graphics, new Float32Array([1, 0, 0, 1, 10, 21]), color, 800, 600)).toBe($INPUT_MOVED);
    });

    it("returns different when any other element of an input array differs", () =>
    {
        shape.alpha = 0.5;
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        const targets: [Float32Array, number[]][] = [
            [matrix, [0, 1, 2, 3]],
            [color, [0, 1, 2, 3, 4, 5, 6, 7]],
            [shape.$matrix!.rawData, [0, 1, 2, 3]],
            [shape.$colorTransform!.rawData, [0, 1, 2, 3, 4, 5, 6, 7]]
        ];
        for (const [array, indexes] of targets) {
            for (const idx of indexes) {
                const value = array[idx];
                array[idx] = value + 0.25;
                expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe($INPUT_DIFFERENT);
                array[idx] = value;
            }
        }
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe($INPUT_SAME);
    });

    it("returns different when the color from the parent differs", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        const faded = new Float32Array([1, 1, 1, 0.5, 0, 0, 0, 0]);
        expect(execute(shape, shape.graphics, matrix, faded, 800, 600)).toBe($INPUT_DIFFERENT);
    });

    it("returns moved when its own position differs", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        shape.x = 6;
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe($INPUT_MOVED);
    });

    it("returns different when the shape bounds differ", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        shape.graphics.beginFill(0xff0000).drawRect(0, 0, 20, 20).endFill();
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe($INPUT_DIFFERENT);
    });

    it("returns different when the renderer size or scale differs", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        expect(execute(shape, shape.graphics, matrix, color, 801, 600)).toBe($INPUT_DIFFERENT);
        expect(execute(shape, shape.graphics, matrix, color, 800, 601)).toBe($INPUT_DIFFERENT);

        stage.rendererScale = 2;
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe($INPUT_DIFFERENT);
    });

    it("returns different with filters", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        shape.filters = [new BlurFilter()];
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe($INPUT_DIFFERENT);
    });
});
