import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { IBlendMode } from "../../interface/IBlendMode";
import type { BufferManager } from "../../BufferManager";
import type { FrameBufferManager } from "../../FrameBufferManager";
import type { TextureManager } from "../../TextureManager";
import type { PipelineManager } from "../../Shader/PipelineManager";
import { getInstancedShaderManager } from "../../Blend/BlendInstancedManager";
import { $currentBlendMode } from "../../Blend";
import { renderQueue } from "@next2d/render-queue";
import {
    $isMaskTestEnabled,
    $getMaskStencilReference
} from "../../Mask";
import { $getAtlasAttachmentObjectByIndex, $getCurrentAtlasIndex } from "../../AtlasManager";

/**
 * @description atlasViewをキーにしたBindGroupキャッシュ。複数アトラスを
 *              交互に描画してもヒットする。textureが破棄されたら自動GC。
 *              BindGroup cache keyed by atlas view. Survives multi-atlas
 *              switching; entries are GC'd when the texture view is released.
 */
let $bindGroupCache: WeakMap<GPUTextureView, GPUBindGroup> = new WeakMap();
/**
 * @description キャッシュの整合性ガード。samplerまたはbindGroupLayoutが
 *              切り替わった場合は全エントリを無効化する。
 *              Invalidates the entire cache when the sampler or bind
 *              group layout changes.
 */
let $cachedSampler: GPUSampler | null = null;
let $cachedLayout: GPUBindGroupLayout | null = null;

/**
 * @description ブレンドモードに応じたインスタンスパイプライン名を返す
 */
const $getPipelineName = (mode: IBlendMode): string => {
    switch (mode) {
        case "add":
            return "instanced_add";
        case "screen":
            return "instanced_screen";
        case "alpha":
            return "instanced_alpha";
        case "erase":
            return "instanced_erase";
        case "copy":
            return "instanced_copy";
        default:
            return "instanced";
    }
};

/**
 * @description インスタンス描画を実行する
 *              Executes instanced array drawing
 * @param {GPUDevice} device GPUデバイス / GPU device
 * @param {GPUCommandEncoder} command_encoder コマンドエンコーダ / Command encoder
 * @param {GPURenderPassEncoder | null} render_pass_encoder レンダーパスエンコーダ / Render pass encoder
 * @param {IAttachmentObject} main_attachment メインアタッチメント / Main attachment
 * @param {BufferManager} buffer_manager バッファマネージャ / Buffer manager
 * @param {FrameBufferManager} frame_buffer_manager フレームバッファマネージャ / Frame buffer manager
 * @param {TextureManager} texture_manager テクスチャマネージャ / Texture manager
 * @param {PipelineManager} pipeline_manager パイプラインマネージャ / Pipeline manager
 * @return {GPURenderPassEncoder | null} レンダーパスエンコーダまたはnull / Render pass encoder or null
 */
export const execute = (
    device: GPUDevice,
    command_encoder: GPUCommandEncoder,
    render_pass_encoder: GPURenderPassEncoder | null,
    main_attachment: IAttachmentObject,
    buffer_manager: BufferManager,
    frame_buffer_manager: FrameBufferManager,
    texture_manager: TextureManager,
    pipeline_manager: PipelineManager
): GPURenderPassEncoder | null => {
    const shaderManager = getInstancedShaderManager();

    if (shaderManager.count === 0) {
        return render_pass_encoder;
    }

    // 既存のレンダーパスを終了
    if (render_pass_encoder) {
        render_pass_encoder.end();
        render_pass_encoder = null;
    }

    const isMasked = $isMaskTestEnabled();
    const maskReference = $getMaskStencilReference();

    // 現在のブレンドモードを取得
    const blendMode: IBlendMode = $currentBlendMode;

    const pipelineName = $getPipelineName(blendMode);
    const normalPipeline = pipeline_manager.getPipeline(pipelineName);
    const maskedPipeline = pipeline_manager.getPipeline("instanced_masked");

    // 実際にマスクを使用するか判定
    // maskedパイプラインが存在し、マスクが有効で、ステンシルがある場合のみ
    const useStencil = isMasked && maskedPipeline
        && (main_attachment.msaaStencil?.view || main_attachment.stencil?.view);

    // 加算などのブレンドは、マスクの中でも同じブレンドのまま判定だけを付ける
    // Blends such as add keep their own blend state inside a mask; only the test is added
    const pipeline = useStencil
        ? pipelineName === "instanced"
            ? maskedPipeline
            : pipeline_manager.getMaskedPipeline(pipelineName) || maskedPipeline
        : normalPipeline;

    if (!pipeline) {
        console.error("[WebGPU] Instanced pipeline not found");
        return null;
    }

    // レンダーパスを作成（パイプラインに合わせてステンシルの有無を決定）
    let passEncoder: GPURenderPassEncoder;

    if (useStencil) {
        // ステンシル付きレンダーパス（マスク用）- MSAA対応
        const useMsaa = main_attachment.msaa && main_attachment.msaaTexture?.view;
        const colorView = useMsaa ? main_attachment.msaaTexture!.view : main_attachment.texture!.view;
        const stencilView = useMsaa && main_attachment.msaaStencil?.view
            ? main_attachment.msaaStencil.view : main_attachment.stencil!.view;
        const resolveTarget = null;
        if (useMsaa) {
            // リゾルブ遅延: 書き込みパスでは解決しない
            main_attachment.msaaDirty = true;
        }

        const renderPassDescriptor = frame_buffer_manager.createStencilRenderPassDescriptor(
            colorView,
            stencilView,
            "load", // カラーは既存の内容を保持
            "load",  // ステンシルも既存の内容を保持（マスク情報）
            resolveTarget
        );
        passEncoder = command_encoder.beginRenderPass(renderPassDescriptor);
    } else {
        // 通常のレンダーパス（MSAA対応）
        const useMsaa = main_attachment.msaa && main_attachment.msaaTexture?.view;
        const colorView = useMsaa ? main_attachment.msaaTexture!.view : main_attachment.texture!.view;
        const resolveTarget = null;
        if (useMsaa) {
            // リゾルブ遅延: 書き込みパスでは解決しない
            main_attachment.msaaDirty = true;
        }
        const renderPassDescriptor = frame_buffer_manager.createRenderPassDescriptor(
            colorView,
            0, 0, 0, 0,
            "load", // 既存の内容を保持
            resolveTarget
        );
        passEncoder = command_encoder.beginRenderPass(renderPassDescriptor);
    }

    passEncoder.setPipeline(pipeline);

    // マスク有効時はステンシル参照値を設定
    if (useStencil) {
        passEncoder.setStencilReference(maskReference);
    }

    // インスタンスバッファを作成
    // renderQueue.offsetは配列のインデックスなので、そのまま使用
    const instanceData = new Float32Array(
        renderQueue.buffer.buffer,
        renderQueue.buffer.byteOffset,
        renderQueue.offset  // 要素数
    );

    const instanceBuffer = buffer_manager.acquireVertexBuffer(instanceData.byteLength, instanceData);

    // 頂点バッファ（矩形）を取得（キャッシュ済み）
    const vertexBuffer = buffer_manager.getUnitRectBuffer();

    // アトラステクスチャをバインド（複数アトラス対応）
    // 確保・転送先ではなく、描画キューに積まれたページを参照する。
    const atlasAttachment = $getAtlasAttachmentObjectByIndex($getCurrentAtlasIndex())
        || frame_buffer_manager.getAttachment("atlas");
    if (!atlasAttachment) {
        console.error("[WebGPU] Atlas attachment not found");
        passEncoder.end();
        return null;
    }

    // アトラス用サンプラーを取得（キャッシュ済み）
    // MIN_FILTER: linear（縮小時・回転時にスムーズ）
    // MAG_FILTER: nearest（拡大時にシャープ）
    const sampler = texture_manager.createSampler("atlas_instanced_sampler", false);

    // バインドグループを作成
    const bindGroupLayout = pipeline_manager.getBindGroupLayout("instanced");
    if (!bindGroupLayout) {
        console.error("[WebGPU] Instanced bind group layout not found");
        passEncoder.end();
        return null;
    }

    // BindGroupキャッシュ: atlasView毎にBindGroupを保持。sampler/layoutが
    // 切り替わった場合はキャッシュをクリアして整合性を保つ。
    const atlasView = atlasAttachment.texture!.view;
    if ($cachedSampler !== sampler || $cachedLayout !== bindGroupLayout) {
        $bindGroupCache = new WeakMap();
        $cachedSampler = sampler;
        $cachedLayout = bindGroupLayout;
    }
    let bindGroup = $bindGroupCache.get(atlasView);
    if (!bindGroup) {
        bindGroup = device.createBindGroup({
            "layout": bindGroupLayout,
            "entries": [
                {
                    "binding": 0,
                    "resource": sampler
                },
                {
                    "binding": 1,
                    "resource": atlasView
                }
            ]
        });
        $bindGroupCache.set(atlasView, bindGroup);
    }

    // 描画
    passEncoder.setVertexBuffer(0, vertexBuffer);
    passEncoder.setVertexBuffer(1, instanceBuffer);
    passEncoder.setBindGroup(0, bindGroup);
    passEncoder.draw(6, shaderManager.count, 0, 0);

    // レンダーパスを終了
    passEncoder.end();

    // インスタンスデータをクリア
    shaderManager.clear();

    return null;
};
