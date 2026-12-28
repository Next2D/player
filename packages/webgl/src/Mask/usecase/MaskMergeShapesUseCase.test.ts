import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    "context": { "currentAttachmentObject": null as { "clipLevel": number } | null },
    "union": vi.fn(),
    "scissor": vi.fn()
}));
vi.mock("../../WebGLUtil", () => ({ "$context": mocks.context, "$enableScissorTest": mocks.scissor }));
vi.mock("../service/MaskUnionMaskService", () => ({ "execute": mocks.union }));

import { execute } from "./MaskMergeShapesUseCase";
import { $clipLevels } from "../../Mask";

describe("MaskMergeShapesUseCase.js test", () =>
{
    beforeEach(() =>
    {
        vi.clearAllMocks();
        $clipLevels.clear();
        mocks.context.currentAttachmentObject = { "clipLevel": 2 };
    });

    it("図形が 2 つ以上なら 1 回だけまとめ、もう一度呼んでもまとめ直さない", () =>
    {
        $clipLevels.set(2, 4);
        execute();
        execute();
        expect(mocks.scissor).toHaveBeenCalledTimes(1);
        expect(mocks.union).toHaveBeenCalledTimes(1);
        expect($clipLevels.get(2)).toBe(3);
    });

    it("図形が 0 個か 1 個のとき、描画先が無いときは、何もしない", () =>
    {
        execute();
        $clipLevels.set(2, 2);
        execute();
        $clipLevels.set(2, 3);
        execute();
        mocks.context.currentAttachmentObject = null;
        $clipLevels.set(2, 5);
        execute();
        expect(mocks.union).not.toHaveBeenCalled();
    });
});
