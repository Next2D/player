import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { IFilterConfig } from "../../interface/IFilterConfig";
import { $offset } from "../FilterOffset";
import { calculateBlurParams, calculateDirectionalBlurParams } from "../BlurFilterUseCase";

/**
 * @description プリアロケートされたFloat32Array (サイズ4)
 */
const $uniform4 = new Float32Array(4);

/**
 * @description プリアロケートされたBindGroupEntry配列 (バインディング3つ)
 */
const $entries3: GPUBindGroupEntry[] = [
    { "binding": 0, "resource": { "buffer": null as unknown as GPUBuffer } },
    { "binding": 1, "resource": null as unknown as GPUSampler },
    { "binding": 2, "resource": null as unknown as GPUTextureView }
];

interface IBlurBindingCache {
    "device": GPUDevice;
    "layout": GPUBindGroupLayout;
    "sampler": GPUSampler;
    "buffer": GPUBuffer;
    "size": number | undefined;
    "groups": Map<number, GPUBindGroup>;
}

// Only the latest buffer/layout/sampler combination is kept for each live view.
// Static offsets remain distinct; cap churn when the frame's allocation order changes.
const $blurBindingCache = new WeakMap<GPUTextureView, IBlurBindingCache>();

const $getBlurBindGroup = (
    device: GPUDevice,
    layout: GPUBindGroupLayout,
    sampler: GPUSampler,
    view: GPUTextureView,
    binding: GPUBufferBinding,
    cacheable: boolean
): GPUBindGroup => {
    let cache: IBlurBindingCache | undefined;
    const offset = binding.offset ?? 0;
    if (cacheable) {
        cache = $blurBindingCache.get(view);
        if (!cache || cache.device !== device || cache.layout !== layout
            || cache.sampler !== sampler || cache.buffer !== binding.buffer || cache.size !== binding.size) {
            cache = { device, layout, sampler, "buffer": binding.buffer, "size": binding.size, "groups": new Map() };
            $blurBindingCache.set(view, cache);
        }
        const existing = cache.groups.get(offset);
        if (existing) {
            return existing;
        }
    }
    $entries3[0].resource = binding;
    $entries3[1].resource = sampler;
    $entries3[2].resource = view;
    const group = device.createBindGroup({ layout, "entries": $entries3 });
    if (cache) {
        if (cache.groups.size >= 64) {
            cache.groups.clear();
        }
        cache.groups.set(offset, group);
    }
    return group;
};

/**
 * @description copy/upscale 用の定数uniform(scale=1,1 offset=0,0)の永続バッファ
 *              Persistent uniform buffer for the constant copy/upscale uniform
 */
let $identityUvUniformBuffer: GPUBuffer | null = null;

/**
 * @description copy/upscale 用の source view キー BindGroup キャッシュ。
 *              uniform・sampler・layout が全て安定のため view のみが可変。
 *              BindGroup cache keyed by source view for copy/upscale passes.
 */
const $identityCopyBindGroups: WeakMap<GPUTextureView, GPUBindGroup> = new WeakMap();

/**
 * @description 定数uniformのコピー用BindGroupを取得(なければ生成してキャッシュ)
 *              Get (or lazily create) the cached copy bind group for a source view.
 *
 * @param  {GPUDevice} device
 * @param  {GPUBindGroupLayout} bind_group_layout
 * @param  {GPUSampler} sampler
 * @param  {GPUTextureView} source_view
 * @return {GPUBindGroup}
 */
const $getIdentityCopyBindGroup = (
    device: GPUDevice,
    bind_group_layout: GPUBindGroupLayout,
    sampler: GPUSampler,
    source_view: GPUTextureView
): GPUBindGroup => {

    if (!$identityUvUniformBuffer) {
        $uniform4[0] = 1;
        $uniform4[1] = 1;
        $uniform4[2] = 0;
        $uniform4[3] = 0;
        $identityUvUniformBuffer = device.createBuffer({
            "size": $uniform4.byteLength,
            "usage": GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
        });
        device.queue.writeBuffer($identityUvUniformBuffer, 0, $uniform4);
    }

    let bindGroup = $identityCopyBindGroups.get(source_view);
    if (!bindGroup) {
        bindGroup = device.createBindGroup({
            "layout": bind_group_layout,
            "entries": [
                { "binding": 0, "resource": { "buffer": $identityUvUniformBuffer } },
                { "binding": 1, "resource": sampler },
                { "binding": 2, "resource": source_view }
            ]
        });
        $identityCopyBindGroups.set(source_view, bindGroup);
    }

    return bindGroup;
};

/**
 * @description ブラーフィルターを適用
 *              Apply blur filter
 *
 * @param  {IAttachmentObject} source_attachment - 入力テクスチャ（アタッチメント）
 * @param  {Float32Array} matrix - 変換行列
 * @param  {number} blur_x - X方向のブラー量
 * @param  {number} blur_y - Y方向のブラー量
 * @param  {number} quality - クオリティ (1-15)
 * @param  {number} device_pixel_ratio - デバイスピクセル比
 * @param  {IFilterConfig} config - WebGPUリソース設定
 * @return {IAttachmentObject} - フィルター適用後のアタッチメント
 */
export const execute = (
    source_attachment: IAttachmentObject,
    matrix: Float32Array,
    blur_x: number,
    blur_y: number,
    quality: number,
    device_pixel_ratio: number,
    config: IFilterConfig
): IAttachmentObject => {

    const { device, commandEncoder, frameBufferManager, pipelineManager, textureManager } = config;

    // ブラーパラメータを計算
    const blurParams = calculateBlurParams(matrix, blur_x, blur_y, quality, device_pixel_ratio);
    const { baseBlurX, baseBlurY, offsetX, offsetY, bufferScaleX, bufferScaleY } = blurParams;

    // オフセットを更新
    $offset.x += offsetX;
    $offset.y += offsetY;

    // ブラー用バッファサイズを計算
    const width = source_attachment.width + offsetX * 2;
    const height = source_attachment.height + offsetY * 2;
    const bufferWidth = Math.ceil(width * bufferScaleX);
    const bufferHeight = Math.ceil(height * bufferScaleY);

    // ピンポンバッファ用の一時アタッチメントを作成
    const attachment0 = frameBufferManager.createTemporaryAttachment(bufferWidth, bufferHeight);
    const attachment1 = frameBufferManager.createTemporaryAttachment(bufferWidth, bufferHeight);

    // サンプラーを作成（線形補間）
    const sampler = textureManager.createSampler("blur_sampler", true);

    // ソーステクスチャをattachment0にコピー（スケーリング付き）
    copyTextureToAttachment(
        device, commandEncoder, frameBufferManager, pipelineManager,
        source_attachment, attachment0, sampler,
        bufferScaleX, bufferScaleY,
        offsetX * bufferScaleX, offsetY * bufferScaleY
    );

    // バッファスケールを考慮したブラー値
    const bufferBlurX = baseBlurX * bufferScaleX;
    const bufferBlurY = baseBlurY * bufferScaleY;

    // ブラーパスを実行
    const attachments = [attachment0, attachment1];
    let attachmentIndex = 0;

    for (let q = 0; q < quality; ++q) {
        // 水平ブラー
        if (blur_x > 0) {
            const srcIndex = attachmentIndex;
            attachmentIndex = (attachmentIndex + 1) % 2;

            applyDirectionalBlur(
                device, commandEncoder, frameBufferManager, pipelineManager,
                attachments[srcIndex], attachments[attachmentIndex], sampler,
                true, bufferBlurX, config.bufferManager
            );
        }

        // 垂直ブラー
        if (blur_y > 0) {
            const srcIndex = attachmentIndex;
            attachmentIndex = (attachmentIndex + 1) % 2;

            applyDirectionalBlur(
                device, commandEncoder, frameBufferManager, pipelineManager,
                attachments[srcIndex], attachments[attachmentIndex], sampler,
                false, bufferBlurY, config.bufferManager
            );
        }
    }

    // 結果のアタッチメント
    let resultAttachment = attachments[attachmentIndex];

    // バッファスケールが1でない場合は元のサイズにアップスケール
    if (bufferScaleX !== 1 || bufferScaleY !== 1) {
        const finalAttachment = frameBufferManager.createTemporaryAttachment(width, height);

        upscaleTexture(
            device, commandEncoder, frameBufferManager, pipelineManager,
            resultAttachment, finalAttachment, sampler
        );

        // ピンポンバッファを解放
        frameBufferManager.releaseTemporaryAttachment(attachment0);
        frameBufferManager.releaseTemporaryAttachment(attachment1);

        resultAttachment = finalAttachment;
    } else {
        // 使わなかったバッファを解放
        const unusedIndex = (attachmentIndex + 1) % 2;
        frameBufferManager.releaseTemporaryAttachment(attachments[unusedIndex]);
    }

    return resultAttachment;
};

/**
 * @description テクスチャをアタッチメントにコピー（オフセット位置に配置、スケーリング対応）
 *              Copy texture to attachment with offset placement and scaling support
 *
 * @param  {GPUDevice} device - GPUデバイス
 * @param  {GPUCommandEncoder} command_encoder - コマンドエンコーダー
 * @param  {IFilterConfig["frameBufferManager"]} frame_buffer_manager - フレームバッファマネージャー
 * @param  {IFilterConfig["pipelineManager"]} pipeline_manager - パイプラインマネージャー
 * @param  {IAttachmentObject} source - ソーステクスチャ
 * @param  {IAttachmentObject} dest - デストテクスチャ（ソースより大きい）
 * @param  {GPUSampler} sampler - サンプラー
 * @param  {number} buffer_scale_x - X方向のバッファスケール
 * @param  {number} buffer_scale_y - Y方向のバッファスケール
 * @param  {number} pixel_offset_x - デスト内でのX方向オフセット（ピクセル単位、スケーリング済み）
 * @param  {number} pixel_offset_y - デスト内でのY方向オフセット（ピクセル単位、スケーリング済み）
 * @return {void}
 */
const copyTextureToAttachment = (
    device: GPUDevice,
    command_encoder: GPUCommandEncoder,
    frame_buffer_manager: IFilterConfig["frameBufferManager"],
    pipeline_manager: IFilterConfig["pipelineManager"],
    source: IAttachmentObject,
    dest: IAttachmentObject,
    sampler: GPUSampler,
    buffer_scale_x: number,
    buffer_scale_y: number,
    pixel_offset_x: number,
    pixel_offset_y: number
): void => {
    // texture_copy_rgba8を使用し、ビューポートでオフセットを制御
    const pipeline = pipeline_manager.getPipeline("texture_copy_rgba8");
    const bindGroupLayout = pipeline_manager.getBindGroupLayout("texture_copy");

    if (!pipeline || !bindGroupLayout) {
        console.error("[WebGPU BlurFilter] texture_copy_rgba8 pipeline not found");
        return;
    }

    // デスト内でのソース描画サイズ（スケーリング後）
    const scaledSourceWidth = source.width * buffer_scale_x;
    const scaledSourceHeight = source.height * buffer_scale_y;

    // シェーダー: uv = texCoord * scale + offset
    // ソース全体をサンプリングするので scale = 1, offset = 0 (定数)
    // uniformは永続バッファ、BindGroupはsource viewキーで再利用
    const bindGroup = $getIdentityCopyBindGroup(
        device, bindGroupLayout, sampler, source.texture!.view
    );

    const renderPassDescriptor = frame_buffer_manager.createRenderPassDescriptor(
        dest.texture!.view, 0, 0, 0, 0, "clear"
    );

    const passEncoder = command_encoder.beginRenderPass(renderPassDescriptor);
    passEncoder.setPipeline(pipeline);
    passEncoder.setBindGroup(0, bindGroup);

    // ビューポートを設定してオフセット位置に描画
    passEncoder.setViewport(
        pixel_offset_x, pixel_offset_y,
        scaledSourceWidth, scaledSourceHeight,
        0, 1
    );
    passEncoder.setScissorRect(
        Math.floor(pixel_offset_x), Math.floor(pixel_offset_y),
        Math.ceil(scaledSourceWidth), Math.ceil(scaledSourceHeight)
    );

    passEncoder.draw(6, 1, 0, 0);
    passEncoder.end();
};

/**
 * @description 方向ブラーを適用
 *              Apply directional blur pass
 *
 * @param  {GPUDevice} device - GPUデバイス
 * @param  {GPUCommandEncoder} command_encoder - コマンドエンコーダー
 * @param  {IFilterConfig["frameBufferManager"]} frame_buffer_manager - フレームバッファマネージャー
 * @param  {IFilterConfig["pipelineManager"]} pipeline_manager - パイプラインマネージャー
 * @param  {IAttachmentObject} source - ソーステクスチャ
 * @param  {IAttachmentObject} dest - デストテクスチャ
 * @param  {GPUSampler} sampler - サンプラー
 * @param  {boolean} is_horizontal - 水平方向かどうか
 * @param  {number} blur - ブラー量
 * @param  {IFilterConfig["bufferManager"]} [buffer_manager] - バッファマネージャー
 * @return {void}
 */
const applyDirectionalBlur = (
    device: GPUDevice,
    command_encoder: GPUCommandEncoder,
    frame_buffer_manager: IFilterConfig["frameBufferManager"],
    pipeline_manager: IFilterConfig["pipelineManager"],
    source: IAttachmentObject,
    dest: IAttachmentObject,
    sampler: GPUSampler,
    is_horizontal: boolean,
    blur: number,
    buffer_manager?: IFilterConfig["bufferManager"]
): void => {
    const params = calculateDirectionalBlurParams(
        is_horizontal, blur,
        source.width, source.height
    );

    const { offsetX, offsetY, fraction, samples, halfBlur } = params;

    // halfBlurに対応するパイプラインを取得（1〜16の範囲でクランプ）
    const clampedHalfBlur = Math.max(1, Math.min(16, halfBlur));
    const pipeline = pipeline_manager.getPipeline(`blur_filter_${clampedHalfBlur}`);
    const bindGroupLayout = pipeline_manager.getBindGroupLayout("blur_filter");

    if (!pipeline || !bindGroupLayout) {
        console.error(`[WebGPU BlurFilter] blur_filter_${clampedHalfBlur} pipeline not found`);
        return;
    }

    // ユニフォームバッファ: offset(2) + fraction + samples
    $uniform4[0] = offsetX;
    $uniform4[1] = offsetY;
    $uniform4[2] = fraction;
    $uniform4[3] = samples;
    let uniformBinding: GPUBufferBinding;
    if (buffer_manager) {
        uniformBinding = buffer_manager.allocateUniformBinding($uniform4);
    } else {
        const uniformBuffer = device.createBuffer({
            "size": $uniform4.byteLength,
            "usage": GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
        });
        device.queue.writeBuffer(uniformBuffer, 0, $uniform4);
        uniformBinding = { "buffer": uniformBuffer, "offset": 0, "size": $uniform4.byteLength };
    }

    const bindGroup = $getBlurBindGroup(
        device, bindGroupLayout, sampler, source.texture!.view, uniformBinding, !!buffer_manager
    );

    const renderPassDescriptor = frame_buffer_manager.createRenderPassDescriptor(
        dest.texture!.view, 0, 0, 0, 0, "clear"
    );

    const passEncoder = command_encoder.beginRenderPass(renderPassDescriptor);
    passEncoder.setPipeline(pipeline);
    passEncoder.setBindGroup(0, bindGroup);
    passEncoder.draw(6, 1, 0, 0);
    passEncoder.end();
    // Note: uniformBuffer is not destroyed here - it will be garbage collected after GPU submission
};

/**
 * @description テクスチャをアップスケール（ソース全体をデスト全体にマッピング）
 *              Upscale texture by mapping entire source to entire destination
 *
 * @param  {GPUDevice} device - GPUデバイス
 * @param  {GPUCommandEncoder} command_encoder - コマンドエンコーダー
 * @param  {IFilterConfig["frameBufferManager"]} frame_buffer_manager - フレームバッファマネージャー
 * @param  {IFilterConfig["pipelineManager"]} pipeline_manager - パイプラインマネージャー
 * @param  {IAttachmentObject} source - ソーステクスチャ
 * @param  {IAttachmentObject} dest - デストテクスチャ
 * @param  {GPUSampler} sampler - サンプラー
 * @return {void}
 */
const upscaleTexture = (
    device: GPUDevice,
    command_encoder: GPUCommandEncoder,
    frame_buffer_manager: IFilterConfig["frameBufferManager"],
    pipeline_manager: IFilterConfig["pipelineManager"],
    source: IAttachmentObject,
    dest: IAttachmentObject,
    sampler: GPUSampler
): void => {
    // temp_アタッチメントはrgba8unormフォーマットなので、texture_copy_rgba8パイプラインを使用
    const pipeline = pipeline_manager.getPipeline("texture_copy_rgba8");
    const bindGroupLayout = pipeline_manager.getBindGroupLayout("texture_copy");

    if (!pipeline || !bindGroupLayout) {
        console.error("[WebGPU BlurFilter] texture_copy_rgba8 pipeline not found");
        return;
    }

    // アップスケールではソース全体をデスト全体にマッピング
    // シェーダー: uv = (texCoord - offset) * scale
    // scale = 1, offset = 0 で uv = texCoord となり、ソース全体がデスト全体にマッピングされる
    // uniformは永続バッファ、BindGroupはsource viewキーで再利用
    const bindGroup = $getIdentityCopyBindGroup(
        device, bindGroupLayout, sampler, source.texture!.view
    );

    const renderPassDescriptor = frame_buffer_manager.createRenderPassDescriptor(
        dest.texture!.view, 0, 0, 0, 0, "clear"
    );

    const passEncoder = command_encoder.beginRenderPass(renderPassDescriptor);
    passEncoder.setPipeline(pipeline);
    passEncoder.setBindGroup(0, bindGroup);
    passEncoder.draw(6, 1, 0, 0);
    passEncoder.end();
};
