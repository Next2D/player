import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { FrameBufferManager } from "../../FrameBufferManager";
import type { PipelineManager } from "../../Shader/PipelineManager";
import {
    $isMaskTestEnabled,
    $getMaskStencilReference
} from "../../Mask";

/**
 * @description フィルターやブレンドの結果をメインに描くパスを開始する。マスクが有効なら、
 *              ステンシル付きのパスとマスク判定付きのパイプラインを使い、マスクの外に描かないようにする
 *              Begin the pass that draws a filter/blend result to the main attachment. While a mask is active,
 *              use a stencil pass and the masked pipeline so nothing is drawn outside the mask
 *
 * @param  {GPUCommandEncoder} command_encoder
 * @param  {FrameBufferManager} frame_buffer_manager
 * @param  {PipelineManager} pipeline_manager
 * @param  {IAttachmentObject} main_attachment
 * @param  {string} pipeline_name - MSAA の接尾辞を除いた名前 / Name without the MSAA suffix
 * @return {GPURenderPassEncoder | null} パイプラインが無ければ null / null when the pipeline is missing
 * @method
 * @protected
 */
export const execute = (
    command_encoder: GPUCommandEncoder,
    frame_buffer_manager: FrameBufferManager,
    pipeline_manager: PipelineManager,
    main_attachment: IAttachmentObject,
    pipeline_name: string
): GPURenderPassEncoder | null => {

    const msaaView = main_attachment.msaa ? main_attachment.msaaTexture?.view : null;
    const colorView = msaaView || main_attachment.texture?.view;
    if (!colorView) {
        return null;
    }

    const stencilView = $isMaskTestEnabled()
        ? msaaView && main_attachment.msaaStencil?.view || main_attachment.stencil?.view
        : null;

    const name = msaaView ? `${pipeline_name}_msaa` : pipeline_name;
    const pipeline = stencilView
        ? pipeline_manager.getMaskedPipeline(name)
        : pipeline_manager.getPipeline(name);
    if (!pipeline) {
        return null;
    }

    // リゾルブ遅延: 書き込みパスでは解決しない
    if (msaaView) {
        main_attachment.msaaDirty = true;
    }

    const passEncoder = command_encoder.beginRenderPass(stencilView
        ? frame_buffer_manager.createStencilRenderPassDescriptor(colorView, stencilView, "load", "load", null)
        : frame_buffer_manager.createRenderPassDescriptor(colorView, 0, 0, 0, 0, "load", null)
    );
    passEncoder.setPipeline(pipeline);
    if (stencilView) {
        passEncoder.setStencilReference($getMaskStencilReference());
    }

    return passEncoder;
};
