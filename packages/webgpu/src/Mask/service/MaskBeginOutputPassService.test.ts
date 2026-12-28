import { execute } from "./MaskBeginOutputPassService";
import { $resetMaskState, $setMaskStencilReference, $setMaskTestEnabled } from "../../Mask";
import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { FrameBufferManager } from "../../FrameBufferManager";
import type { PipelineManager } from "../../Shader/PipelineManager";
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("MaskBeginOutputPassService.js test", () =>
{
    const pass = { "setPipeline": vi.fn(), "setStencilReference": vi.fn() };
    const encoder = { "beginRenderPass": vi.fn(() => pass) };
    const frame = { "createRenderPassDescriptor": vi.fn(), "createStencilRenderPassDescriptor": vi.fn() };
    const pipelines = {
        "getPipeline": vi.fn((name: string): unknown => ({ name })),
        "getMaskedPipeline": vi.fn((name: string): unknown => ({ name, "masked": true }))
    };
    const run = (attachment: unknown): GPURenderPassEncoder | null => execute(
        encoder as unknown as GPUCommandEncoder, frame as unknown as FrameBufferManager,
        pipelines as unknown as PipelineManager, attachment as IAttachmentObject, "filter_output_add"
    );
    const create = (msaa: boolean) => ({
        msaa, "msaaDirty": false,
        "texture": { "view": "color" }, "stencil": { "view": "stencil" },
        "msaaTexture": msaa ? { "view": "msaaColor" } : null,
        "msaaStencil": msaa ? { "view": "msaaStencil" } : null
    });

    beforeEach(() =>
    {
        vi.clearAllMocks();
        $resetMaskState();
    });

    it("マスクが無ければ、通常のパイプラインでステンシルの無いパスを使う", () =>
    {
        const attachment = create(true);
        expect(run(attachment)).toBe(pass);
        expect(pass.setPipeline).toHaveBeenCalledWith({ "name": "filter_output_add_msaa" });
        expect(frame.createStencilRenderPassDescriptor).not.toHaveBeenCalled();
        expect(pass.setStencilReference).not.toHaveBeenCalled();
        expect(attachment.msaaDirty).toBe(true);
    });

    it.each([
        [true, "filter_output_add_msaa", "msaaColor", "msaaStencil"],
        [false, "filter_output_add", "color", "stencil"]
    ])("マスクの中では、同じブレンドの判定付きで描く (msaa=%s)", (msaa, name, color, stencil) =>
    {
        $setMaskTestEnabled(true);
        $setMaskStencilReference(3);
        run(create(msaa));
        expect(pass.setPipeline).toHaveBeenCalledWith({ name, "masked": true });
        expect(frame.createStencilRenderPassDescriptor).toHaveBeenCalledWith(color, stencil, "load", "load", null);
        expect(pass.setStencilReference).toHaveBeenCalledWith(3);
    });

    it("パイプラインが無ければ、パスを開かずに null を返す", () =>
    {
        pipelines.getPipeline.mockReturnValueOnce(undefined);
        expect(run(create(false))).toBeNull();
        expect(encoder.beginRenderPass).not.toHaveBeenCalled();
    });
});
