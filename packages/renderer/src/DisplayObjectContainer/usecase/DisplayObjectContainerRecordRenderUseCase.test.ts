import { beforeEach, describe, expect, it, vi } from "vitest";
import { execute } from "./DisplayObjectContainerRecordRenderUseCase";
import { $context } from "../../RendererUtil";
import { $beginInstanceRecording, $cancelInstanceRecording } from "@next2d/render-queue";
import {
    $clearInstanceRecords,
    $endInstanceRecordFrame
} from "../service/DisplayObjectContainerInstanceRecordService";

const record = { "count": 2 };

vi.mock("../../RendererUtil", () => ({
    "$context": {
        "beginInstanceRecord": vi.fn(),
        "endInstanceRecord": vi.fn(),
        "drawInstanceRecord": vi.fn()
    }
}));

describe("DisplayObjectContainerRecordRenderUseCase.js test", () =>
{
    // 番号 7、長さ 5 の入れ物。後ろに別のデータが続く
    const queue = new Float32Array([1, 4, 7, 5, 1, 0, 11, 12, 13, 99]);
    const render = vi.fn(() => 9);
    const run = (): number => execute(queue, 2, null, render);

    beforeEach(() =>
    {
        vi.clearAllMocks();
        $clearInstanceRecords();
        $cancelInstanceRecording();
        vi.mocked($context.endInstanceRecord).mockReturnValue(record as any);
        vi.mocked($context.drawInstanceRecord).mockReturnValue(true);
    });

    it("1 回目は普通に描いて覚え、2 回目からは写して読み飛ばす", () =>
    {
        expect(run()).toBe(9);
        expect(render).toHaveBeenCalledExactlyOnceWith(queue, 6, null);
        expect($context.beginInstanceRecord).toHaveBeenCalledTimes(1);

        expect(run()).toBe(9);
        expect(render).toHaveBeenCalledTimes(1);
        expect($context.drawInstanceRecord).toHaveBeenCalledExactlyOnceWith(record);
    });

    it("使い回せないものは、毎回普通に描き、覚え直さない", () =>
    {
        vi.mocked($context.endInstanceRecord).mockReturnValue(null);
        run();
        run();
        expect(render).toHaveBeenCalledTimes(2);
        expect($context.beginInstanceRecord).toHaveBeenCalledTimes(1);
        expect($context.drawInstanceRecord).not.toHaveBeenCalled();
    });

    it("描画先の大きさが変わって写せないときは、普通に描いて覚え直す", () =>
    {
        run();
        vi.mocked($context.drawInstanceRecord).mockReturnValueOnce(false);
        run();
        expect(render).toHaveBeenCalledTimes(2);
        expect($context.beginInstanceRecord).toHaveBeenCalledTimes(2);
    });

    it("外側の入れ物を覚えている途中は、内側では覚え始めない", () =>
    {
        $beginInstanceRecording();
        run();
        expect(render).toHaveBeenCalledTimes(1);
        expect($context.beginInstanceRecord).not.toHaveBeenCalled();
    });

    it("使わないフレームがあったものと、消去したものは捨てる", () =>
    {
        run();
        $endInstanceRecordFrame();
        run();
        expect(render).toHaveBeenCalledTimes(1);

        $endInstanceRecordFrame();
        $endInstanceRecordFrame();
        run();
        expect(render).toHaveBeenCalledTimes(2);

        $clearInstanceRecords();
        run();
        expect(render).toHaveBeenCalledTimes(3);
    });

    it("描画に失敗したら、覚えない", () =>
    {
        render.mockImplementationOnce(() => { throw new Error("failed") });
        expect(run).toThrow("failed");
        run();
        expect(render).toHaveBeenCalledTimes(2);
        expect($context.drawInstanceRecord).not.toHaveBeenCalled();
    });
});
