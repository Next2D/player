import type { BufferManager } from "../../BufferManager";
import type { PipelineManager } from "../../Shader/PipelineManager";
import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import { execute as maskFillStencilService } from "./MaskFillStencilService";

/**
 * @description マスクの合成処理（ネストされたマスク対応）
 *              Union mask processing for nested masks.
 *              使い切ったステンシルビットを、自分の段の 1 ビットにまとめて空ける
 *              Merges the used stencil bits into the bit of the current level to free the rest.
 *
 * @param  {GPUDevice} device - GPUデバイス / GPU device
 * @param  {GPURenderPassEncoder} render_pass_encoder - レンダーパスエンコーダ / Render pass encoder
 * @param  {BufferManager} buffer_manager - バッファマネージャ / Buffer manager
 * @param  {PipelineManager} pipeline_manager - パイプラインマネージャ / Pipeline manager
 * @param  {IAttachmentObject} current_attachment - 現在のアタッチメントオブジェクト / Current attachment object
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    device: GPUDevice,
    render_pass_encoder: GPURenderPassEncoder,
    buffer_manager: BufferManager,
    pipeline_manager: PipelineManager,
    current_attachment: IAttachmentObject
): void => {
    if (!current_attachment) {
        return;
    }

    const clipLevel = current_attachment.clipLevel;

    // 自分の段以上のビットが 1 つでも立っていれば、自分の段のビットだけにまとめる（親のマスクのビットは変えない）
    maskFillStencilService(
        device, render_pass_encoder, buffer_manager, pipeline_manager,
        `mask_union_merge_${clipLevel}`, 1 << clipLevel - 1
    );
};
