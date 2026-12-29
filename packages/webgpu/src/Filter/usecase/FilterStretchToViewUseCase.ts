import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { ILocalFilterConfig } from "../../interface/ILocalFilterConfig";

/**
 * @description matrix (6) + srcSize (2) + dstSize (2) + padding (2)
 *
 * @type {Float32Array}
 * @private
 */
const $uniform12: Float32Array = new Float32Array(12);

/**
 * @description バインドグループエントリの事前確保配列
 *              Pre-allocated bind group entry array
 *
 * @type {GPUBindGroupEntry[]}
 * @private
 */
const $entries3: GPUBindGroupEntry[] = [
    { "binding": 0, "resource": { "buffer": null as unknown as GPUBuffer } },
    { "binding": 1, "resource": null as unknown as GPUSampler },
    { "binding": 2, "resource": null as unknown as GPUTextureView }
];

/**
 * @description 縮めてかけたフィルターの結果のうち、描画先に見える範囲だけを、表示の大きさに引き伸ばして返します。
 *              表示の大きさのテクスチャは上限を超えるので、全体は作りません。見える範囲が無ければ null です。
 *              Stretches the part of a reduced filter result that is visible in the destination to the displayed size.
 *              The whole is never made, as a texture of that size exceeds the limit. Returns null when nothing is visible.
 *
 * @param {ILocalFilterConfig} config フィルター設定 / Filter configuration
 * @param {IAttachmentObject} main_attachment 描画先 / Destination
 * @param {IAttachmentObject} attachment フィルターの結果 / Filter result
 * @param {number} scale 引き伸ばす倍率 / Stretch scale
 * @param {number} x 描画先での左端 / Left edge in the destination
 * @param {number} y 描画先での上端 / Top edge in the destination
 * @return {object | null}
 */
export const execute = (
    config: ILocalFilterConfig,
    main_attachment: IAttachmentObject | null | undefined,
    attachment: IAttachmentObject,
    scale: number,
    x: number,
    y: number
): { "attachment": IAttachmentObject, "x": number, "y": number } | null => {
    const pipeline = config.pipelineManager.getPipeline("texture_scale");
    const bindGroupLayout = config.pipelineManager.getBindGroupLayout("texture_scale");
    if (!main_attachment || !pipeline || !bindGroupLayout || !attachment.texture) {
        return null;
    }

    const xMin = Math.max(0, Math.floor(x));
    const yMin = Math.max(0, Math.floor(y));
    const width  = Math.min(main_attachment.width,  Math.ceil(x + attachment.width  * scale)) - xMin;
    const height = Math.min(main_attachment.height, Math.ceil(y + attachment.height * scale)) - yMin;
    if (!(width > 0 && height > 0)) {
        return null;
    }

    const view = config.frameBufferManager.createTemporaryAttachment(width, height);

    // matrix (6) + srcSize (2) + dstSize (2) + padding (2)
    $uniform12.fill(0);
    $uniform12[0] = $uniform12[3] = scale;
    $uniform12[4] = x - xMin;
    $uniform12[5] = y - yMin;
    $uniform12[6] = attachment.width;
    $uniform12[7] = attachment.height;
    $uniform12[8] = width;
    $uniform12[9] = height;

    $entries3[0].resource = config.bufferManager.allocateUniformBinding($uniform12);
    $entries3[1].resource = config.textureManager.createSampler("filter_scale_sampler", true);
    $entries3[2].resource = attachment.texture.view;
    const bindGroup = config.device.createBindGroup({
        "layout": bindGroupLayout,
        "entries": $entries3
    });

    const passEncoder = config.commandEncoder.beginRenderPass(
        config.frameBufferManager.createRenderPassDescriptor(view.texture!.view, 0, 0, 0, 0, "clear")
    );
    passEncoder.setPipeline(pipeline);
    passEncoder.setBindGroup(0, bindGroup);
    passEncoder.draw(6, 1, 0, 0);
    passEncoder.end();

    return { "attachment": view, "x": xMin, "y": yMin };
};
