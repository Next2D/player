import { describe, it, expect } from "vitest";
import type { IComplexBlendItem } from "../../interface/IComplexBlendItem";
import { execute } from "./BlendIsBatchableService";

const createItem = (rect: number[], matrix: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1]): IComplexBlendItem => ({
    "rect": new Float32Array(rect),
    "matrix": new Float32Array(matrix),
    "x_min": 0, "y_min": 0, "x_max": 10, "y_max": 10
} as unknown as IComplexBlendItem);

const ROTATED = [0, 1, 0, -1, 0, 0, 0, 0, 1];

describe("BlendIsBatchableService", () =>
{
    it("画面内に収まるものは、まとめられる", () =>
    {
        expect(execute(createItem([0, 0, 100, 80]), 100, 80)).toBe(true);
        expect(execute(createItem([0, 0, 100, 80], ROTATED), 100, 80)).toBe(true);
    });

    it("はみ出すものは、拡大・回転が無いときだけまとめられる", () =>
    {
        for (const rect of [[-1, 0, 9, 10], [0, -1, 10, 9], [95, 0, 101, 10], [0, 75, 10, 81]]) {
            expect(execute(createItem(rect), 100, 80)).toBe(true);
            expect(execute(createItem(rect, ROTATED), 100, 80)).toBe(false);
        }
    });

    it("画面に触れないものや、大きさの無いものは対象にしない", () =>
    {
        for (const rect of [[-10, 0, 0, 10], [0, -10, 10, 0], [100, 0, 110, 10], [0, 80, 10, 90], [5, 5, 5, 9], [5, 5, 9, 5]]) {
            expect(execute(createItem(rect), 100, 80)).toBe(false);
        }
        expect(execute({ ...createItem([0, 0, 10, 10]), "x_max": 0 }, 100, 80)).toBe(false);
        expect(execute({ ...createItem([0, 0, 10, 10]), "y_max": 0 }, 100, 80)).toBe(false);
    });
});
