import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { BufferManager } from "../../BufferManager";
import type { FrameBufferManager } from "../../FrameBufferManager";
import type { TextureManager } from "../../TextureManager";
import type { PipelineManager } from "../../Shader/PipelineManager";
import { getComplexBlendQueue, clearComplexBlendQueue } from "../../Blend/BlendInstancedManager";
import { execute as blendApplyComplexBlendUseCase } from "../../Blend/usecase/BlendApplyComplexBlendUseCase";
import {
    $getAtlasAttachmentObject,
    $getAtlasAttachmentObjectByIndex
} from "../../AtlasManager";
import { execute as blendApplyComplexBlendBatchUseCase } from "../../Blend/usecase/BlendApplyComplexBlendBatchUseCase";
import { execute as blendIsBatchableService } from "../../Blend/service/BlendIsBatchableService";
import { execute as maskBeginOutputPassService } from "../../Mask/service/MaskBeginOutputPassService";
import { execute as frameBufferManagerResolveAttachmentService } from "../../FrameBufferManager/service/FrameBufferManagerResolveAttachmentService";

// プリアロケート配列
/**
 * @description ユニフォームデータの事前確保配列（6要素）
 *              Pre-allocated uniform data array (6 elements)
 */
const $uniform6 = new Float32Array(6);
/**
 * @description ユニフォームデータの事前確保配列（8要素）
 *              Pre-allocated uniform data array (8 elements)
 */
const $uniform8 = new Float32Array(8);
/**
 * @description ユニフォームデータの事前確保配列（12要素）
 *              Pre-allocated uniform data array (12 elements)
 */
const $uniform12 = new Float32Array(12);

// プリアロケート BindGroup Entry 配列
/**
 * @description バインドグループエントリの事前確保配列
 *              Pre-allocated bind group entry array
 */
const $entries3: GPUBindGroupEntry[] = [
    { "binding": 0, "resource": { "buffer": null as unknown as GPUBuffer } },
    { "binding": 1, "resource": null as unknown as GPUSampler },
    { "binding": 2, "resource": null as unknown as GPUTextureView }
];

/**
 * @description 開いているパスで、ブレンド結果をメインアタッチメントに描画する
 *              Draws blend result to the main attachment in an open pass
 * @param {GPUDevice} device GPUデバイス / GPU device
 * @param {GPURenderPassEncoder} pass_encoder 描き込み先のパス / Pass to draw into
 * @param {IAttachmentObject} src_attachment ソースアタッチメント / Source attachment
 * @param {IAttachmentObject} main_attachment メインアタッチメント / Main attachment
 * @param {number} dst_x デスティネーションX座標 / Destination X coordinate
 * @param {number} dst_y デスティネーションY座標 / Destination Y coordinate
 * @param {TextureManager} texture_manager テクスチャマネージャ / Texture manager
 * @param {PipelineManager} pipeline_manager パイプラインマネージャ / Pipeline manager
 * @param {BufferManager} buffer_manager バッファマネージャ / Buffer manager
 * @return {void}
 */
const $drawToMainAttachment = (
    device: GPUDevice,
    pass_encoder: GPURenderPassEncoder,
    src_attachment: IAttachmentObject,
    main_attachment: IAttachmentObject,
    dst_x: number,
    dst_y: number,
    texture_manager: TextureManager,
    pipeline_manager: PipelineManager,
    buffer_manager: BufferManager
): void => {
    const bindGroupLayout = pipeline_manager.getBindGroupLayout("positioned_texture");

    if (!bindGroupLayout) {
        return;
    }

    $uniform8[0] = dst_x;
    $uniform8[1] = dst_y;
    $uniform8[2] = src_attachment.width;
    $uniform8[3] = src_attachment.height;
    $uniform8[4] = main_attachment.width;
    $uniform8[5] = main_attachment.height;
    $uniform8[6] = 0;
    $uniform8[7] = 0;
    const uniformBinding = buffer_manager.allocateUniformBinding($uniform8);

    const sampler = texture_manager.createSampler("complex_blend_output_sampler", false);

    $entries3[0].resource = uniformBinding;
    $entries3[1].resource = sampler;
    $entries3[2].resource = src_attachment.texture!.view;
    const bindGroup = device.createBindGroup({
        "layout": bindGroupLayout,
        "entries": $entries3
    });

    pass_encoder.setBindGroup(0, bindGroup);
    pass_encoder.draw(6, 1, 0, 0);
};

/**
 * @description 複雑なブレンドモードキューを処理する
 *              Processes the complex blend mode queue
 * @param {GPUDevice} device GPUデバイス / GPU device
 * @param {GPUCommandEncoder} command_encoder コマンドエンコーダ / Command encoder
 * @param {IAttachmentObject | null} main_attachment メインアタッチメント / Main attachment
 * @param {FrameBufferManager} frame_buffer_manager フレームバッファマネージャ / Frame buffer manager
 * @param {TextureManager} texture_manager テクスチャマネージャ / Texture manager
 * @param {PipelineManager} pipeline_manager パイプラインマネージャ / Pipeline manager
 * @param {BufferManager} buffer_manager バッファマネージャ / Buffer manager
 * @return {void}
 */
export const execute = (
    device: GPUDevice,
    command_encoder: GPUCommandEncoder,
    main_attachment: IAttachmentObject | null,
    frame_buffer_manager: FrameBufferManager,
    texture_manager: TextureManager,
    pipeline_manager: PipelineManager,
    buffer_manager: BufferManager
): void => {
    const queue = getComplexBlendQueue();

    if (queue.length === 0) {
        return;
    }

    if (!main_attachment || !main_attachment.texture) {
        clearComplexBlendQueue();
        return;
    }

    const atlasAttachment = $getAtlasAttachmentObject() || frame_buffer_manager.getAttachment("atlas");
    if (!atlasAttachment || !atlasAttachment.texture) {
        clearComplexBlendQueue();
        return;
    }

    // まとめられるものは、1 枚の共有テクスチャで合成する。残りは 1 つずつ合成する
    // Batchable items are blended together in one shared texture; the rest go one by one
    const batched = blendApplyComplexBlendBatchUseCase(
        device, command_encoder, queue, main_attachment, atlasAttachment,
        frame_buffer_manager, texture_manager, pipeline_manager, buffer_manager
    );

    const results: { "attachment": IAttachmentObject; "x": number; "y": number }[] = [];
    for (const item of queue) {
        const { node, x_min, y_min, x_max, y_max, color_transform, matrix, blend_mode, global_alpha, rect } = item;

        if (batched && blendIsBatchableService(item, main_attachment.width, main_attachment.height)) {
            continue;
        }

        // ノードごとに、そのノードがあるページから読む (選択中のページとは限らない)
        // Read each node from the page it lives on, which may not be the active page.
        const nodeAtlas = $getAtlasAttachmentObjectByIndex(node.index) || atlasAttachment;
        if (!nodeAtlas.texture) {
            continue;
        }

        const width = Math.ceil(Math.abs(x_max - x_min));
        const height = Math.ceil(Math.abs(y_max - y_min));

        if (width <= 0 || height <= 0) {
            continue;
        }

        const hasScale = matrix[0] !== 1 || matrix[1] !== 0 || matrix[3] !== 0 || matrix[4] !== 1;

        const heightX = matrix[3] * node.h;
        const heightY = matrix[4] * node.h;

        // 描画先より大きいものは、見える範囲だけを合成する。大きさそのままでは、テクスチャの上限を超えて
        // 作れないことがあり、そうなるとこのフレームの描画がすべて失われる
        // Blend only the visible part of an item larger than the destination. At its full size the texture may
        // exceed the limit, and then everything drawn in this frame is lost
        const isClipped = rect[2] - rect[0] > main_attachment.width || rect[3] - rect[1] > main_attachment.height;
        const dstX = isClipped ? Math.max(0, rect[0]) : rect[0];
        const dstY = isClipped ? Math.max(0, rect[1]) : rect[1];
        const dstBottom = isClipped ? Math.min(main_attachment.height, rect[3]) : rect[3];
        const blendWidth = (isClipped ? Math.min(main_attachment.width, rect[2]) : rect[2]) - dstX;
        const blendHeight = dstBottom - dstY;

        if (dstX >= main_attachment.width || dstY >= main_attachment.height
            || dstX + blendWidth <= 0 || dstY + blendHeight <= 0
            || blendWidth <= 0 || blendHeight <= 0
        ) {
            continue;
        }

        // 1. ソーステクスチャを作成
        let srcAttachment: IAttachmentObject;

        if (hasScale) {
            srcAttachment = frame_buffer_manager.createTemporaryAttachment(blendWidth, blendHeight);

            const scalePipeline = pipeline_manager.getPipeline("complex_blend_scale");
            const scaleBindGroupLayout = pipeline_manager.getBindGroupLayout("texture_scale");

            if (scalePipeline && scaleBindGroupLayout) {
                // アトラスの中身は上下が逆で、次の合成でもう一度逆になる。ここでは上下が逆の座標のまま変換する
                // Atlas content is upside down and the blend below flips it again, so transform it in flipped space
                $uniform6[0] = matrix[0];
                $uniform6[1] = -matrix[1];
                $uniform6[2] = -matrix[3];
                $uniform6[3] = matrix[4];
                $uniform6[4] = matrix[6] - dstX + heightX;
                $uniform6[5] = blendHeight - (matrix[7] - dstY) - heightY;

                const originalAttachment = frame_buffer_manager.createTemporaryAttachment(node.w, node.h);
                command_encoder.copyTextureToTexture(
                    {
                        "texture": nodeAtlas.texture.resource,
                        "origin": { "x": node.x, "y": node.y, "z": 0 }
                    },
                    {
                        "texture": originalAttachment.texture!.resource,
                        "origin": { "x": 0, "y": 0, "z": 0 }
                    },
                    { "width": node.w, "height": node.h }
                );

                $uniform12[0] = $uniform6[0];
                $uniform12[1] = $uniform6[1];
                $uniform12[2] = $uniform6[2];
                $uniform12[3] = $uniform6[3];
                $uniform12[4] = $uniform6[4];
                $uniform12[5] = $uniform6[5];
                $uniform12[6] = node.w;
                $uniform12[7] = node.h;
                $uniform12[8] = blendWidth;
                $uniform12[9] = blendHeight;
                $uniform12[10] = 0;
                $uniform12[11] = 0;
                const uniformBinding = buffer_manager.allocateUniformBinding($uniform12);

                const sampler = texture_manager.createSampler("scale_sampler", true);
                $entries3[0].resource = uniformBinding;
                $entries3[1].resource = sampler;
                $entries3[2].resource = originalAttachment.texture!.view;
                const bindGroup = device.createBindGroup({
                    "layout": scaleBindGroupLayout,
                    "entries": $entries3
                });

                const renderPassDescriptor = frame_buffer_manager.createRenderPassDescriptor(
                    srcAttachment.texture!.view,
                    0, 0, 0, 0,
                    "clear"
                );

                const passEncoder = command_encoder.beginRenderPass(renderPassDescriptor);
                passEncoder.setPipeline(scalePipeline);
                passEncoder.setBindGroup(0, bindGroup);
                passEncoder.draw(6, 1, 0, 0);
                passEncoder.end();

                frame_buffer_manager.releaseTemporaryAttachment(originalAttachment);
            } else {
                command_encoder.copyTextureToTexture(
                    {
                        "texture": nodeAtlas.texture.resource,
                        "origin": { "x": node.x, "y": node.y, "z": 0 }
                    },
                    {
                        "texture": srcAttachment.texture!.resource,
                        "origin": { "x": 0, "y": 0, "z": 0 }
                    },
                    { "width": Math.min(node.w, blendWidth), "height": Math.min(node.h, blendHeight) }
                );
            }
        } else {
            srcAttachment = frame_buffer_manager.createTemporaryAttachment(blendWidth, blendHeight);
            command_encoder.copyTextureToTexture(
                {
                    "texture": nodeAtlas.texture.resource,
                    // アトラスの中身は上下が逆なので、縦は下端から数える
                    // Atlas content is upside down, so count from the bottom edge
                    "origin": { "x": node.x + dstX - rect[0], "y": node.y + rect[3] - dstBottom, "z": 0 }
                },
                {
                    "texture": srcAttachment.texture!.resource,
                    "origin": { "x": 0, "y": 0, "z": 0 }
                },
                { "width": blendWidth, "height": blendHeight }
            );
        }

        // 2. 4x UNORM8背景は必要な領域だけを合成シェーダー内で解決する。
        // 解決済みテクスチャ自体は更新しないため、msaaDirtyは維持する。
        const msaa = main_attachment.msaaTexture;
        const resource = msaa?.resource;
        const useMsaaBackdrop = main_attachment.msaa && main_attachment.msaaDirty
            && !!msaa?.view
            && resource?.sampleCount === 4
            && (resource.usage & GPUTextureUsage.TEXTURE_BINDING) !== 0
            && (resource.format === "rgba8unorm" || resource.format === "bgra8unorm");
        if (useMsaaBackdrop) {
            // MSAAテクスチャを直接読むので、遅らせているクリアがあれば先に済ませる
            frame_buffer_manager.flushDeferredColorClear(command_encoder, msaa!.view);
        } else {
            frameBufferManagerResolveAttachmentService(command_encoder, frame_buffer_manager, main_attachment);
        }

        // 3. カラートランスフォームを準備（add値は 0〜255 で届くので 0〜1 に直す）
        $uniform8[0] = color_transform[0];
        $uniform8[1] = color_transform[1];
        $uniform8[2] = color_transform[2];
        $uniform8[3] = global_alpha;
        $uniform8[4] = color_transform[4] / 255;
        $uniform8[5] = color_transform[5] / 255;
        $uniform8[6] = color_transform[6] / 255;
        $uniform8[7] = 0;

        // 4. 複雑なブレンドを適用
        const blendedAttachment = blendApplyComplexBlendUseCase(
            srcAttachment,
            main_attachment,
            blend_mode,
            $uniform8,
            {
                "device": device,
                "commandEncoder": command_encoder,
                "bufferManager": buffer_manager,
                "frameBufferManager": frame_buffer_manager,
                "pipelineManager": pipeline_manager,
                "textureManager": texture_manager,
                "frameTextures": []
            },
            [dstX, dstY],
            useMsaaBackdrop ? msaa!.view : undefined
        );

        // 5. 結果は、すべての合成が終わってからまとめて描く
        results.push({ "attachment": blendedAttachment, "x": dstX, "y": dstY });

        // 6. 一時テクスチャを解放
        frame_buffer_manager.releaseTemporaryAttachment(srcAttachment);
    }

    // キューにあるものは互いに重ならないので、1 つのパスでまとめて書き戻せる
    // The queued items never overlap each other, so one pass can write all of them back
    if (results.length) {
        const passEncoder = maskBeginOutputPassService(
            command_encoder, frame_buffer_manager, pipeline_manager, main_attachment, "complex_blend_output"
        );
        for (const { attachment, x, y } of results) {
            if (passEncoder) {
                $drawToMainAttachment(
                    device, passEncoder, attachment, main_attachment, x, y,
                    texture_manager, pipeline_manager, buffer_manager
                );
            }
            frame_buffer_manager.releaseTemporaryAttachment(attachment);
        }
        passEncoder?.end();
    }

    clearComplexBlendQueue();
};
