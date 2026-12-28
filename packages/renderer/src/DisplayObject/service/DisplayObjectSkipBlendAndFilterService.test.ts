import { execute } from "./DisplayObjectSkipBlendAndFilterService";
import { describe, expect, it } from "vitest";

describe("DisplayObjectSkipBlendAndFilterService.js test", () =>
{
    it("フィルターが無ければ、ブレンドと有無の 2 つを読み飛ばす", () =>
    {
        expect(execute(new Float32Array([9, 3, 0, 7]), 1)).toBe(3);
    });

    it("フィルターがあれば、範囲と値まで読み飛ばす", () =>
    {
        // blend, 有り, updated, bounds x4, 長さ 3, 値 x3
        const queue = new Float32Array([3, 1, 1, 0, 0, 10, 10, 3, 1, 2, 3]);
        expect(execute(queue, 0)).toBe(queue.length);
    });
});
