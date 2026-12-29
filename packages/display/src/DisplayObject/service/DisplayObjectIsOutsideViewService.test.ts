import { execute } from "./DisplayObjectIsOutsideViewService";
import { execute as displayObjectCalcBoundsMatrixService } from "./DisplayObjectCalcBoundsMatrixService";
import { Matrix } from "@next2d/geom";
import { describe, expect, it } from "vitest";

const identity = new Float32Array([1, 0, 0, 1, 0, 0]);

describe("DisplayObjectIsOutsideViewService.js test", () =>
{
    it("上下左右に外れたものは true、見えるものと境目のものは false", () =>
    {
        const outside = (x: number, y: number): boolean =>
            execute(0, 0, 10, 10, identity, new Float32Array([1, 0, 0, 1, x, y]), 100, 80);
        for (const [x, y] of [[-20, 0], [110, 0], [0, -20], [0, 90]]) {
            expect(outside(x, y)).toBe(true);
        }
        for (const [x, y] of [[0, 0], [-9, 0], [99, 79], [-11, 0], [101, 0]]) {
            expect(outside(x, y)).toBe(false);
        }
        expect(execute(200, 0, 210, 10, identity, null, 100, 80)).toBe(true);
        // 範囲が裏返っていても、見えるものは消さない
        expect(execute(120, 0, -10, 10, identity, null, 100, 80)).toBe(false);
        expect(execute(300, 0, 98, 10, identity, null, 100, 80)).toBe(false);
        expect(execute(200, 0, 210, 10, identity, null, Infinity, Infinity)).toBe(false);
        expect(execute(NaN, 0, NaN, 10, identity, null, 100, 80)).toBe(false);
    });

    it("true になるものは、従来の判定でも必ず画面の外になる", () =>
    {
        let seed = 7;
        const random = (range: number): number =>
        {
            seed = seed * 16807 % 2147483647;
            return (seed / 2147483647 - 0.5) * range;
        };
        let count = 0;
        for (let idx = 0; idx < 20000; ++idx) {
            const parent = new Float32Array([random(4), random(4), random(4), random(4), random(800), random(800)]);
            const own = new Float32Array([random(4), random(4), random(4), random(4), random(800), random(800)]);
            const xMin = random(100);
            const yMin = random(100);
            const xMax = xMin + Math.abs(random(200));
            const yMax = yMin + Math.abs(random(200));
            if (!execute(xMin, yMin, xMax, yMax, parent, own, 300, 200)) {
                continue;
            }
            count++;
            const bounds = displayObjectCalcBoundsMatrixService(xMin, yMin, xMax, yMax, Matrix.multiply(parent, own));
            const width  = Math.ceil(bounds[2] - bounds[0]);
            const height = Math.ceil(bounds[3] - bounds[1]);
            expect(0 > bounds[0] + width || 0 > bounds[1] + height || bounds[0] > 300 || bounds[1] > 200).toBe(true);
        }
        expect(count).toBeGreaterThan(1000);
    });
});
