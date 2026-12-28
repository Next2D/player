import { execute } from "./StrokeOutlineRoundCapService";
import { describe, expect, it } from "vitest";
import type { IPath } from "../../interface/IPath";

describe("StrokeOutlineRoundCapService.js method test", () =>
{
    it("両端に、線の外側へ向いた半円が付く", () =>
    {
        const rectangles: IPath[] = [];
        execute([0, 0, false, 100, 0, false], 10, rectangles, 1);

        expect(rectangles.length).toBe(2);
        rectangles.forEach((path, side) => {
            for (let idx = 0; idx < path.length; idx += 3) {
                const x = side ? (path[idx] as number) - 100 : -(path[idx] as number);
                expect(x).toBeGreaterThan(-1e-9);
                expect(Math.hypot(x, path[idx + 1] as number)).toBeCloseTo(10);
            }
        });
    });

    it("画面上で大きいほど、細かく分ける", () =>
    {
        const count = (scale: number): number => {
            const rectangles: IPath[] = [];
            execute([0, 0, false, 100, 0, false], 10, rectangles, scale);
            return rectangles[0].length / 3;
        };
        expect(count(20)).toBeGreaterThan(count(1));
    });
});
