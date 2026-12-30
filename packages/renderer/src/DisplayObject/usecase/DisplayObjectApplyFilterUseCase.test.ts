import { execute } from "./DisplayObjectApplyFilterUseCase";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { applyFilter } = vi.hoisted(() => ({ "applyFilter": vi.fn() }));
vi.mock("../../RendererUtil", () => ({ "$context": { "renderMaxSize": 4097, applyFilter } }));

const color  = new Float32Array(8);
const bounds = new Float32Array(4);
const params = new Float32Array(1);

const run = (scale: number, width: number, height: number, matrix: number[], isPixels = false): any[] =>
{
    execute(
        { "scaleX": scale, "scaleY": scale } as any, "1", false, width, height, 100, 50, isPixels,
        new Float32Array(matrix), color, 0, bounds, params
    );
    return applyFilter.mock.calls[0];
};

describe("DisplayObjectApplyFilterUseCase.js test", () =>
{
    beforeEach(() => { applyFilter.mockClear() });

    it("上限に収まるときは、そのままの大きさでかける", () =>
    {
        const call = run(2, 200.5, 100, [2, 0, 0, 2, 5, 6]);
        expect(call.slice(3, 6)).toEqual([201, 100, false]);
        expect([...call[6]]).toEqual([2, 0, 0, 2, 5, 6]);
        expect(call[11]).toBe(1);
    });

    it("上限を超えるときは縮めてかけ、位置はそのままで、逆の倍率で引き伸ばす", () =>
    {
        const matrix = [81.92, 0, 0, 81.92, -500, 600];
        const call = run(40.96, 8192, 4096, matrix);
        expect(call.slice(3, 6)).toEqual([4096, 2048, false]);
        expect(call[6][0]).toBeCloseTo(40.96);
        expect(call[6][3]).toBeCloseTo(40.96);
        expect([...call[6].slice(4)]).toEqual([-500, 600]);
        expect(call[11]).toBe(2);
    });

    it("上限を超える画像と動画も縮めてかけ、いつも伸縮する", () =>
    {
        const call = run(1, 8192, 4096, [81.92, 0, 0, 81.92, 0, 0], true);
        expect(call.slice(3, 6)).toEqual([4096, 2048, true]);
        expect(call[11]).toBe(2);
    });
});
