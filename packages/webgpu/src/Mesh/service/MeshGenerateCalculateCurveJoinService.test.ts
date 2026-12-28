import { execute } from "./MeshGenerateCalculateCurveJoinService";
import { describe, expect, it } from "vitest";

const area = (path: (number | boolean)[]): number =>
{
    let total = 0;
    for (let idx = 0; idx < path.length; idx += 3) {
        const next = (idx + 3) % path.length;
        total += (path[idx] as number) * (path[next + 1] as number) - (path[next] as number) * (path[idx + 1] as number);
    }
    return total / 2;
};

describe("MeshGenerateCalculateCurveJoinService.js method test", () =>
{
    // (0, 0) で、右向きから下向きへ直角に折れる。外側は右上
    const corner = (joints: number, limit: number = 3) => execute(0, 0, 1, 0, 0, 1, 10, 1, joints, limit);

    it("bevel は三角形、miter は四角形、round は半径 r の扇形になる", () =>
    {
        expect(corner(0)!.length).toBe(9);
        expect(Math.abs(area(corner(0)!))).toBeCloseTo(50);
        expect(Math.abs(area(corner(1)!))).toBeCloseTo(100);

        const round = corner(2)!;
        for (let idx = 3; idx < round.length; idx += 3) {
            expect(Math.hypot(round[idx] as number, round[idx + 1] as number)).toBeCloseTo(10);
            expect(round[idx] as number).toBeGreaterThan(-0.001);
            expect(round[idx + 1] as number).toBeLessThan(0.001);
        }
    });

    it("miter は上限を超えたら bevel になる", () =>
    {
        expect(Math.abs(area(corner(1, 1.4)!))).toBeCloseTo(50);
        expect(Math.abs(area(corner(1, 1.42)!))).toBeCloseTo(100);
    });

    it("頂点の並ぶ向きは、どちらへ折れても線の外周と同じ", () =>
    {
        for (const joints of [0, 1, 2]) {
            for (const y of [1, -1]) {
                expect(area(execute(0, 0, 1, 0, 0, y, 10, 1, joints, 3)!)).toBeLessThan(0);
            }
        }
    });

    it("滑らかにつながる所と、画面上で見えない隙間は、線の幅いっぱいの細い帯でふさぐ", () =>
    {
        for (const y of [0, 0.01, -0.01]) {
            const strip = execute(0, 0, 1, 0, 1, y, 10, 1, 2, 3)!;
            expect(strip.length).toBe(12);
            // 向きは線の外周と同じで、面積は 太さ 20 × 幅 0.1 に、折れた分の三角形を足した大きさ
            expect(area(strip)).toBeLessThan(0);
            expect(Math.abs(area(strip))).toBeGreaterThan(1.9);
            expect(Math.abs(area(strip))).toBeLessThan(3.2);
        }
        // 拡大して隙間が見えるなら、つなぎ目の形を付ける
        expect(execute(0, 0, 1, 0, 1, 0.01, 10, 100, 2, 3)!.length).toBeGreaterThan(12);
    });

    it("真後ろへ折り返しても、値が壊れない", () =>
    {
        for (const joints of [0, 1, 2]) {
            const path = execute(0, 0, 1, 0, -1, 0, 10, 1, joints, 3)!;
            expect(path.every((value) => typeof value === "boolean" || Number.isFinite(value))).toBe(true);
        }
        // round は、進んでいた向きへ半円を付ける
        const round = execute(0, 0, 1, 0, -1, 0, 10, 1, 2, 3)!;
        expect(Math.max(...round.filter((_value, idx) => idx % 3 === 0) as number[])).toBeCloseTo(10);
    });

    it("向きが決まらないときは付けない", () =>
    {
        expect(execute(0, 0, 0, 0, 1, 0, 10, 1, 1, 3)).toBe(null);
    });
});
