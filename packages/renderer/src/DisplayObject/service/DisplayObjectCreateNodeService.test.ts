import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ "createNode": vi.fn() }));
vi.mock("../../RendererUtil", () => ({ "$context": { "createNode": mocks.createNode } }));

import { execute } from "./DisplayObjectCreateNodeService";

describe("DisplayObjectCreateNodeService.js test", () =>
{
    beforeEach(() => { mocks.createNode.mockReset() });

    it("確保できたノードを返す", () =>
    {
        const node = {};
        mocks.createNode.mockReturnValue(node);
        expect(execute(10, 20)).toBe(node);
        expect(mocks.createNode).toHaveBeenCalledWith(10, 20);
    });

    it("確保できないときは例外にせず null を返し、同じ内容は 1 回だけ知らせる", () =>
    {
        const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
        mocks.createNode.mockImplementation(() => { throw new RangeError("no space") });
        expect(execute(10, 20)).toBe(null);
        expect(execute(10, 20)).toBe(null);
        expect(error).toHaveBeenCalledTimes(1);
        error.mockRestore();
    });
});
