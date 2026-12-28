import { execute } from "./ShapeGetRenderBoundsService";
import { execute as shapeIsGridEnabledService } from "./ShapeIsGridEnabledService";
import { execute as shapeCalcBoundsMatrixUseCase } from "../usecase/ShapeCalcBoundsMatrixUseCase";
import { Shape } from "../../Shape";
import { Rectangle } from "@next2d/geom";
import { describe, expect, it } from "vitest";

const createShape = (): Shape =>
{
    const shape = new Shape();
    shape.graphics
        .lineStyle(40, 0, 1, "none", "miter", 10)
        .moveTo(160, 240).lineTo(240, 120).lineTo(320, 240)
        .endLine();
    return shape;
};

describe("ShapeGetRenderBoundsService.js test", () =>
{
    it("returns the expanded bounds only when they are needed", () =>
    {
        const shape = createShape();
        const bounds = execute(shape, false) as Float64Array;
        expect(bounds[1]).toBeLessThan(shape.graphics.yMin);

        // 9 分割で描くときは広げない
        expect(execute(shape, true)).toBeNull();

        const filled = new Shape();
        filled.graphics.beginFill(0).drawRect(0, 0, 10, 10).endFill();
        expect(execute(filled, false)).toBeNull();

        // 画像に切り替えた図形は、残っている線の範囲を使わない
        shape.isBitmap = true;
        expect(execute(shape, false)).toBeNull();
    });

    it("width and height do not change, and only the render bounds include the tip", () =>
    {
        const shape = createShape();
        const height = shape.height;
        const plain  = Array.from(shapeCalcBoundsMatrixUseCase(shape));
        const render = Array.from(shapeCalcBoundsMatrixUseCase(shape, null, true));

        expect(shape.height).toBe(height);
        expect(plain[3] - plain[1]).toBeCloseTo(height, 1);
        expect(render[1]).toBeCloseTo(120 - 20 * Math.hypot(80, 120) / 80, 3);
        expect([render[0], render[2], render[3]]).toEqual([plain[0], plain[2], plain[3]]);
    });
});

describe("ShapeIsGridEnabledService.js test", () =>
{
    it("is true only with scale9Grid and without rotation", () =>
    {
        const shape = createShape();
        const matrix = new Float32Array([2, 0, 0, 2, 0, 0]);
        expect(shapeIsGridEnabledService(shape, matrix)).toBe(false);

        shape.scale9Grid = new Rectangle(200, 150, 50, 50);
        expect(shapeIsGridEnabledService(shape, matrix)).toBe(true);
        expect(shapeIsGridEnabledService(shape, null)).toBe(false);
        expect(shapeIsGridEnabledService(shape, new Float32Array([1, 1, -1, 1, 0, 0]))).toBe(false);
    });
});
