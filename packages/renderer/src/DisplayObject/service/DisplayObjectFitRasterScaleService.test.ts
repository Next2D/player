import { describe, expect, it, vi } from "vitest";

vi.mock("../../RendererUtil", () => ({ "$context": { "renderMaxSize": 4096 } }));

import { execute } from "./DisplayObjectFitRasterScaleService";

describe("DisplayObjectFitRasterScaleService", () =>
{
    it("上限に収まるときは 1", () =>
    {
        expect(execute(100, 100, 40, 40)).toBe(1);
        expect(execute(4095, 10, 1, 1)).toBe(1);
    });

    it("上限を超えるときは、長い辺が上限に収まる縮小率を返す", () =>
    {
        const ratio = execute(100, 50, 200, 200);
        expect(ratio).toBeLessThan(1);
        expect(Math.ceil(100 * 200 * ratio)).toBeLessThanOrEqual(4096);
        expect(Math.ceil(50 * 200 * ratio)).toBeLessThanOrEqual(4096);
    });

    it("縦長でも、負の範囲でも同じように収める", () =>
    {
        const ratio = execute(-10, -300, 30, 30);
        expect(Math.ceil(300 * 30 * ratio)).toBeLessThanOrEqual(4096);
    });

    it("同じ入力からは同じ縮小率になる (キャッシュの再利用で絵が変わらない)", () =>
    {
        expect(execute(100, 100, 123.45, 67.8)).toBe(execute(100, 100, 123.45, 67.8));
    });
});
