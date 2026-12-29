import type { Node } from "@next2d/texture-packer";
import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { IBlendMode } from "../../interface/IBlendMode";
import type { ILocalFilterConfig } from "../../interface/ILocalFilterConfig";
import type { BufferManager } from "../../BufferManager";
import type { FrameBufferManager } from "../../FrameBufferManager";
import {
    $getAtlasAttachmentObject,
    $getAtlasAttachmentObjectByIndex
} from "../../AtlasManager";
import { $cacheStore } from "@next2d/cache";
import type { IFilterResultState } from "../../interface/IFilterResultState";
import { $offset } from "../../Filter/FilterOffset";
import { WebGPUUtil } from "../../WebGPUUtil";
import { execute as filterApplyBlurFilterUseCase } from "../../Filter/BlurFilter/FilterApplyBlurFilterUseCase";
import { execute as filterApplyColorMatrixFilterUseCase } from "../../Filter/ColorMatrixFilter/FilterApplyColorMatrixFilterUseCase";
import { execute as filterApplyGlowFilterUseCase } from "../../Filter/GlowFilter/FilterApplyGlowFilterUseCase";
import { execute as filterApplyDropShadowFilterUseCase } from "../../Filter/DropShadowFilter/FilterApplyDropShadowFilterUseCase";
import { execute as filterApplyBevelFilterUseCase } from "../../Filter/BevelFilter/FilterApplyBevelFilterUseCase";
import { execute as filterApplyConvolutionFilterUseCase } from "../../Filter/ConvolutionFilter/FilterApplyConvolutionFilterUseCase";
import { execute as filterApplyGradientBevelFilterUseCase } from "../../Filter/GradientBevelFilter/FilterApplyGradientBevelFilterUseCase";
import { execute as filterApplyGradientGlowFilterUseCase } from "../../Filter/GradientGlowFilter/FilterApplyGradientGlowFilterUseCase";
import { execute as filterApplyDisplacementMapFilterUseCase } from "../../Filter/DisplacementMapFilter/FilterApplyDisplacementMapFilterUseCase";
import { execute as blendApplyComplexBlendUseCase } from "../../Blend/usecase/BlendApplyComplexBlendUseCase";
import { execute as frameBufferManagerResolveAttachmentService } from "../../FrameBufferManager/service/FrameBufferManagerResolveAttachmentService";
import { execute as maskBeginOutputPassService } from "../../Mask/service/MaskBeginOutputPassService";
import {
    $isMaskTestEnabled,
    $getMaskStencilReference
} from "../../Mask";

/**
 * @description ユニフォームデータの事前確保配列（4要素）
 *              Pre-allocated uniform data array (4 elements)
 */
const $uniform4 = new Float32Array(4);
/**
 * @description ユニフォームデータの事前確保配列A（6要素）
 *              Pre-allocated uniform data array A (6 elements)
 */
const $uniform6a = new Float32Array(6);
/**
 * @description ユニフォームデータの事前確保配列B（6要素）
 *              Pre-allocated uniform data array B (6 elements)
 */
const $uniform6b = new Float32Array(6);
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
/**
 * @description ユニフォームデータの事前確保配列（20要素）
 *              Pre-allocated uniform data array (20 elements)
 */
const $uniform20 = new Float32Array(20);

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
 * @description シンプルなブレンドモードのセット
 *              Set of simple blend modes
 */
const $SIMPLE_BLEND_MODES: ReadonlySet<IBlendMode> = new Set([
    "normal", "layer", "add", "screen", "alpha", "erase", "copy"
] as IBlendMode[]);

/**
 * @description Y軸反転用ユニフォームデータ
 *              Uniform data for Y-axis flip
 */
const $Y_FLIP_UNIFORM = new Float32Array([1, -1, 0, 1]);

/**
 * @description カラートランスフォームが恒等変換かどうかを判定する
 *              Checks whether the color transform is an identity transform
 * @param {Float32Array} ct カラートランスフォーム配列 / Color transform array
 * @return {boolean} 恒等変換の場合true / True if identity transform
 */
export const $isIdentityColorTransform = (ct: Float32Array): boolean => {
    return ct[0] === 1 && ct[1] === 1 && ct[2] === 1 && ct[3] === 1
        && ct[4] === 0 && ct[5] === 0 && ct[6] === 0 && ct[7] === 0;
};

/**
 * @description フィルター結果にカラートランスフォームを適用する
 *              Applies color transform to the filter result
 * @param {ILocalFilterConfig} config フィルター設定 / Filter configuration
 * @param {IAttachmentObject} attachment ソースアタッチメント / Source attachment
 * @param {Float32Array} color_transform カラートランスフォーム配列 / Color transform array
 * @return {IAttachmentObject} カラートランスフォーム適用後のアタッチメント / Attachment with color transform applied
 */
const $applyColorTransform = (
    config: ILocalFilterConfig,
    attachment: IAttachmentObject,
    color_transform: Float32Array
): IAttachmentObject => {
    const ctAttachment = config.frameBufferManager.createTemporaryAttachment(
        attachment.width, attachment.height
    );

    const pipeline = config.pipelineManager.getPipeline("color_transform");
    const bindGroupLayout = config.pipelineManager.getBindGroupLayout("texture_copy");

    if (!pipeline || !bindGroupLayout || !attachment.texture || !ctAttachment.texture) {
        return attachment;
    }

    // uniform: mul(vec4) + add(vec4) = 32 bytes
    // add値は renderer で 0〜1 に直されている
    $uniform8[0] = color_transform[0];
    $uniform8[1] = color_transform[1];
    $uniform8[2] = color_transform[2];
    $uniform8[3] = color_transform[3];
    $uniform8[4] = color_transform[4];
    $uniform8[5] = color_transform[5];
    $uniform8[6] = color_transform[6];
    $uniform8[7] = 0;
    const uniformBinding = config.bufferManager.allocateUniformBinding($uniform8);

    const sampler = config.textureManager.createSampler("color_transform_sampler", false);

    $entries3[0].resource = uniformBinding;
    $entries3[1].resource = sampler;
    $entries3[2].resource = attachment.texture.view;
    const bindGroup = config.device.createBindGroup({
        "layout": bindGroupLayout,
        "entries": $entries3
    });

    const renderPassDescriptor = config.frameBufferManager.createRenderPassDescriptor(
        ctAttachment.texture.view, 0, 0, 0, 0, "clear"
    );

    const passEncoder = config.commandEncoder.beginRenderPass(renderPassDescriptor);
    passEncoder.setPipeline(pipeline);
    passEncoder.setBindGroup(0, bindGroup);
    passEncoder.draw(6, 1, 0, 0);
    passEncoder.end();

    return ctAttachment;
};

/**
 * @description アトラスノードからテクスチャを取得する
 *              Extracts texture from an atlas node
 * @param {Node} node テクスチャパッカーノード / Texture packer node
 * @param {GPUCommandEncoder} command_encoder コマンドエンコーダ / Command encoder
 * @param {FrameBufferManager} frame_buffer_manager フレームバッファマネージャ / Frame buffer manager
 * @return {IAttachmentObject} 取得したアタッチメント / Extracted attachment
 */
const $getTextureFromNode = (
    node: Node,
    command_encoder: GPUCommandEncoder,
    frame_buffer_manager: FrameBufferManager
): IAttachmentObject => {
    // 一時アタッチメントを作成（ノードのサイズを使用）
    const attachment = frame_buffer_manager.createTemporaryAttachment(node.w, node.h);

    // アトラステクスチャから該当部分をコピー（複数アトラス対応）
    // ノードがあるページから読む。選択中のページとは限らない
    // Read from the page the node lives on, which may not be the active page.
    const atlasAttachment = $getAtlasAttachmentObjectByIndex(node.index)
        || $getAtlasAttachmentObject()
        || frame_buffer_manager.getAttachment("atlas");
    if (atlasAttachment && atlasAttachment.texture && attachment.texture) {
        // command_encoderを使ってコピー
        command_encoder.copyTextureToTexture(
            {
                "texture": atlasAttachment.texture.resource,
                "origin": { "x": node.x, "y": node.y, "z": 0 }
            },
            {
                "texture": attachment.texture.resource,
                "origin": { "x": 0, "y": 0, "z": 0 }
            },
            {
                "width": node.w,
                "height": node.h
            }
        );
    } else {
        console.error("[WebGPU Filter] $getTextureFromNode: FAILED - missing atlas or textures");
    }

    return attachment;
};

/**
 * @description ブレンドモードがシンプルかどうかを判定する
 *              Checks whether the blend mode is a simple blend mode
 * @param {IBlendMode} blend_mode ブレンドモード / Blend mode
 * @return {boolean} シンプルブレンドモードの場合true / True if simple blend mode
 */
export const $isSimpleBlendMode = (blend_mode: IBlendMode): boolean => {
    return $SIMPLE_BLEND_MODES.has(blend_mode);
};

/**
 * @description メインアタッチメントの矩形領域をコピーする
 *              Copies a rectangular region from the main attachment
 * @param {ILocalFilterConfig} config フィルター設定 / Filter configuration
 * @param {IAttachmentObject} main_attachment メインアタッチメント / Main attachment
 * @param {number} x X座標 / X coordinate
 * @param {number} y Y座標 / Y coordinate
 * @param {number} width 幅 / Width
 * @param {number} height 高さ / Height
 * @return {IAttachmentObject} コピーされたアタッチメント / Copied attachment
 */
const $copyMainAttachmentRegion = (
    config: ILocalFilterConfig,
    main_attachment: IAttachmentObject,
    x: number,
    y: number,
    width: number,
    height: number
): IAttachmentObject => {
    // 一時アタッチメントを作成
    const dstAttachment = config.frameBufferManager.createTemporaryAttachment(width, height);

    // レンダーパスでコピー（フォーマット変換: bgra8unorm -> rgba8unorm）
    // フィルター結果と同じ上下の向きで読む。complex_blend_copy は上下が逆になり、背景が裏返る
    // Read in the same vertical direction as the filter result; complex_blend_copy flips the backdrop
    const pipeline = config.pipelineManager.getPipeline("texture_copy_rgba8");
    const bindGroupLayout = config.pipelineManager.getBindGroupLayout("texture_copy");

    if (!pipeline || !bindGroupLayout || !main_attachment.texture || !dstAttachment.texture) {
        return dstAttachment;
    }

    // ユニフォームバッファ: scale (vec2) + offset (vec2)
    const scaleX = width / main_attachment.width;
    const scaleY = height / main_attachment.height;
    const offsetX = x / main_attachment.width;
    const offsetY = y / main_attachment.height;

    $uniform4[0] = scaleX;
    $uniform4[1] = scaleY;
    $uniform4[2] = offsetX;
    $uniform4[3] = offsetY;
    const uniformBinding = config.bufferManager.allocateUniformBinding($uniform4);

    const sampler = config.textureManager.createSampler("filter_copy_sampler", false);

    $entries3[0].resource = uniformBinding;
    $entries3[1].resource = sampler;
    $entries3[2].resource = main_attachment.texture.view;
    const bindGroup = config.device.createBindGroup({
        "layout": bindGroupLayout,
        "entries": $entries3
    });

    const renderPassDescriptor = config.frameBufferManager.createRenderPassDescriptor(
        dstAttachment.texture.view,
        0, 0, 0, 0,
        "clear"
    );

    const passEncoder = config.commandEncoder.beginRenderPass(renderPassDescriptor);
    passEncoder.setPipeline(pipeline);
    passEncoder.setBindGroup(0, bindGroup);
    passEncoder.draw(6, 1, 0, 0);
    passEncoder.end();

    return dstAttachment;
};

/**
 * @description ブレンド結果をメインアタッチメントに描画する
 *              Draws blend result to the main attachment
 * @param {ILocalFilterConfig} config フィルター設定 / Filter configuration
 * @param {IAttachmentObject} src_attachment ソースアタッチメント / Source attachment
 * @param {IAttachmentObject} main_attachment メインアタッチメント / Main attachment
 * @param {number} x X座標 / X coordinate
 * @param {number} y Y座標 / Y coordinate
 * @return {void}
 */
const $drawBlendResultToMain = (
    config: ILocalFilterConfig,
    src_attachment: IAttachmentObject,
    main_attachment: IAttachmentObject,
    x: number,
    y: number
): void => {
    const bindGroupLayout = config.pipelineManager.getBindGroupLayout("positioned_texture");

    if (!bindGroupLayout || !src_attachment.texture || !main_attachment.texture) {
        return;
    }

    // ユニフォームデータ: offset, size, viewport, padding
    $uniform8[0] = x;
    $uniform8[1] = y;
    $uniform8[2] = src_attachment.width;
    $uniform8[3] = src_attachment.height;
    $uniform8[4] = main_attachment.width;
    $uniform8[5] = main_attachment.height;
    $uniform8[6] = 0;
    $uniform8[7] = 0;
    const uniformBinding = config.bufferManager.allocateUniformBinding($uniform8);

    const sampler = config.textureManager.createSampler("filter_blend_output_sampler", false);

    $entries3[0].resource = uniformBinding;
    $entries3[1].resource = sampler;
    $entries3[2].resource = src_attachment.texture.view;
    const bindGroup = config.device.createBindGroup({
        "layout": bindGroupLayout,
        "entries": $entries3
    });

    // フィルター＋複雑なブレンド用のパイプライン（Y軸反転あり）で、既存の内容の上に描画
    const passEncoder = maskBeginOutputPassService(
        config.commandEncoder, config.frameBufferManager, config.pipelineManager,
        main_attachment, "filter_complex_blend_output"
    );
    if (!passEncoder) {
        return;
    }
    passEncoder.setBindGroup(0, bindGroup);
    passEncoder.draw(6, 1, 0, 0);
    passEncoder.end();
};

/**
 * @description フィルター適用結果をメインキャンバスに描画する
 *              Draws filter result to the main canvas
 * @param {ILocalFilterConfig} config フィルター設定 / Filter configuration
 * @param {IAttachmentObject} filter_attachment フィルターアタッチメント / Filter attachment
 * @param {IBlendMode} blend_mode ブレンドモード / Blend mode
 * @param {number} x X座標 / X coordinate
 * @param {number} y Y座標 / Y coordinate
 * @param {GPUTextureView} _main_texture_view メインテクスチャビュー（未使用） / Main texture view (unused)
 * @param {BufferManager} _buffer_manager バッファマネージャ（未使用） / Buffer manager (unused)
 * @param {GPURenderPassEncoder | null} open_pass 描き込み先の開いているパス。無ければここで開いて閉じる / Open pass to draw into; without it, a pass is opened and ended here
 * @return {void}
 */
const $drawFilterToMain = (
    config: ILocalFilterConfig,
    filter_attachment: IAttachmentObject,
    blend_mode: IBlendMode,
    x: number,
    y: number,
    _main_texture_view: GPUTextureView,
    _buffer_manager: BufferManager,
    open_pass: GPURenderPassEncoder | null = null
): void => {
    // メインアタッチメントに描画
    // コンテナレイヤー内ではconfig.mainAttachmentがコンテナのテンポラリアタッチメントを指す
    const mainAttachment = config.mainAttachment || config.frameBufferManager.getAttachment("main");
    if (!mainAttachment || !mainAttachment.texture || !filter_attachment.texture) {
        return;
    }

    // 描画位置とサイズを計算
    // WebGLと同じサブピクセル精度を維持するため、Math.floorを使用しない
    // Math.floorを使うと -0.012 → -1 になり、1ピクセル余分にクリップされてしまう
    let drawX = x;
    let drawY = y;
    let drawWidth = filter_attachment.width;
    let drawHeight = filter_attachment.height;

    // 負の描画位置を処理（画面外の部分をクリップ）
    let uvOffsetX = 0;
    let uvOffsetY = 0;
    if (drawX < 0) {
        uvOffsetX = -drawX / filter_attachment.width;
        drawWidth += drawX;
        drawX = 0;
    }
    if (drawY < 0) {
        uvOffsetY = -drawY / filter_attachment.height;
        drawHeight += drawY;
        drawY = 0;
    }

    // 描画サイズが0以下なら描画しない
    if (drawWidth <= 0 || drawHeight <= 0) {
        return;
    }

    // メインアタッチメントの範囲内にクランプ
    const mainWidth = mainAttachment.width;
    const mainHeight = mainAttachment.height;
    if (drawX + drawWidth > mainWidth) {
        drawWidth = mainWidth - drawX;
    }
    if (drawY + drawHeight > mainHeight) {
        drawHeight = mainHeight - drawY;
    }

    // シンプルなブレンドモードの場合
    if ($isSimpleBlendMode(blend_mode)) {
        // MSAA有効時はMSAA版パイプラインを使用してmsaaTextureに描画
        const useMsaa = mainAttachment.msaa && mainAttachment.msaaTexture?.view;

        // マスクが有効かチェック
        const isMasked = $isMaskTestEnabled();
        const useStencil = isMasked
            && (mainAttachment.msaaStencil?.view || mainAttachment.stencil?.view);

        // ブレンドモードに応じたパイプラインを選択
        let pipelineName: string;
        switch (blend_mode) {
            case "add":
                pipelineName = useMsaa ? "filter_output_add_msaa" : "filter_output_add";
                break;
            case "screen":
                pipelineName = useMsaa ? "filter_output_screen_msaa" : "filter_output_screen";
                break;
            case "alpha":
                pipelineName = useMsaa ? "filter_output_alpha_msaa" : "filter_output_alpha";
                break;
            case "erase":
                pipelineName = useMsaa ? "filter_output_erase_msaa" : "filter_output_erase";
                break;
            case "copy":
                pipelineName = useMsaa ? "texture_copy_bgra_msaa" : "texture_copy_bgra";
                break;
            default:
                // normal, layer
                pipelineName = useMsaa ? "filter_output_msaa" : "filter_output";
                break;
        }

        // マスク有効時は、同じブレンドにステンシル判定を付けたパイプラインを使用
        let pipeline = useStencil
            ? config.pipelineManager.getMaskedPipeline(pipelineName)
            : config.pipelineManager.getPipeline(pipelineName);
        let bindGroupLayout = config.pipelineManager.getBindGroupLayout("texture_copy");

        if (!pipeline || !bindGroupLayout) {
            // フォールバック
            pipelineName = useMsaa ? "filter_output_msaa" : "filter_output";
            pipeline = useStencil
                ? config.pipelineManager.getMaskedPipeline(pipelineName)
                : config.pipelineManager.getPipeline(pipelineName);
            bindGroupLayout = config.pipelineManager.getBindGroupLayout("texture_copy");
            if (!pipeline || !bindGroupLayout) {
                return;
            }
        }

        const sampler = config.textureManager.createSampler("filter_output_sampler", true);

        // UV座標の設定
        // viewportをdrawWidth/drawHeightに合わせるため、uvScaleでテクスチャの表示範囲を制御
        // uv = texCoord * scale + offset で texCoord[0,1] → uv[uvOffset, uvOffset+uvScale]
        const uvScaleX = drawWidth / filter_attachment.width;
        const uvScaleY = drawHeight / filter_attachment.height;
        $uniform4[0] = uvScaleX;
        $uniform4[1] = uvScaleY;
        $uniform4[2] = uvOffsetX;
        $uniform4[3] = uvOffsetY;
        const uniformBinding = config.bufferManager.allocateUniformBinding($uniform4);

        $entries3[0].resource = uniformBinding;
        $entries3[1].resource = sampler;
        $entries3[2].resource = filter_attachment.texture.view;
        const bindGroup = config.device.createBindGroup({
            "layout": bindGroupLayout,
            "entries": $entries3
        });

        // MSAA への描画は、ここでは解決 (リゾルブ) しない。解決は範囲を絞れず毎回全面になるので、
        // 印だけを付け、解決済みの絵を読む直前に 1 回で済ませる (ほかの描画と同じ)
        // Do not resolve here: a resolve always covers the whole attachment, so only mark it dirty and
        // resolve once, right before the resolved image is read, as the other drawings do
        const colorView = useMsaa ? mainAttachment.msaaTexture!.view : mainAttachment.texture.view;

        let renderPassDescriptor: GPURenderPassDescriptor | null = null;
        if (open_pass) {
            // 開いているパスにそのまま描く
        } else if (useStencil) {
            // マスク有効時はステンシル付きレンダーパスを使用
            const stencilView = useMsaa && mainAttachment.msaaStencil?.view
                ? mainAttachment.msaaStencil.view : mainAttachment.stencil!.view;
            renderPassDescriptor = config.frameBufferManager.createStencilRenderPassDescriptor(
                colorView,
                stencilView,
                "load",
                "load",
                null
            );
        } else {
            renderPassDescriptor = config.frameBufferManager.createRenderPassDescriptor(
                colorView,
                0, 0, 0, 0,
                "load",
                null
            );
        }

        // Viewportはfloat値でサブピクセル精度を維持（WebGLのsetTransform相当）
        // ScissorはGPUIntegerCoordinate必須のため整数化し、viewport領域を包含する
        const vpX = Math.max(0, drawX);
        const vpY = Math.max(0, drawY);
        const vpW = Math.max(1, drawWidth);
        const vpH = Math.max(1, drawHeight);
        const scissorX = Math.max(0, Math.floor(vpX));
        const scissorY = Math.max(0, Math.floor(vpY));
        const scissorW = Math.max(1, Math.min(Math.ceil(vpX + vpW) - scissorX, mainWidth - scissorX));
        const scissorH = Math.max(1, Math.min(Math.ceil(vpY + vpH) - scissorY, mainHeight - scissorY));

        // 描画が有効な範囲内でのみ実行
        if (scissorW <= 0 || scissorH <= 0 || scissorX >= mainWidth || scissorY >= mainHeight) {
            return;
        }

        if (useMsaa) {
            mainAttachment.msaaDirty = true;
        }

        const passEncoder = open_pass || config.commandEncoder.beginRenderPass(renderPassDescriptor!);
        passEncoder.setPipeline(pipeline);
        passEncoder.setBindGroup(0, bindGroup);
        // マスク有効時はステンシル参照値を設定
        if (useStencil) {
            passEncoder.setStencilReference($getMaskStencilReference());
        }
        passEncoder.setViewport(vpX, vpY, vpW, vpH, 0, 1);
        passEncoder.setScissorRect(scissorX, scissorY, scissorW, scissorH);
        passEncoder.draw(6, 1, 0, 0);
        if (!open_pass) {
            passEncoder.end();
        }
    } else {
        // 複雑なブレンドモード（multiply, overlay, darken, lighten, hardlight等）
        // 1. メインアタッチメントから描画先の矩形をコピー
        //    リゾルブ済みテクスチャを読むため、未リゾルブ分を先に解決する
        frameBufferManagerResolveAttachmentService(
            config.commandEncoder, config.frameBufferManager, mainAttachment
        );
        //    背景はフィルター結果と同じ大きさで読む。はみ出した分を切り詰めると、結果とずれて伸び縮みする
        //    Read the backdrop at the size of the filter result; cropping it would stretch it against the result
        const blendX = Math.round(x);
        const blendY = Math.round(y);
        const dstAttachment = $copyMainAttachmentRegion(
            config, mainAttachment,
            blendX, blendY, filter_attachment.width, filter_attachment.height
        );

        // 2. 色変換は filter_attachment に適用済みなので、ここでは何もかけない
        //    The color transform is already applied to filter_attachment
        $uniform8.fill(1, 0, 4);
        $uniform8.fill(0, 4, 8);

        // 3. 複雑なブレンドを適用
        const blendedAttachment = blendApplyComplexBlendUseCase(
            filter_attachment,
            dstAttachment,
            blend_mode,
            $uniform8,
            {
                "device": config.device,
                "commandEncoder": config.commandEncoder,
                "bufferManager": config.bufferManager,
                "frameBufferManager": config.frameBufferManager,
                "pipelineManager": config.pipelineManager,
                "textureManager": config.textureManager,
                "frameTextures": config.frameTextures
            }
        );

        // 4. 結果をメインアタッチメントに描画
        $drawBlendResultToMain(
            config,
            blendedAttachment,
            mainAttachment,
            blendX,
            blendY
        );

        // 5. 一時テクスチャを解放
        config.frameBufferManager.releaseTemporaryAttachment(dstAttachment);
        config.frameBufferManager.releaseTemporaryAttachment(blendedAttachment);
    }
};

/**
 * @description フィルターの元の絵と条件が、前に描いたときと同じかどうかを返す。
 *              位置・色・ブレンドは結果に含まれないので比べない
 *              Returns whether the filter source and settings are the same as in the previous draw.
 *              The position, colors and blend mode are not part of the result
 * @param {Node} node テクスチャパッカーノード / Texture packer node
 * @param {string} unique_key フィルター結果を覚えるキー / Key that holds the filter result
 * @param {boolean} updated フィルターが変わったかどうか / Whether the filters changed
 * @param {number} width 幅 / Width
 * @param {number} height 高さ / Height
 * @param {boolean} is_scaled 表示の倍率へ伸縮するかどうか / Whether to scale the source to the displayed scale
 * @param {Float32Array} matrix 変換行列 / Transformation matrix
 * @return {boolean}
 */
export const isSameFilterSource = (
    node: Node,
    unique_key: string,
    updated: boolean,
    width: number,
    height: number,
    is_scaled: boolean,
    matrix: Float32Array
): boolean => {
    if (updated) {
        return false;
    }
    const state = $cacheStore.get(unique_key, "fState") as IFilterResultState | null;
    return Boolean(state)
        && state!.drawId === node.drawId
        && state!.width === width && state!.height === height
        && state!.isScaled === is_scaled
        && state!.a === matrix[0] && state!.b === matrix[1]
        && state!.c === matrix[2] && state!.d === matrix[3];
};

/**
 * @description 縮めてかけたフィルターの結果のうち、描画先に見える範囲だけを、表示の大きさに引き伸ばして返します。
 *              表示の大きさのテクスチャは上限を超えるので、全体は作りません。見える範囲が無ければ null です。
 *              Stretches the part of a reduced filter result that is visible in the destination to the displayed size.
 *              The whole is never made, as a texture of that size exceeds the limit. Returns null when nothing is visible.
 *
 * @param {ILocalFilterConfig} config フィルター設定 / Filter configuration
 * @param {IAttachmentObject} attachment フィルターの結果 / Filter result
 * @param {number} scale 引き伸ばす倍率 / Stretch scale
 * @param {number} x 描画先での左端 / Left edge in the destination
 * @param {number} y 描画先での上端 / Top edge in the destination
 * @return {object | null}
 */
const $stretchToView = (
    config: ILocalFilterConfig,
    attachment: IAttachmentObject,
    scale: number,
    x: number,
    y: number
): { "attachment": IAttachmentObject, "x": number, "y": number } | null => {
    const mainAttachment = config.mainAttachment || config.frameBufferManager.getAttachment("main");
    const pipeline = config.pipelineManager.getPipeline("texture_scale");
    const bindGroupLayout = config.pipelineManager.getBindGroupLayout("texture_scale");
    if (!mainAttachment || !pipeline || !bindGroupLayout || !attachment.texture) {
        return null;
    }

    const xMin = Math.max(0, Math.floor(x));
    const yMin = Math.max(0, Math.floor(y));
    const width  = Math.min(mainAttachment.width,  Math.ceil(x + attachment.width  * scale)) - xMin;
    const height = Math.min(mainAttachment.height, Math.ceil(y + attachment.height * scale)) - yMin;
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

/**
 * @description フィルター結果に色変換をかけて、描画先に合成する。渡された結果は解放しない
 *              Applies the color transform to a filter result and composites it. The result is not released
 * @param {IAttachmentObject} filter_attachment フィルター結果 / Filter result
 * @param {string} unique_key フィルター結果を覚えるキー / Key that holds the filter result
 * @param {Float32Array} matrix 変換行列 / Transformation matrix
 * @param {Float32Array} color_transform カラートランスフォーム配列 / Color transform array
 * @param {IBlendMode} blend_mode ブレンドモード / Blend mode
 * @param {Float32Array} bounds バウンディングボックス / Bounding box
 * @param {ILocalFilterConfig} config フィルター設定 / Filter configuration
 * @param {GPUTextureView} main_texture_view メインテクスチャビュー / Main texture view
 * @param {BufferManager} buffer_manager バッファマネージャ / Buffer manager
 * @param {GPURenderPassEncoder | null} open_pass 描き込み先の開いているパス / Open pass to draw into
 * @return {void}
 */
export const drawFilterResult = (
    filter_attachment: IAttachmentObject,
    unique_key: string,
    matrix: Float32Array,
    color_transform: Float32Array,
    blend_mode: IBlendMode,
    bounds: Float32Array,
    config: ILocalFilterConfig,
    main_texture_view: GPUTextureView,
    buffer_manager: BufferManager,
    open_pass: GPURenderPassEncoder | null = null,
    scale: number = 1
): void => {
    const devicePixelRatio = WebGPUUtil.getDevicePixelRatio();
    const scaleX = Math.sqrt(matrix[0] * matrix[0] + matrix[1] * matrix[1]);
    const scaleY = Math.sqrt(matrix[2] * matrix[2] + matrix[3] * matrix[3]);
    const state = $cacheStore.get(unique_key, "fState") as IFilterResultState;

    // WebGL版と同じ: スケール変換のオフセットを考慮（$offsetはフィルターチェーン内部用で最終位置には不要）
    const x = (-state.offsetX + bounds[0] * (scaleX / devicePixelRatio)) * scale + matrix[4];
    const y = (-state.offsetY + bounds[1] * (scaleY / devicePixelRatio)) * scale + matrix[5];

    // 縮めてかけた結果は、見える範囲だけを元の大きさに引き伸ばしてから重ねる
    // A result made at a reduced size is stretched back, only where visible, before compositing
    const view = scale === 1
        ? { "attachment": filter_attachment, x, y }
        : $stretchToView(config, filter_attachment, scale, x, y);
    if (!view) {
        return;
    }

    // 覚えるのは色変換の前の結果。透明度だけが変わるときも使い回せる
    // The kept result is the one before the color transform, so it survives alpha changes
    const ctAttachment = $isIdentityColorTransform(color_transform)
        ? null
        : $applyColorTransform(config, view.attachment, color_transform);

    $drawFilterToMain(
        config,
        ctAttachment || view.attachment,
        blend_mode,
        view.x, view.y,
        main_texture_view,
        buffer_manager,
        open_pass
    );

    if (ctAttachment) {
        config.frameBufferManager.releaseTemporaryAttachment(ctAttachment);
    }
    if (view.attachment !== filter_attachment) {
        config.frameBufferManager.releaseTemporaryAttachment(view.attachment);
    }
};

/**
 * @description フィルターを適用してメインキャンバスに描画する
 *              Applies filters and draws the result to the main canvas
 * @param {Node} node テクスチャパッカーノード / Texture packer node
 * @param {string} unique_key フィルター結果を覚えるキー / Key that holds the filter result
 * @param {boolean} updated フィルターが変わったかどうか / Whether the filters changed
 * @param {number} width 幅 / Width
 * @param {number} height 高さ / Height
 * @param {boolean} is_scaled 描いたときの倍率から表示の倍率へ伸縮するかどうか / Whether to scale the source from its raster scale to the displayed one
 * @param {Float32Array} matrix 変換行列 / Transformation matrix
 * @param {Float32Array} color_transform カラートランスフォーム配列 / Color transform array
 * @param {IBlendMode} blend_mode ブレンドモード / Blend mode
 * @param {Float32Array} bounds バウンディングボックス / Bounding box
 * @param {Float32Array} params フィルターパラメータ配列 / Filter parameters array
 * @param {ILocalFilterConfig} config フィルター設定 / Filter configuration
 * @param {GPUTextureView} main_texture_view メインテクスチャビュー / Main texture view
 * @param {BufferManager} buffer_manager バッファマネージャ / Buffer manager
 * @return {void}
 */
export const execute = (
    node: Node,
    unique_key: string,
    updated: boolean,
    width: number,
    height: number,
    is_scaled: boolean,
    matrix: Float32Array,
    color_transform: Float32Array,
    blend_mode: IBlendMode,
    bounds: Float32Array,
    params: Float32Array,
    config: ILocalFilterConfig,
    main_texture_view: GPUTextureView,
    buffer_manager: BufferManager,
    scale: number = 1
): void => {
    // 前と同じ条件なら覚えておき、次もまた同じなら結果を使い回す
    const isSame = isSameFilterSource(node, unique_key, updated, width, height, is_scaled, matrix);
    const cachedAttachment = $cacheStore.get(unique_key, "fTexture") as IAttachmentObject | null;
    if (cachedAttachment) {
        if (isSame) {
            drawFilterResult(
                cachedAttachment, unique_key, matrix, color_transform, blend_mode, bounds,
                config, main_texture_view, buffer_manager, null, scale
            );
            return;
        }
        $cacheStore.set(unique_key, "fTexture", null);
        config.frameBufferManager.releaseTemporaryAttachment(cachedAttachment);
    }

    // オフセットを初期化
    $offset.x = 0;
    $offset.y = 0;

    // ノードからテクスチャを取得
    let filterAttachment = $getTextureFromNode(node, config.commandEncoder, config.frameBufferManager);

    // アトラスのY反転を補正
    // WebGPUではアトラスに描画する際にY軸が反転して格納される:
    // - Shape: FillVertexがndc.yを反転なしで使用するため、WebGPUのNDC→ピクセル変換でY反転
    // - Bitmap/TextField: PositionedTextureVertexのtexCoord Y反転 + position.y反転
    // どちらも同じ方向にY反転しているため、フィルタ処理前に全コンテンツを補正する
    if (filterAttachment.texture) {
        const flippedAttachment = config.frameBufferManager.createTemporaryAttachment(node.w, node.h);
        const flipPipeline = config.pipelineManager.getPipeline("texture_copy_rgba8");
        const flipBindGroupLayout = config.pipelineManager.getBindGroupLayout("texture_copy");

        if (flipPipeline && flipBindGroupLayout && flippedAttachment.texture) {
            const sampler = config.textureManager.createSampler("filter_flip_sampler", false);

            // scale=(1, -1), offset=(0, 1) で UV.y = texCoord.y * (-1) + 1 = 1 - texCoord.y
            const uniformBinding = config.bufferManager.allocateUniformBinding($Y_FLIP_UNIFORM);

            $entries3[0].resource = uniformBinding;
            $entries3[1].resource = sampler;
            $entries3[2].resource = filterAttachment.texture.view;
            const bindGroup = config.device.createBindGroup({
                "layout": flipBindGroupLayout,
                "entries": $entries3
            });

            const renderPassDescriptor = config.frameBufferManager.createRenderPassDescriptor(
                flippedAttachment.texture.view, 0, 0, 0, 0, "clear"
            );

            const passEncoder = config.commandEncoder.beginRenderPass(renderPassDescriptor);
            passEncoder.setPipeline(flipPipeline);
            passEncoder.setBindGroup(0, bindGroup);
            passEncoder.draw(6, 1, 0, 0);
            passEncoder.end();

            config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
            filterAttachment = flippedAttachment;
        }
    }

    const devicePixelRatio = WebGPUUtil.getDevicePixelRatio();

    // スケール・回転が適用されているかチェック（WebGL版と同じロジック）
    const scaleX = Math.sqrt(matrix[0] * matrix[0] + matrix[1] * matrix[1]);
    const scaleY = Math.sqrt(matrix[2] * matrix[2] + matrix[3] * matrix[3]);
    const radianX = Math.atan2(matrix[1], matrix[0]);
    const radianY = Math.atan2(-matrix[2], matrix[3]);

    // 元の絵を描いたときの倍率から、表示の倍率へ伸縮する (画像と動画は 1 倍で描いてある)
    const rasterScaleX = is_scaled ? scaleX / node.scaleX : 1;
    const rasterScaleY = is_scaled ? scaleY / node.scaleY : 1;
    const a0 = rasterScaleX * Math.cos(radianX);
    const b1 = rasterScaleX * Math.sin(radianX);
    const c2 = -rasterScaleY * Math.sin(radianY);
    const d3 = rasterScaleY * Math.cos(radianY);

    // 変換行列を計算（WebGL版と同じ）
    $uniform6a[0] = a0;
    $uniform6a[1] = b1;
    $uniform6a[2] = c2;
    $uniform6a[3] = d3;
    $uniform6a[4] = width / 2;
    $uniform6a[5] = height / 2;

    $uniform6b[0] = 1;
    $uniform6b[1] = 0;
    $uniform6b[2] = 0;
    $uniform6b[3] = 1;
    $uniform6b[4] = -node.w / 2;
    $uniform6b[5] = -node.h / 2;

    // 行列乗算: a * b
    const tMatrix0 = $uniform6a[0] * $uniform6b[0] + $uniform6a[2] * $uniform6b[1];
    const tMatrix1 = $uniform6a[1] * $uniform6b[0] + $uniform6a[3] * $uniform6b[1];
    const tMatrix2 = $uniform6a[0] * $uniform6b[2] + $uniform6a[2] * $uniform6b[3];
    const tMatrix3 = $uniform6a[1] * $uniform6b[2] + $uniform6a[3] * $uniform6b[3];
    const tMatrix4 = $uniform6a[0] * $uniform6b[4] + $uniform6a[2] * $uniform6b[5] + $uniform6a[4];
    const tMatrix5 = $uniform6a[1] * $uniform6b[4] + $uniform6a[3] * $uniform6b[5] + $uniform6a[5];

    let offsetX = 0;
    let offsetY = 0;

    // スケール・回転変換が必要な場合（WebGL版と同じ条件）
    if (tMatrix0 !== 1 || tMatrix1 !== 0 || tMatrix2 !== 0 || tMatrix3 !== 1) {
        // スケール変換用のアタッチメントを作成
        const scaledAttachment = config.frameBufferManager.createTemporaryAttachment(width, height);

        // スケール変換用パイプラインを使用
        // ビットマップ/TextFieldのY反転はフィルタ処理前に補正済みのため、常にtexture_scaleを使用
        const scalePipelineName = "texture_scale";
        const scalePipeline = config.pipelineManager.getPipeline(scalePipelineName);
        const scaleBindGroupLayout = config.pipelineManager.getBindGroupLayout("texture_scale");

        if (scalePipeline && scaleBindGroupLayout) {
            // ユニフォームデータ: matrix (6 floats) + srcSize (2 floats) + dstSize (2 floats) + padding (2 floats)
            $uniform12[0] = tMatrix0;
            $uniform12[1] = tMatrix1;
            $uniform12[2] = tMatrix2;
            $uniform12[3] = tMatrix3;
            $uniform12[4] = tMatrix4;
            $uniform12[5] = tMatrix5;
            $uniform12[6] = node.w;
            $uniform12[7] = node.h;
            $uniform12[8] = width;
            $uniform12[9] = height;
            $uniform12[10] = 0;
            $uniform12[11] = 0;
            const uniformBinding = config.bufferManager.allocateUniformBinding($uniform12);

            const sampler = config.textureManager.createSampler("filter_scale_sampler", true);
            $entries3[0].resource = uniformBinding;
            $entries3[1].resource = sampler;
            $entries3[2].resource = filterAttachment.texture!.view;
            const bindGroup = config.device.createBindGroup({
                "layout": scaleBindGroupLayout,
                "entries": $entries3
            });

            const renderPassDescriptor = config.frameBufferManager.createRenderPassDescriptor(
                scaledAttachment.texture!.view,
                0, 0, 0, 0,
                "clear"
            );

            const passEncoder = config.commandEncoder.beginRenderPass(renderPassDescriptor);
            passEncoder.setPipeline(scalePipeline);
            passEncoder.setBindGroup(0, bindGroup);
            passEncoder.draw(6, 1, 0, 0);
            passEncoder.end();

            offsetX = tMatrix4;
            offsetY = tMatrix5;

            // 元のアタッチメントを解放してスケール済みアタッチメントを使用
            config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
            filterAttachment = scaledAttachment;
        }
    }

    // フィルターを適用
    for (let idx = 0; params.length > idx; ) {
        const type = params[idx++];

        switch (type) {
            case 0: // BevelFilter
                {
                    const bevelDistance = params[idx++];
                    const bevelAngle = params[idx++];
                    const bevelHighlightColor = params[idx++];
                    const bevelHighlightAlpha = params[idx++];
                    const bevelShadowColor = params[idx++];
                    const bevelShadowAlpha = params[idx++];
                    const bevelBlurX = params[idx++];
                    const bevelBlurY = params[idx++];
                    const bevelStrength = params[idx++];
                    const bevelQuality = params[idx++];
                    const bevelType = params[idx++];
                    const bevelKnockout = Boolean(params[idx++]);

                    const newAttachment = filterApplyBevelFilterUseCase(
                        filterAttachment, matrix,
                        bevelDistance, bevelAngle,
                        bevelHighlightColor, bevelHighlightAlpha,
                        bevelShadowColor, bevelShadowAlpha,
                        bevelBlurX, bevelBlurY, bevelStrength, bevelQuality,
                        bevelType, bevelKnockout,
                        devicePixelRatio, config
                    );

                    if (filterAttachment !== newAttachment) {
                        config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
                    }
                    filterAttachment = newAttachment;
                }
                break;

            case 1: // BlurFilter
                {
                    const blurX = params[idx++];
                    const blurY = params[idx++];
                    const quality = params[idx++];

                    const newAttachment = filterApplyBlurFilterUseCase(
                        filterAttachment, matrix,
                        blurX, blurY, quality,
                        devicePixelRatio, config
                    );

                    if (filterAttachment !== newAttachment) {
                        config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
                    }
                    filterAttachment = newAttachment;
                }
                break;

            case 2: // ColorMatrixFilter
                {
                    $uniform20[0] = params[idx++];
                    $uniform20[1] = params[idx++];
                    $uniform20[2] = params[idx++];
                    $uniform20[3] = params[idx++];
                    $uniform20[4] = params[idx++];
                    $uniform20[5] = params[idx++];
                    $uniform20[6] = params[idx++];
                    $uniform20[7] = params[idx++];
                    $uniform20[8] = params[idx++];
                    $uniform20[9] = params[idx++];
                    $uniform20[10] = params[idx++];
                    $uniform20[11] = params[idx++];
                    $uniform20[12] = params[idx++];
                    $uniform20[13] = params[idx++];
                    $uniform20[14] = params[idx++];
                    $uniform20[15] = params[idx++];
                    $uniform20[16] = params[idx++];
                    $uniform20[17] = params[idx++];
                    $uniform20[18] = params[idx++];
                    $uniform20[19] = params[idx++];

                    const newAttachment = filterApplyColorMatrixFilterUseCase(
                        filterAttachment, $uniform20, config
                    );

                    if (filterAttachment !== newAttachment) {
                        config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
                    }
                    filterAttachment = newAttachment;
                }
                break;

            case 3: // ConvolutionFilter
                {
                    const convMatrixX = params[idx++];
                    const convMatrixY = params[idx++];
                    const convLength = convMatrixX * convMatrixY;
                    const convMatrix = new Float32Array(convLength);
                    for (let i = 0; i < convLength; i++) {
                        convMatrix[i] = params[idx++];
                    }
                    const convDivisor = params[idx++];
                    const convBias = params[idx++];
                    const convPreserveAlpha = Boolean(params[idx++]);
                    const convClamp = Boolean(params[idx++]);
                    const convColor = params[idx++];
                    const convAlpha = params[idx++];

                    const newAttachment = filterApplyConvolutionFilterUseCase(
                        filterAttachment,
                        convMatrixX, convMatrixY, convMatrix,
                        convDivisor, convBias, convPreserveAlpha, convClamp,
                        convColor, convAlpha,
                        config
                    );

                    if (filterAttachment !== newAttachment) {
                        config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
                    }
                    filterAttachment = newAttachment;
                }
                break;

            case 4: // DisplacementMapFilter
                {
                    const dmBufferLength = params[idx++];
                    const dmBuffer = new Uint8Array(dmBufferLength);
                    for (let i = 0; i < dmBufferLength; i++) {
                        dmBuffer[i] = params[idx++];
                    }

                    const dmBitmapWidth = params[idx++];
                    const dmBitmapHeight = params[idx++];
                    const dmMapPointX = params[idx++];
                    const dmMapPointY = params[idx++];
                    const dmComponentX = params[idx++];
                    const dmComponentY = params[idx++];
                    const dmScaleX = params[idx++];
                    const dmScaleY = params[idx++];
                    const dmMode = params[idx++];
                    const dmColor = params[idx++];
                    const dmAlpha = params[idx++];

                    const newAttachment = filterApplyDisplacementMapFilterUseCase(
                        filterAttachment, matrix,
                        dmBuffer, dmBitmapWidth, dmBitmapHeight,
                        dmMapPointX, dmMapPointY,
                        dmComponentX, dmComponentY,
                        dmScaleX, dmScaleY,
                        dmMode, dmColor, dmAlpha,
                        devicePixelRatio, config
                    );

                    if (filterAttachment !== newAttachment) {
                        config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
                    }
                    filterAttachment = newAttachment;
                }
                break;

            case 5: // DropShadowFilter
                {
                    const dsDistance = params[idx++];
                    const dsAngle = params[idx++];
                    const dsColor = params[idx++];
                    const dsAlpha = params[idx++];
                    const dsBlurX = params[idx++];
                    const dsBlurY = params[idx++];
                    const dsStrength = params[idx++];
                    const dsQuality = params[idx++];
                    const dsInner = Boolean(params[idx++]);
                    const dsKnockout = Boolean(params[idx++]);
                    const dsHideObject = Boolean(params[idx++]);

                    const newAttachment = filterApplyDropShadowFilterUseCase(
                        filterAttachment, matrix,
                        dsDistance, dsAngle, dsColor, dsAlpha,
                        dsBlurX, dsBlurY, dsStrength, dsQuality,
                        dsInner, dsKnockout, dsHideObject,
                        devicePixelRatio, config
                    );

                    if (filterAttachment !== newAttachment) {
                        config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
                    }
                    filterAttachment = newAttachment;
                }
                break;

            case 6: // GlowFilter
                {
                    const glowColor = params[idx++];
                    const glowAlpha = params[idx++];
                    const glowBlurX = params[idx++];
                    const glowBlurY = params[idx++];
                    const glowStrength = params[idx++];
                    const glowQuality = params[idx++];
                    const glowInner = Boolean(params[idx++]);
                    const glowKnockout = Boolean(params[idx++]);

                    const newAttachment = filterApplyGlowFilterUseCase(
                        filterAttachment, matrix,
                        glowColor, glowAlpha, glowBlurX, glowBlurY,
                        glowStrength, glowQuality, glowInner, glowKnockout,
                        devicePixelRatio, config
                    );

                    if (filterAttachment !== newAttachment) {
                        config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
                    }
                    filterAttachment = newAttachment;
                }
                break;

            case 7: // GradientBevelFilter
                {
                    const gbDistance = params[idx++];
                    const gbAngle = params[idx++];

                    const gbColorsLen = params[idx++];
                    const gbColors = new Float32Array(gbColorsLen);
                    for (let i = 0; i < gbColorsLen; i++) {
                        gbColors[i] = params[idx++];
                    }

                    const gbAlphasLen = params[idx++];
                    const gbAlphas = new Float32Array(gbAlphasLen);
                    for (let i = 0; i < gbAlphasLen; i++) {
                        gbAlphas[i] = params[idx++];
                    }

                    const gbRatiosLen = params[idx++];
                    const gbRatios = new Float32Array(gbRatiosLen);
                    for (let i = 0; i < gbRatiosLen; i++) {
                        gbRatios[i] = params[idx++];
                    }

                    const gbBlurX = params[idx++];
                    const gbBlurY = params[idx++];
                    const gbStrength = params[idx++];
                    const gbQuality = params[idx++];
                    const gbType = params[idx++];
                    const gbKnockout = Boolean(params[idx++]);

                    const newAttachment = filterApplyGradientBevelFilterUseCase(
                        filterAttachment, matrix,
                        gbDistance, gbAngle, gbColors, gbAlphas, gbRatios,
                        gbBlurX, gbBlurY, gbStrength, gbQuality, gbType, gbKnockout,
                        devicePixelRatio, config
                    );

                    if (filterAttachment !== newAttachment) {
                        config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
                    }
                    filterAttachment = newAttachment;
                }
                break;

            case 8: // GradientGlowFilter
                {
                    const ggDistance = params[idx++];
                    const ggAngle = params[idx++];

                    const ggColorsLen = params[idx++];
                    const ggColors = new Float32Array(ggColorsLen);
                    for (let i = 0; i < ggColorsLen; i++) {
                        ggColors[i] = params[idx++];
                    }

                    const ggAlphasLen = params[idx++];
                    const ggAlphas = new Float32Array(ggAlphasLen);
                    for (let i = 0; i < ggAlphasLen; i++) {
                        ggAlphas[i] = params[idx++];
                    }

                    const ggRatiosLen = params[idx++];
                    const ggRatios = new Float32Array(ggRatiosLen);
                    for (let i = 0; i < ggRatiosLen; i++) {
                        ggRatios[i] = params[idx++];
                    }

                    const ggBlurX = params[idx++];
                    const ggBlurY = params[idx++];
                    const ggStrength = params[idx++];
                    const ggQuality = params[idx++];
                    const ggType = params[idx++];
                    const ggKnockout = Boolean(params[idx++]);

                    const newAttachment = filterApplyGradientGlowFilterUseCase(
                        filterAttachment, matrix,
                        ggDistance, ggAngle, ggColors, ggAlphas, ggRatios,
                        ggBlurX, ggBlurY, ggStrength, ggQuality, ggType, ggKnockout,
                        devicePixelRatio, config
                    );

                    if (filterAttachment !== newAttachment) {
                        config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
                    }
                    filterAttachment = newAttachment;
                }
                break;
        }
    }

    let state = $cacheStore.get(unique_key, "fState") as IFilterResultState | null;
    if (!state) {
        state = {
            "drawId": 0,
            "width": 0,
            "height": 0,
            "isScaled": false,
            "a": 0,
            "b": 0,
            "c": 0,
            "d": 0,
            "offsetX": 0,
            "offsetY": 0
        };
        $cacheStore.set(unique_key, "fState", state);
    }
    state.drawId   = node.drawId;
    state.width    = width;
    state.height   = height;
    state.isScaled = is_scaled;
    state.a = matrix[0];
    state.b = matrix[1];
    state.c = matrix[2];
    state.d = matrix[3];
    state.offsetX = offsetX;
    state.offsetY = offsetY;

    drawFilterResult(
        filterAttachment, unique_key, matrix, color_transform, blend_mode, bounds,
        config, main_texture_view, buffer_manager, null, scale
    );

    // 毎フレーム変わるものは覚えない。覚えると、使わないテクスチャを表示物の数だけ持ち続けてしまう
    // Results that change every frame are not kept, or each object would hold a texture it never reuses
    if (isSame) {
        $cacheStore.set(unique_key, "fTexture", filterAttachment);
    } else {
        config.frameBufferManager.releaseTemporaryAttachment(filterAttachment);
    }
};
