import { execute } from "./DisplayObjectGetFilterMatrixService";
import { describe, expect, it } from "vitest";

describe("DisplayObjectGetFilterMatrixService.js test", () =>
{
    it("描き始めが原点なら、渡された行列をそのまま返す", () =>
    {
        const matrix = new Float32Array([2, 0.5, -0.25, 3, 50, 60]);
        expect(execute(matrix, 0, 0)).toBe(matrix);
    });

    it("原点から離れていれば、左上の画面上の位置を移動量にし、元の行列は変えない", () =>
    {
        const matrix = new Float32Array([2, 0.5, -0.25, 3, 50, 60]);
        expect(Array.from(execute(matrix, -8, 4))).toEqual([2, 0.5, -0.25, 3, 33, 68]);
        expect(Array.from(matrix)).toEqual([2, 0.5, -0.25, 3, 50, 60]);
    });
});
