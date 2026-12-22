import { execute } from "./ShapeRenderRecordIsSameInputService";
import { execute as shapeRenderRecordStoreInputService } from "./ShapeRenderRecordStoreInputService";
import { Shape } from "../../Shape";
import { stage } from "../../Stage";
import { BlurFilter } from "@next2d/filters";
import { describe, expect, it, beforeEach } from "vitest";

describe("ShapeRenderRecordIsSameInputService.js test", () =>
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

    it("returns false before any input is stored", () =>
    {
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe(false);
    });

    it("returns true for the same inputs", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe(true);
    });

    it("returns false when the matrix from the parent differs", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        const moved = new Float32Array([1, 0, 0, 1, 11, 20]);
        expect(execute(shape, shape.graphics, moved, color, 800, 600)).toBe(false);
    });

    it("returns false when the color from the parent differs", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        const faded = new Float32Array([1, 1, 1, 0.5, 0, 0, 0, 0]);
        expect(execute(shape, shape.graphics, matrix, faded, 800, 600)).toBe(false);
    });

    it("returns false when its own position differs", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        shape.x = 6;
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe(false);
    });

    it("returns false when the shape bounds differ", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        shape.graphics.beginFill(0xff0000).drawRect(0, 0, 20, 20).endFill();
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe(false);
    });

    it("returns false when the renderer size or scale differs", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        expect(execute(shape, shape.graphics, matrix, color, 801, 600)).toBe(false);
        expect(execute(shape, shape.graphics, matrix, color, 800, 601)).toBe(false);

        stage.rendererScale = 2;
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe(false);
    });

    it("returns false with filters", () =>
    {
        shapeRenderRecordStoreInputService(shape, shape.graphics, matrix, color, 800, 600);
        shape.filters = [new BlurFilter()];
        expect(execute(shape, shape.graphics, matrix, color, 800, 600)).toBe(false);
    });
});
