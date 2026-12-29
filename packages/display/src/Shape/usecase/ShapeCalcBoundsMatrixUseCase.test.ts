import { execute } from "./ShapeCalcBoundsMatrixUseCase";
import { execute as displayObjectCalcBoundsMatrixService } from "../../DisplayObject/service/DisplayObjectCalcBoundsMatrixService";
import { Shape } from "../../Shape";
import { describe, expect, it } from "vitest";
import { Matrix } from "@next2d/geom";

describe("ShapeCalcBoundsMatrixUseCase.js test", () =>
{
    it("execute test case1", () =>
    {
        const shape = new Shape();
        shape.graphics.xMin = 1;
        shape.graphics.yMin = 2;
        shape.graphics.xMax = 3;
        shape.graphics.yMax = 4;

        const bounds = execute(shape);
        expect(bounds[0]).toBe(1);
        expect(bounds[1]).toBe(2);
        expect(bounds[2]).toBe(3);
        expect(bounds[3]).toBe(4);
    });

    it("execute test case2", () =>
    {
        const shape = new Shape();
        shape.$matrix = new Matrix(1.3, 0.5, 0.2, 1.2, 110, 220);
        shape.graphics.xMin = 1;
        shape.graphics.yMin = 2;
        shape.graphics.xMax = 3;
        shape.graphics.yMax = 4;
        
        const bounds = execute(shape);
        expect(bounds[0]).toBe(111.69999694824219);
        expect(bounds[1]).toBe(222.89999389648438);
        expect(bounds[2]).toBe(114.69999694824219);
        expect(bounds[3]).toBe(226.3000030517578);
    });

    it("execute test case3", () =>
    {
        const shape = new Shape();
        shape.$matrix = new Matrix(0.9, 0.25, -0.2, 1.5, 10, 20);
        shape.graphics.xMin = 1;
        shape.graphics.yMin = 2;
        shape.graphics.xMax = 3;
        shape.graphics.yMax = 4;

        const bounds = execute(shape, new Float32Array([1.3, 0.5, 0.2, 1.2, 110, 220]));
        expect(bounds[0]).toBe(128.3000030517578);
        expect(bounds[1]).toBe(253.14999389648438);
        expect(bounds[2]).toBe(130.82000732421875);
        expect(bounds[3]).toBe(258.04998779296875);
    });

    it("行列の積と範囲の計算を順に行ったときと、1 ビットも違わない", () =>
    {
        let seed = 11;
        const random = (range: number): number =>
        {
            seed = seed * 16807 % 2147483647;
            return (seed / 2147483647 - 0.5) * range;
        };
        const output = new Float32Array(4);
        for (let idx = 0; idx < 3000; ++idx) {
            const shape = new Shape();
            const own    = idx % 3 ? new Float32Array([random(4), random(4), random(4), random(4), random(900), random(900)]) : null;
            const cache  = idx % 5 ? null : new Float32Array([random(4), random(4), random(4), random(4), 0, 0]);
            const parent = idx % 4 ? new Float32Array([random(4), random(4), random(4), random(4), random(900), random(900)]) : null;
            if (own) {
                shape.$matrix = new Matrix(...own as unknown as [number, number, number, number, number, number]);
            }
            if (cache) {
                shape.cacheAsBitmap = new Matrix(...cache as unknown as [number, number, number, number, number, number]);
            }
            shape.graphics.xMin = random(100);
            shape.graphics.yMin = random(100);
            shape.graphics.xMax = random(300);
            shape.graphics.yMax = random(300);

            let matrix = own;
            if (cache) {
                const csx = Math.sqrt(cache[0] * cache[0] + cache[1] * cache[1]);
                const csy = Math.sqrt(cache[2] * cache[2] + cache[3] * cache[3]);
                matrix = own
                    ? new Float32Array([own[0] * csx, own[1] * csx, own[2] * csy, own[3] * csy, own[4], own[5]])
                    : new Float32Array([csx, 0, 0, csy, 0, 0]);
            }
            if (parent) {
                matrix = matrix ? Matrix.multiply(parent, matrix) : parent;
            }
            const raw = new Float32Array([shape.graphics.xMin, shape.graphics.yMin, shape.graphics.xMax, shape.graphics.yMax]);
            const expected = matrix
                ? displayObjectCalcBoundsMatrixService(raw[0], raw[1], raw[2], raw[3], matrix)
                : raw;

            expect([...execute(shape, parent)]).toEqual([...expected]);
            expect(execute(shape, parent, true, output)).toBe(output);
            expect([...output]).toEqual([...expected]);
        }
    });
});
