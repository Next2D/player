import { describe, it, expect, vi, beforeEach } from "vitest";
import type { IPath } from "../../interface/IPath";
import { execute } from "./MeshPatternStrokeGenerateUseCase";

vi.mock("../../WebGPUUtil", () => ({
    "$context": { "$matrix": new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), "joints": 0, "caps": 0, "miterLimit": 10 }
}));
describe("MeshPatternStrokeGenerateUseCase", () =>
{
    beforeEach(() =>
    {
        vi.clearAllMocks();
    });

    describe("basic mesh generation", () =>
    {
        it("should return IMeshResult with buffer and indexCount", () =>
        {
            const vertices: IPath[] = [[
                0, 0, false,
                100, 0, false
            ]];

            const result = execute(vertices, 10);

            expect(result).toHaveProperty("buffer");
            expect(result).toHaveProperty("indexCount");
            expect(result.buffer).toBeInstanceOf(Float32Array);
        });

        it("should return empty result for insufficient vertices", () =>
        {
            const vertices: IPath[] = [[
                0, 0, false
            ]];

            const result = execute(vertices, 10);

            expect(result.buffer.length).toBe(0);
            expect(result.indexCount).toBe(0);
        });

        it("should return empty result for empty vertices array", () =>
        {
            const vertices: IPath[] = [];

            const result = execute(vertices, 10);

            expect(result.buffer.length).toBe(0);
            expect(result.indexCount).toBe(0);
        });
    });

    describe("vertex format", () =>
    {
        it("should generate 4 floats per vertex", () =>
        {
            const vertices: IPath[] = [[
                0, 0, false,
                100, 0, false
            ]];

            const result = execute(vertices, 10);

            // Path with 5 points (15 elements): MeshFillGenerateService creates 3 triangles
            // Each triangle has 3 vertices, so 9 vertices total
            // 9 vertices * 4 floats = 36
            expect(result.buffer.length).toBe(9 * 4);
            expect(result.indexCount).toBe(9);
        });

        it("should set bezier coordinates correctly", () =>
        {
            const vertices: IPath[] = [[
                0, 0, false,
                100, 0, false
            ]];

            const result = execute(vertices, 10);

            // MeshFillGenerateService sets bezier coordinates to (0.5, 0.5)
            expect(result.buffer.length).toBeGreaterThan(0);
            // Check bezier at offset 2
            expect(result.buffer[2]).toBe(0.5);
            expect(result.buffer[3]).toBe(0.5);
        });
    });

    describe("thickness handling", () =>
    {
        it("should use half thickness internally", () =>
        {
            const vertices: IPath[] = [[
                0, 0, false,
                100, 0, false
            ]];

            const { buffer } = execute(vertices, 20);

            const y = Array.from(buffer).filter((_value, idx) => idx % 4 === 1);
            expect(Math.max(...y)).toBe(10);
            expect(Math.min(...y)).toBe(-10);
        });
    });

    describe("multiple paths", () =>
    {
        it("should handle multiple paths", () =>
        {
            const vertices: IPath[] = [
                [0, 0, false, 100, 0, false],
                [200, 200, false, 300, 200, false]
            ];

            const result = execute(vertices, 10);

            // 2 paths, each generates 9 vertices (from MeshFillGenerateService)
            expect(result.indexCount).toBe(18);
        });
    });
});
