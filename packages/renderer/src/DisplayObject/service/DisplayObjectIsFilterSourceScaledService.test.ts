import { execute } from "./DisplayObjectIsFilterSourceScaledService";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../RendererUtil", () => ({ "$context": { "renderMaxSize": 4096 } }));

const node = (scaleX: number, scaleY: number): any => ({ scaleX, scaleY });

describe("DisplayObjectIsFilterSourceScaledService.js test", () =>
{
    it("描いたときと表示の倍率が同じなら、回転していても伸縮しない", () =>
    {
        expect(execute(node(2, 3), new Float32Array([2, 0, 0, 3, 5, 6]), 100, 50, 200, 150)).toBe(false);
        expect(execute(node(2, 3), new Float32Array([0, 2, -3, 0, 5, 6]), 100, 50, 150, 200)).toBe(false);
    });

    it("描いたときと表示の倍率が違えば伸縮する", () =>
    {
        expect(execute(node(0.4951, 0.4951), new Float32Array([0.5049, 0, 0, 0.5049, 0, 0]), 1000, 100, 505, 51)).toBe(true);
        expect(execute(node(1, 1), new Float32Array([0, 0.5, -0.5, 0, 0, 0]), 1000, 100, 50, 500)).toBe(true);
    });

    it("表示の大きさが上限を超えるときは伸縮しない", () =>
    {
        expect(execute(node(1, 1), new Float32Array([5, 0, 0, 5, 0, 0]), 1000, 100, 5000, 500)).toBe(false);
    });
});
