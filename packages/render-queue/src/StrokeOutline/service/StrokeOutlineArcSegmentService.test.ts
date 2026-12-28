import { execute } from "./StrokeOutlineArcSegmentService";
import { describe, expect, it } from "vitest";

describe("StrokeOutlineArcSegmentService.js method test", () =>
{
    it("画面上の誤差が 0.1 ピクセル以内に収まる", () =>
    {
        for (const [r, scale] of [[5, 1], [100, 1], [2, 40], [500, 1]]) {
            const count = execute(r, Math.PI, scale);
            expect(r * scale * (1 - Math.cos(Math.PI / 2 / count))).toBeLessThanOrEqual(0.1);
        }
    });

    it("大きいほど、また角度が広いほど多く分け、下限と上限を守る", () =>
    {
        expect(execute(1, Math.PI, 1)).toBe(8);
        expect(execute(0, Math.PI, 1)).toBe(8);
        expect(execute(10, Math.PI, 0)).toBe(8);
        expect(execute(100, Math.PI, 1)).toBeGreaterThan(execute(100, Math.PI / 2, 1));
        expect(execute(1e6, Math.PI, 1)).toBe(128);
    });
});
