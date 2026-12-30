import { execute } from "./DisplayObjectGetFilterColorTransformService";
import { describe, expect, it } from "vitest";

describe("DisplayObjectGetFilterColorTransformService.js test", () =>
{
    it("加算値が無ければ、渡された配列をそのまま返す", () =>
    {
        const colorTransform = new Float32Array([0.5, 1, 1, 0.25, 0, 0, 0, 0]);
        expect(execute(colorTransform)).toBe(colorTransform);
    });

    it("加算値を 0〜1 に直し、透明度の加算は倍率にまとめ、元の配列は変えない", () =>
    {
        const source = [0.5, 1, 2, 1, 51, -255, 255, -127.5];
        const colorTransform = new Float32Array(source);
        const result = Array.from(execute(colorTransform));
        [0.5, 1, 2, 0.5, 0.2, -1, 1, 0].forEach((value, index) => expect(result[index]).toBeCloseTo(value));
        expect(Array.from(colorTransform)).toEqual(source);
    });

    it("透明度は 0〜1 に収める", () =>
    {
        expect(execute(new Float32Array([1, 1, 1, 1, 0, 0, 0, 255]))[3]).toBe(1);
        expect(execute(new Float32Array([1, 1, 1, 0.5, 0, 0, 0, -255]))[3]).toBe(0);
    });
});
