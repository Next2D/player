import { execute } from "./StrokeOutlineGenerateUseCase";
import { describe, expect, it } from "vitest";
import type { IPath } from "../../interface/IPath";

const area = (path: IPath): number =>
{
    let total = 0;
    for (let idx = 0; idx < path.length; idx += 3) {
        const next = (idx + 3) % path.length;
        total += (path[idx] as number) * (path[next + 1] as number) - (path[next] as number) * (path[idx + 1] as number);
    }
    return total / 2;
};

describe("StrokeOutlineGenerateUseCase.js method test", () =>
{
    const line: IPath   = [0, 0, false, 100, 0, false];
    const corner: IPath = [0, 0, false, 100, 0, false, 100, 100, false];

    it("点が足りなければ、何も返さない", () =>
    {
        expect(execute([], 5, 1, 0, 1, 10)).toEqual([]);
        expect(execute([0, 0, false], 5, 1, 0, 1, 10)).toEqual([]);
    });

    it("直線は矩形、曲線は曲線を含む外周になる", () =>
    {
        expect(execute(line, 5, 1, 0, 0, 10)).toEqual([[
            0, 5, false, 100, 5, false, 100, -5, false, 0, -5, false, 0, 5, false
        ]]);
        const curve = execute([0, 0, false, 50, 50, true, 100, 0, false], 5, 1, 0, 0, 10);
        expect(curve.length).toBe(1);
        expect(curve[0]).toContain(true);
    });

    it("つなぎ目と端は、設定に応じて付く", () =>
    {
        expect(execute(corner, 5, 1, 0, 0, 10).length).toBe(3);
        expect(execute(corner, 5, 1, 0, 1, 10).length).toBe(5);
        expect(execute(corner, 5, 1, 0, 2, 10).length).toBe(5);

        // 閉じた線には、端の代わりにつなぎ目が付く (辺 3 つとつなぎ目 3 つ)
        expect(execute([...corner, 0, 0, false], 5, 1, 0, 1, 10).length).toBe(6);
    });

    it("miter は、上限を超えたら bevel になる。角に同じ点が続いても付く", () =>
    {
        const hasTip = (vertices: IPath, limit: number): boolean => execute(vertices, 5, 1, 1, 0, limit)
            .some((path) => path.some((value, idx) => idx % 3 === 0
                && Math.abs(value as number - 105) < 1e-6
                && Math.abs(path[idx + 1] as number + 5) < 1e-6
            ));
        expect(hasTip(corner, 1.42)).toBe(true);
        expect(hasTip(corner, 1.4)).toBe(false);
        expect(hasTip([0, 0, false, 100, 0, false, 100, 0, false, 100, 0, false, 100, 100, false], 3)).toBe(true);
    });

    it("どの部分も、頂点の並ぶ向きが同じ (逆だと、重なった所が打ち消し合って穴になる)", () =>
    {
        for (const joints of [0, 1, 2]) {
            for (const caps of [0, 1, 2]) {
                for (const y of [100, -100, 1]) {
                    for (const path of execute([0, 0, false, 100, 0, false, 40, y, false], 10, 1, joints, caps, 10)) {
                        expect(area(path)).toBeLessThan(0);
                    }
                }
            }
        }
    });
});
