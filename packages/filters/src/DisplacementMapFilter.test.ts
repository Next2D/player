import { DisplacementMapFilter } from "./DisplacementMapFilter";
import { describe, expect, it } from "vitest";

describe("DisplacementMapFilter.js clone test", () =>
{
    it("すべての値が同じ複製を返す", () =>
    {
        const filter = new DisplacementMapFilter(
            new Uint8Array([1, 2, 3, 4]), 1, 1,
            5, 6, 1, 2, 7, 8, "clamp", 0x123456, 0.5
        );
        const clone = filter.clone();
        expect(clone).not.toBe(filter);
        expect(clone.bitmapBuffer).not.toBe(filter.bitmapBuffer);
        expect(clone.toArray()).toEqual(filter.toArray());
        expect(clone.mapPointX).toBe(5);
        expect(clone.mapPointY).toBe(6);
    });
});
