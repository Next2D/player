import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { IComplexBlendItem } from "../../interface/IComplexBlendItem";
import type { BufferManager } from "../../BufferManager";
import type { FrameBufferManager } from "../../FrameBufferManager";
import type { TextureManager } from "../../TextureManager";
import type { PipelineManager } from "../../Shader/PipelineManager";
import { ShaderSource } from "../../Shader/ShaderSource";
import { $getAtlasAttachmentObjectByIndex } from "../../AtlasManager";
import { execute as blendIsBatchableService } from "../service/BlendIsBatchableService";
import { execute as maskBeginOutputPassService } from "../../Mask/service/MaskBeginOutputPassService";
import { execute as frameBufferManagerResolveAttachmentService } from "../../FrameBufferManager/service/FrameBufferManagerResolveAttachmentService";

/**
 * @description まとめて合成する最小の個数。少ないと、画面大のテクスチャを使う負担のほうが大きい
 *              Fewest items worth batching; below this the target-sized textures cost more than they save
 * @type {number}
 */
const $MIN_BATCH_ITEMS: number = 8;

/**
 * @description ユニフォームデータの事前確保配列（12要素）
 *              Pre-allocated uniform data array (12 elements)
 * @type {Float32Array}
 */
const $uniform12: Float32Array = new Float32Array(12);

/**
 * @description まとめて合成するもの
 *              Items blended in this batch
 * @type {IComplexBlendItem[]}
 */
const $items: IComplexBlendItem[] = [];

/**
 * @description 変換行列が拡大・縮小・回転を含むかを返す
 *              Returns whether the matrix scales or rotates
 * @param  {Float32Array} matrix - 変換行列 (3x3) / Transformation matrix (3x3)
 * @return {boolean}
 */
const $hasScale = (matrix: Float32Array): boolean =>
{
    return matrix[0] !== 1 || matrix[1] !== 0 || matrix[3] !== 0 || matrix[4] !== 1;
};

/**
 * @description 描く範囲を、描画先の中の部分だけに限る
 *              Limits drawing to the part of the area inside the target
 * @param  {GPURenderPassEncoder} pass - 描画パス / Render pass
 * @param  {Float32Array} rect - [左, 上, 右, 下] / [left, top, right, bottom]
 * @param  {number} width - 描画先の幅 / Target width
 * @param  {number} height - 描画先の高さ / Target height
 * @return {void}
 */
const $setVisibleViewport = (pass: GPURenderPassEncoder, rect: Float32Array, width: number, height: number): void =>
{
    const left = Math.max(0, rect[0]);
    const top  = Math.max(0, rect[1]);
    pass.setViewport(left, top, Math.min(width, rect[2]) - left, Math.min(height, rect[3]) - top, 0, 1);
};

/**
 * @description 拡大・縮小・回転のあるものを、描画先と同じ座標の 1 枚のテクスチャへまとめて変換する
 *              Transforms every scaled or rotated item into one texture sharing the target's coordinates
 * @param  {GPUDevice} device - GPUデバイス / GPU device
 * @param  {GPUCommandEncoder} command_encoder - コマンドエンコーダ / Command encoder
 * @param  {IAttachmentObject} main_attachment - 描画先 / Target attachment
 * @param  {IAttachmentObject} atlas_attachment - 既定のアトラス / Default atlas
 * @param  {FrameBufferManager} frame_buffer_manager - フレームバッファマネージャ / Frame buffer manager
 * @param  {TextureManager} texture_manager - テクスチャマネージャ / Texture manager
 * @param  {PipelineManager} pipeline_manager - パイプラインマネージャ / Pipeline manager
 * @param  {BufferManager} buffer_manager - バッファマネージャ / Buffer manager
 * @return {IAttachmentObject | null}
 */
const $drawScaledSources = (
    device: GPUDevice,
    command_encoder: GPUCommandEncoder,
    main_attachment: IAttachmentObject,
    atlas_attachment: IAttachmentObject,
    frame_buffer_manager: FrameBufferManager,
    texture_manager: TextureManager,
    pipeline_manager: PipelineManager,
    buffer_manager: BufferManager
): IAttachmentObject | null => {

    // コピーは描画パスの中ではできないので、先にすべて済ませる
    // Copies cannot run inside a render pass, so finish all of them first
    const originals: IAttachmentObject[] = [];
    for (const { node, matrix } of $items) {
        if (!$hasScale(matrix)) {
            continue;
        }
        const atlas = $getAtlasAttachmentObjectByIndex(node.index) || atlas_attachment;
        const original = frame_buffer_manager.createTemporaryAttachment(node.w, node.h);
        command_encoder.copyTextureToTexture(
            { "texture": atlas.texture!.resource, "origin": { "x": node.x, "y": node.y, "z": 0 } },
            { "texture": original.texture!.resource, "origin": { "x": 0, "y": 0, "z": 0 } },
            { "width": node.w, "height": node.h }
        );
        originals.push(original);
    }
    if (!originals.length) {
        return null;
    }

    const layout  = pipeline_manager.getBindGroupLayout("texture_scale")!;
    const sampler = texture_manager.createSampler("scale_sampler", true);
    const target  = frame_buffer_manager.createTemporaryAttachment(main_attachment.width, main_attachment.height);
    const pass    = command_encoder.beginRenderPass(
        frame_buffer_manager.createRenderPassDescriptor(target.texture!.view, 0, 0, 0, 0, "clear")
    );
    pass.setPipeline(pipeline_manager.getPipeline("complex_blend_scale")!);

    let index = 0;
    for (const { node, matrix, rect } of $items) {
        if (!$hasScale(matrix)) {
            continue;
        }
        const original = originals[index++];
        const width  = rect[2] - rect[0];
        const height = rect[3] - rect[1];

        // アトラスの中身は上下が逆なので、範囲の中で上下が逆の座標のまま変換する
        // Atlas content is upside down, so transform it in space flipped within the area
        $uniform12[0]  = matrix[0];
        $uniform12[1]  = -matrix[1];
        $uniform12[2]  = -matrix[3];
        $uniform12[3]  = matrix[4];
        $uniform12[4]  = matrix[6] - rect[0] + matrix[3] * node.h;
        $uniform12[5]  = height - (matrix[7] - rect[1]) - matrix[4] * node.h;
        $uniform12[6]  = node.w;
        $uniform12[7]  = node.h;
        $uniform12[8]  = width;
        $uniform12[9]  = height;
        $uniform12[10] = 0;
        $uniform12[11] = 0;

        pass.setViewport(rect[0], rect[1], width, height, 0, 1);
        pass.setBindGroup(0, device.createBindGroup({
            "layout": layout,
            "entries": [
                { "binding": 0, "resource": buffer_manager.allocateUniformBinding($uniform12) },
                { "binding": 1, "resource": sampler },
                { "binding": 2, "resource": original.texture!.view }
            ]
        }));
        pass.draw(6, 1, 0, 0);
    }
    pass.end();

    for (const original of originals) {
        frame_buffer_manager.releaseTemporaryAttachment(original);
    }
    return target;
};

/**
 * @description まとめられる合成を、描画先と同じ座標の共有テクスチャ 1 枚でまとめて行う。
 *              キューの中身は互いに重ならないので、同じ位置に描いてもぶつからない
 *              Blends every batchable item through one texture sharing the target's coordinates.
 *              Queued items never overlap, so drawing them at their own positions cannot collide
 *
 * @param  {GPUDevice} device - GPUデバイス / GPU device
 * @param  {GPUCommandEncoder} command_encoder - コマンドエンコーダ / Command encoder
 * @param  {IComplexBlendItem[]} queue - 合成待ちのもの / Queued items
 * @param  {IAttachmentObject} main_attachment - 描画先 / Target attachment
 * @param  {IAttachmentObject} atlas_attachment - 既定のアトラス / Default atlas
 * @param  {FrameBufferManager} frame_buffer_manager - フレームバッファマネージャ / Frame buffer manager
 * @param  {TextureManager} texture_manager - テクスチャマネージャ / Texture manager
 * @param  {PipelineManager} pipeline_manager - パイプラインマネージャ / Pipeline manager
 * @param  {BufferManager} buffer_manager - バッファマネージャ / Buffer manager
 * @return {boolean} まとめて描いたら true。false なら何も描いていない / true when drawn; false when nothing was drawn
 * @method
 * @protected
 */
export const execute = (
    device: GPUDevice,
    command_encoder: GPUCommandEncoder,
    queue: IComplexBlendItem[],
    main_attachment: IAttachmentObject,
    atlas_attachment: IAttachmentObject,
    frame_buffer_manager: FrameBufferManager,
    texture_manager: TextureManager,
    pipeline_manager: PipelineManager,
    buffer_manager: BufferManager
): boolean => {

    if (queue.length < $MIN_BATCH_ITEMS) {
        return false;
    }

    $items.length = 0;
    for (const item of queue) {
        if (blendIsBatchableService(item, main_attachment.width, main_attachment.height)) {
            $items.push(item);
        }
    }
    if ($items.length < $MIN_BATCH_ITEMS) {
        $items.length = 0;
        return false;
    }

    // 4x の UNORM8 の背景は、合成のシェーダーの中で必要な画素だけを解決する
    // A 4x UNORM8 backdrop is resolved inside the blend shader, only where it is needed
    const msaa = main_attachment.msaaTexture;
    const resource = msaa?.resource;
    const useMsaaBackdrop = main_attachment.msaa && main_attachment.msaaDirty
        && !!msaa?.view
        && resource?.sampleCount === 4
        && (resource.usage & GPUTextureUsage.TEXTURE_BINDING) !== 0
        && (resource.format === "rgba8unorm" || resource.format === "bgra8unorm");

    const pipeline = pipeline_manager.getPipeline(useMsaaBackdrop ? "complex_blend_shared_msaa" : "complex_blend_shared");
    const layout = pipeline_manager.getBindGroupLayout(useMsaaBackdrop ? "complex_blend_msaa" : "complex_blend");
    const outputLayout = pipeline_manager.getBindGroupLayout("positioned_texture");
    if (!pipeline || !layout || !outputLayout) {
        $items.length = 0;
        return false;
    }

    const scaled = $drawScaledSources(
        device, command_encoder, main_attachment, atlas_attachment,
        frame_buffer_manager, texture_manager, pipeline_manager, buffer_manager
    );

    if (useMsaaBackdrop) {
        // MSAAテクスチャを直接読むので、遅らせているクリアがあれば先に済ませる
        frame_buffer_manager.flushDeferredColorClear(command_encoder, msaa!.view);
    } else {
        frameBufferManagerResolveAttachmentService(command_encoder, frame_buffer_manager, main_attachment);
    }

    const sampler = texture_manager.createSampler("complex_blend_sampler", true);
    const backdrop = useMsaaBackdrop ? msaa!.view : main_attachment.texture!.view;
    const shared = frame_buffer_manager.createTemporaryAttachment(main_attachment.width, main_attachment.height);
    const pass = command_encoder.beginRenderPass(
        frame_buffer_manager.createRenderPassDescriptor(shared.texture!.view, 0, 0, 0, 0, "clear")
    );
    pass.setPipeline(pipeline);
    for (const { node, matrix, rect, color_transform, global_alpha, blend_mode } of $items) {
        const height = rect[3] - rect[1];
        const useScaled = $hasScale(matrix);

        // カラートランスフォーム（add値は 0〜255 で届くので 0〜1 に直す）
        $uniform12[0]  = color_transform[0];
        $uniform12[1]  = color_transform[1];
        $uniform12[2]  = color_transform[2];
        $uniform12[3]  = global_alpha;
        $uniform12[4]  = color_transform[4] / 255;
        $uniform12[5]  = color_transform[5] / 255;
        $uniform12[6]  = color_transform[6] / 255;
        $uniform12[7]  = 0;
        $uniform12[8]  = ShaderSource.getBlendModeIndex(blend_mode);
        // 描く画素から、読む画素を求めるための差。読む側は上下が逆
        // Offsets from the output pixel to the source texel; the source is upside down
        $uniform12[9]  = useScaled ? 0 : node.x - rect[0];
        $uniform12[10] = (useScaled ? rect[1] : node.y) + height - 1 + rect[1];
        $uniform12[11] = 0;

        const atlas = $getAtlasAttachmentObjectByIndex(node.index) || atlas_attachment;
        $setVisibleViewport(pass, rect, main_attachment.width, main_attachment.height);
        pass.setBindGroup(0, device.createBindGroup({
            "layout": layout,
            "entries": [
                { "binding": 0, "resource": buffer_manager.allocateUniformBinding($uniform12) },
                { "binding": 1, "resource": sampler },
                { "binding": 2, "resource": backdrop },
                { "binding": 3, "resource": useScaled ? scaled!.texture!.view : atlas.texture!.view }
            ]
        }));
        pass.draw(6, 1, 0, 0);
    }
    pass.end();

    const outputPass = maskBeginOutputPassService(
        command_encoder, frame_buffer_manager, pipeline_manager, main_attachment, "complex_blend_shared_output"
    );
    if (outputPass) {
        outputPass.setBindGroup(0, device.createBindGroup({
            "layout": outputLayout,
            "entries": [
                { "binding": 0, "resource": buffer_manager.allocateUniformBinding($uniform12) },
                { "binding": 1, "resource": sampler },
                { "binding": 2, "resource": shared.texture!.view }
            ]
        }));
        for (const { rect } of $items) {
            $setVisibleViewport(outputPass, rect, main_attachment.width, main_attachment.height);
            outputPass.draw(6, 1, 0, 0);
        }
        outputPass.end();
    }

    if (scaled) {
        frame_buffer_manager.releaseTemporaryAttachment(scaled);
    }
    frame_buffer_manager.releaseTemporaryAttachment(shared);
    $items.length = 0;
    return true;
};
