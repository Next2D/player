import { describe, it, expect, vi } from "vitest";
import { execute } from "./MeshStrokeGenerateUseCase";

vi.mock("../../WebGPUUtil", () => ({
    "$context": {
        "joints": 0,
        "caps": 0,
        "miterLimit": 10,
        "$matrix": new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1])
    }
}));

describe("MeshStrokeGenerateUseCase.js method test", () =>
{
    it("経路ごとの外周を、1 つの配列にまとめる", () =>
    {
        const result = execute([
            [0, 0, false, 100, 0, false],
            [0, 0, false],
            [200, 200, false, 300, 200, false]
        ], 20);

        expect(result.length).toBe(2);
        // 太さは半分ずつ両側に付く
        expect(result[0][1]).toBe(10);
        expect(result[1][1]).toBe(210);
    });
});
