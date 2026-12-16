import { execute } from "./ContextUpdateTransferBoundsService";
import { describe, expect, it, beforeEach } from "vitest";
import { Node } from "@next2d/texture-packer";
import { $getAtlasPendingRects, $clearAtlasPendingRects } from "../../AtlasManager";

describe("ContextUpdateTransferBoundsService.js method test", () =>
{
    beforeEach(() =>
    {
        $clearAtlasPendingRects();
    });

    it("adds each node as its own area, one pixel wider to the right and bottom", () =>
    {
        execute(new Node(0, 10, 20, 100, 200));
        execute(new Node(0, 300, 40, 8, 6));

        // 囲む矩形にまとめない (間にある別のノードを上書きしないため)
        expect($getAtlasPendingRects()).toEqual([
            10, 20, 101, 201,
            300, 40, 9, 7
        ]);
    });
});
