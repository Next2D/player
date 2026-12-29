import { execute } from "./DisplayObjectContainerFitLayerScaleService";
import { describe, expect, it } from "vitest";

const identity = new Float32Array([1, 0, 0, 1, 0, 0]);
const none = new Float32Array(4);

describe("DisplayObjectContainerFitLayerScaleService.js test", () =>
{
    it("上限に収まるときと、上限が分からないときは縮めない", () =>
    {
        expect(execute(8000, 100, none, identity, 8192)).toBe(1);
        expect(execute(90000, 100, none, identity, Infinity)).toBe(1);
    });

    it("長い方の辺が、上限に収まる縮小率になる", () =>
    {
        for (const [width, height] of [[20000, 300], [300, 20000]]) {
            const ratio = execute(width, height, none, identity, 8192);
            expect(Math.ceil(20000 * ratio)).toBeLessThanOrEqual(8192);
            expect(20000 * ratio).toBeGreaterThan(8180);
        }
    });

    it("フィルターで広がる分も、拡大率をかけて含める", () =>
    {
        const bounds = new Float32Array([-50, -50, 50, 50]);
        expect(execute(8100, 100, none, identity, 8192)).toBe(1);
        const ratio = execute(8100, 100, bounds, new Float32Array([0, 3, -3, 0, 0, 0]), 8192);
        expect((8100 + 100 * 3) * ratio).toBeLessThanOrEqual(8192);
        expect(ratio).toBeLessThan(1);
    });
});
