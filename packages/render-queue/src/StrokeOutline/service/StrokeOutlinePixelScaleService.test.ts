import { execute } from "./StrokeOutlinePixelScaleService";
import { describe, expect, it } from "vitest";

describe("StrokeOutlinePixelScaleService.js method test", () =>
{
    it("x 軸と y 軸の拡大率の大きい方を返す", () =>
    {
        expect(execute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]))).toBe(1);
        expect(execute(new Float32Array([2, 0, 0, 0, 3, 0, 9, 9, 1]))).toBe(3);
        expect(execute(new Float32Array([3, 4, 0, 0, 1, 0, 0, 0, 1]))).toBe(5);
    });
});
