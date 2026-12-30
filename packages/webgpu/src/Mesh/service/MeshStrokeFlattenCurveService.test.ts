import { execute } from "./MeshStrokeFlattenCurveService";
import { describe, expect, it } from "vitest";

describe("MeshStrokeFlattenCurveService.js method test", () =>
{
    it("直線と、ずれの見えない曲線は、そのまま返す", () =>
    {
        const line = [0, 0, false, 10, 0, false, 10, 10, false];
        expect(execute(line, 5, 1)).toEqual(line);
        const straight = [0, 0, false, 5, 0, true, 10, 0, false];
        expect(execute(straight, 5, 1)).toEqual(straight);
    });

    it("分けた点は元の曲線の上にあり、太い線の外側の縁でも、弦とのずれが 0.1 画素に収まる", () =>
    {
        const vertices = [0, 0, false, 100, 0, true, 100, 100, false, 200, 100, false];
        const thickness = 20;
        for (const scale of [0.5, 1, 3]) {
            const path = execute(vertices, thickness, scale);
            expect(path.slice(-6)).toEqual([100, 100, false, 200, 100, false]);
            let max = 0;
            let from: number[] | null = null;
            for (let idx = 0; idx < path.length - 3; idx += 6) {
                const x = path[idx] as number;
                const y = path[idx + 1] as number;
                // この曲線では y = 100t² なので、y から t が決まる
                const t = Math.sqrt(y / 100);
                expect(x).toBeCloseTo(100 * (2 * t - t * t), 6);

                const length = Math.hypot(1 - t, t);
                const edge = [x + t / length * thickness, y - (1 - t) / length * thickness];
                if (from) {
                    const m = (Math.sqrt((path[idx - 5] as number) / 100) + t) / 2;
                    const size = Math.hypot(1 - m, m);
                    const mx = 100 * (2 * m - m * m) + m / size * thickness;
                    const my = 100 * m * m - (1 - m) / size * thickness;
                    const dx = edge[0] - from[0];
                    const dy = edge[1] - from[1];
                    max = Math.max(max, Math.abs(dx * (my - from[1]) - dy * (mx - from[0])) / Math.hypot(dx, dy) * scale);
                }
                from = edge;
            }
            expect(max).toBeGreaterThan(0);
            expect(max).toBeLessThan(0.1);
        }
    });

    it("極端に拡大しても、分ける数には上限がある", () =>
    {
        expect(execute([0, 0, false, 100, 0, true, 100, 100, false], 20, 1e9).length).toBe(3 + 64 * 6);
    });
});
