import { execute } from "./DisplayObjectContainerClipLayerBoundsService";
import { describe, expect, it } from "vitest";

const clip = (bounds: number[], width = 480, height = 320): { "clipped": boolean, "bounds": number[] } =>
{
    const array = new Float32Array(bounds);
    return { "clipped": execute(array, width, height), "bounds": [...array] };
};

describe("DisplayObjectContainerClipLayerBoundsService.js test", () =>
{
    it("描画先に収まる大きさなら、はみ出していても変えない", () =>
    {
        expect(clip([-100, -50, 380, 270])).toEqual({ "clipped": false, "bounds": [-100, -50, 380, 270] });
    });

    it("大きいときは見える範囲に狭め、端数の位置は変えない", () =>
    {
        expect(clip([-100.25, -50, 600, 100])).toEqual({ "clipped": true, "bounds": [-0.25, 0, 480, 100] });
        expect(clip([100.5, 20, 900, 900])).toEqual({ "clipped": true, "bounds": [100.5, 20, 480, 320] });
    });

    it("画面の外にあるときは、大きさが 0 以下になる", () =>
    {
        const right = clip([500, 0, 1500, 100]).bounds;
        expect(right[2] - right[0]).toBeLessThanOrEqual(0);
        const left = clip([-1500, 0, -500, 100]).bounds;
        expect(left[2] - left[0]).toBeLessThanOrEqual(0);
    });

    it("レイヤーの中 (画面の大きさが Infinity) や、画面の大きさが決まる前は変えない", () =>
    {
        expect(clip([-9000, 0, 9000, 9000], Infinity, Infinity).clipped).toBe(false);
        expect(clip([-9000, 0, 9000, 9000], 0, 0).clipped).toBe(false);
    });
});
