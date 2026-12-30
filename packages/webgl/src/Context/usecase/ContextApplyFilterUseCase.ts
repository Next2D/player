import type { Node } from "@next2d/texture-packer";
import type { ITextureObject } from "../../interface/ITextureObject";
import type { IBlendMode } from "../../interface/IBlendMode";
import { execute as frameBufferManagerGetTextureFromNodeUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerGetTextureFromNodeUseCase";
import { execute as filterApplyBlurFilterUseCase } from "../../Filter/BlurFilter/usecase/FilterApplyBlurFilterUseCase";
import { execute as frameBufferManagerGetAttachmentObjectUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerGetAttachmentObjectUseCase";
import { execute as textureManagerBind0UseCase } from "../../TextureManager/usecase/TextureManagerBind0UseCase";
import { execute as variantsBlendMatrixTextureShaderService } from "../../Shader/Variants/Blend/service/VariantsBlendMatrixTextureShaderService";
import { execute as shaderManagerSetMatrixTextureUniformService } from "../../Shader/ShaderManager/service/ShaderManagerSetMatrixTextureUniformService";
import { execute as shaderManagerDrawTextureUseCase } from "../../Shader/ShaderManager/usecase/ShaderManagerDrawTextureUseCase";
import { execute as frameBufferManagerReleaseAttachmentObjectUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerReleaseAttachmentObjectUseCase";
import { execute as textureManagerReleaseTextureObjectUseCase } from "../../TextureManager/usecase/TextureManagerReleaseTextureObjectUseCase";
import { execute as filterApplyColorMatrixFilterUseCase } from "../../Filter/ColorMatrixFilter/usecase/FilterApplyColorMatrixFilterUseCase";
import { execute as filterApplyGlowFilterUseCase } from "../../Filter/GlowFilter/usecase/FilterApplyGlowFilterUseCase";
import { execute as filterApplyDropShadowFilterUseCase } from "../../Filter/DropShadowFilter/usecase/FilterApplyDropShadowFilterUseCase";
import { execute as filterApplyBevelFilterUseCase } from "../../Filter/BevelFilter/usecase/FilterApplyBevelFilterUseCase";
import { execute as filterApplyGradientBevelFilterUseCase } from "../../Filter/GradientBevelFilter/usecase/FilterApplyGradientBevelFilterUseCase";
import { execute as filterApplyGradientGlowFilterUseCase } from "../../Filter/GradientGlowFilter/usecase/FilterApplyGradientGlowFilterUseCase";
import { execute as filterApplyConvolutionFilterUseCase } from "../../Filter/ConvolutionFilter/usecase/FilterApplyConvolutionFilterUseCase";
import { execute as filterApplyDisplacementMapFilterUseCase } from "../../Filter/DisplacementMapFilter/usecase/FilterApplyDisplacementMapFilterUseCase";
import { execute as filterStretchToViewUseCase } from "../../Filter/usecase/FilterStretchToViewUseCase";
import { execute as blendDrawFilterToMainUseCase } from "../../Blend/usecase/BlendDrawFilterToMainUseCase";
import { $cacheStore } from "@next2d/cache";
import { $offset } from "../../Filter";
import {
    $context,
    $getFloat32Array6,
    $devicePixelRatio,
    $multiplyMatrices,
    $poolFloat32Array6
} from "../../WebGLUtil";

/**
 * @description ColorMatrixFilter用の再利用可能なバッファ（GC回避）
 *              Reusable buffer for ColorMatrixFilter (avoid GC)
 *
 * @type {Float32Array}
 * @private
 */
const $colorMatrixBuffer: Float32Array = new Float32Array(20);

/**
 * @description フィルターを適用します。
 *              Apply the filter.
 *
 * @param  {Node} node
 * @param  {string} unique_key
 * @param  {boolean} updated
 * @param  {number} width
 * @param  {number} height
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {IBlendMode} blend_mode
 * @param  {Float32Array} bounds
 * @param  {Float32Array} params
 * @param  {number} [scale=1] - 結果を描くときの拡大率 / Scale at which the result is drawn
 * @return {void}
 * @method
 * @protected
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
    scale: number = 1
): void => {

    const currentAttachmentObject = $context.currentAttachmentObject;

    let textureObject: ITextureObject | null = null;
    const scaleX = Math.sqrt(matrix[0] * matrix[0] + matrix[1] * matrix[1]);
    const scaleY = Math.sqrt(matrix[2] * matrix[2] + matrix[3] * matrix[3]);

    const key = $cacheStore.generateFilterKeys(
        matrix[0], matrix[1], matrix[2], matrix[3]
    );

    let useCache = false;
    const fKey = $cacheStore.get(unique_key, "fKey");
    const cacheTextureObject = $cacheStore.get(unique_key, "fTexture") as ITextureObject | null;
    if (fKey === key && cacheTextureObject) {
        if (updated || $cacheStore.get(unique_key, "fDrawId") !== node.drawId) {
            // 同 filterKey で、フィルターの更新か図形の描き直しがあり: 旧テクスチャを解放して再生成
            textureManagerReleaseTextureObjectUseCase(cacheTextureObject);
        } else {
            // 同 filterKey で更新なし: キャッシュをそのまま再利用
            useCache = true;
            textureObject = cacheTextureObject;
        }
    } else if (cacheTextureObject) {
        // filterKey が変わった（matrix 変化等）場合に旧テクスチャを解放してから上書き。
        // これがないと、フィルター付き Shape のスケール/回転アニメーション中に
        // 毎フレーム GPU テクスチャがリークする。
        textureManagerReleaseTextureObjectUseCase(cacheTextureObject);
    }

    let offsetX = 0;
    let offsetY = 0;
    if (!useCache) {

        // 描画元のテクスチャを取得
        textureObject = frameBufferManagerGetTextureFromNodeUseCase(node);

        const radianX = Math.atan2(matrix[1], matrix[0]);
        const radianY = Math.atan2(-matrix[2], matrix[3]);

        // 元の絵を描いたときの倍率から、表示の倍率へ伸縮する (画像と動画は 1 倍で描いてある)
        const rasterScaleX = is_scaled ? scaleX / node.scaleX : 1;
        const rasterScaleY = is_scaled ? scaleY / node.scaleY : 1;
        const a0 = rasterScaleX * Math.cos(radianX);
        const b1 = rasterScaleX * Math.sin(radianX);
        const c2 = -rasterScaleY * Math.sin(radianY);
        const d3 = rasterScaleY * Math.cos(radianY);
        const a = $getFloat32Array6(
            a0, b1, c2, d3,
            width / 2,
            height / 2
        );

        const b = $getFloat32Array6(
            1, 0, 0, 1,
            -node.w / 2,
            -node.h / 2
        );

        const tMatrix = $multiplyMatrices(a, b);
        $poolFloat32Array6(a);
        $poolFloat32Array6(b);
        if (tMatrix[0] !== 1 || tMatrix[1] !== 0 || tMatrix[2] !== 0 || tMatrix[3] !== 1) {

            const attachmentObject = frameBufferManagerGetAttachmentObjectUseCase(
                width, height, false
            );

            $context.bind(attachmentObject);

            $context.reset();
            $context.setTransform(
                tMatrix[0], tMatrix[1],
                tMatrix[2], tMatrix[3],
                tMatrix[4], tMatrix[5]
            );

            offsetX = tMatrix[4];
            offsetY = tMatrix[5];

            // 伸縮や回転で縁ががたつかないように、隣の画素と混ぜて写す (WebGPU と同じ)
            textureManagerBind0UseCase(textureObject, true);

            // 元の描画をフィルター用のテクスチャに描画
            const shaderManager = variantsBlendMatrixTextureShaderService();
            shaderManagerSetMatrixTextureUniformService(
                shaderManager, textureObject.width, textureObject.height
            );
            shaderManagerDrawTextureUseCase(shaderManager);

            // 元のテクスチャを解放
            textureManagerReleaseTextureObjectUseCase(textureObject);

            // フィルター用のテクスチャをセットしてコピー用のAttachmentObjectをリリース
            textureObject = attachmentObject.texture as ITextureObject;
            frameBufferManagerReleaseAttachmentObjectUseCase(attachmentObject, false);

            if (currentAttachmentObject) {
                $context.bind(currentAttachmentObject);
            }
        }

        $poolFloat32Array6(tMatrix);

        // オフセットを初期化
        $offset.x = 0;
        $offset.y = 0;

        // フィルターを適用
        for (let idx = 0; params.length > idx; ) {

            const type = params[idx++];
            switch (type) {

                case 0: // BevelFilter
                    textureObject = filterApplyBevelFilterUseCase(
                        textureObject, matrix,
                        params[idx++], params[idx++], params[idx++], params[idx++],
                        params[idx++], params[idx++], params[idx++], params[idx++],
                        params[idx++], params[idx++], params[idx++], Boolean(params[idx++])
                    );
                    break;

                case 1: // BlurFilter
                    textureObject = filterApplyBlurFilterUseCase(
                        textureObject, matrix, params[idx++], params[idx++], params[idx++]
                    );
                    break;

                case 2: // ColorMatrixFilter
                    // 再利用可能なバッファを使用（GC回避）
                    for (let i = 0; i < 20; ++i) {
                        $colorMatrixBuffer[i] = params[idx++];
                    }
                    textureObject = filterApplyColorMatrixFilterUseCase(
                        textureObject,
                        $colorMatrixBuffer
                    );
                    break;

                case 3: // ConvolutionFilter
                    {
                        const matrix_x = params[idx++];
                        const matrix_y = params[idx++];

                        const length = matrix_x * matrix_y;
                        const matrix = params.subarray(idx, idx + length);
                        idx += length;

                        textureObject = filterApplyConvolutionFilterUseCase(
                            textureObject, matrix_x, matrix_y, matrix,
                            params[idx++], params[idx++], Boolean(params[idx++]), Boolean(params[idx++]),
                            params[idx++], params[idx++]
                        );
                    }
                    break;

                case 4: // DisplacementMapFilter
                    {
                        const length = params[idx++];
                        const buffer = new Uint8Array(length);
                        buffer.set(params.subarray(idx, idx + length));
                        idx += length;

                        textureObject = filterApplyDisplacementMapFilterUseCase(
                            textureObject, buffer, params[idx++], params[idx++],
                            params[idx++], params[idx++], params[idx++], params[idx++], params[idx++], params[idx++],
                            params[idx++], params[idx++], params[idx++]
                        );
                    }
                    break;

                case 5: // DropShadowFilter
                    textureObject = filterApplyDropShadowFilterUseCase(
                        textureObject, matrix,
                        params[idx++], params[idx++], params[idx++], params[idx++],
                        params[idx++], params[idx++], params[idx++], params[idx++],
                        Boolean(params[idx++]), Boolean(params[idx++]), Boolean(params[idx++])
                    );
                    break;

                case 6: // GlowFilter
                    textureObject = filterApplyGlowFilterUseCase(
                        textureObject, matrix,
                        params[idx++], params[idx++], params[idx++], params[idx++],
                        params[idx++], params[idx++], Boolean(params[idx++]), Boolean(params[idx++])
                    );
                    break;

                case 7: // GradientBevelFilter
                    {
                        const distance = params[idx++];
                        const angle    = params[idx++];

                        let length = params[idx++];
                        const colors = params.subarray(idx, idx + length);
                        idx += length;

                        length = params[idx++];
                        const alphas = params.subarray(idx, idx + length);
                        idx += length;

                        length = params[idx++];
                        const ratios = params.subarray(idx, idx + length);
                        idx += length;

                        textureObject = filterApplyGradientBevelFilterUseCase(
                            textureObject, matrix,
                            distance, angle, colors, alphas, ratios,
                            params[idx++], params[idx++], params[idx++],
                            params[idx++], params[idx++], Boolean(params[idx++])
                        );
                    }
                    break;

                case 8: // GradientGlowFilter
                    {
                        const distance = params[idx++];
                        const angle    = params[idx++];

                        let length = params[idx++];
                        const colors = params.subarray(idx, idx + length);
                        idx += length;

                        length = params[idx++];
                        const alphas = params.subarray(idx, idx + length);
                        idx += length;

                        length = params[idx++];
                        const ratios = params.subarray(idx, idx + length);
                        idx += length;

                        textureObject = filterApplyGradientGlowFilterUseCase(
                            textureObject, matrix,
                            distance, angle, colors, alphas, ratios,
                            params[idx++], params[idx++], params[idx++],
                            params[idx++], params[idx++], Boolean(params[idx++])
                        );
                    }
                    break;

            }
        }
    } else {
        offsetX = $cacheStore.get(unique_key, "offsetX");
        offsetY = $cacheStore.get(unique_key, "offsetY");
    }

    if (textureObject) {

        const devicePixelRatio = $devicePixelRatio;
        const xMin = bounds[0] * (scaleX / devicePixelRatio);
        const yMin = bounds[1] * (scaleY / devicePixelRatio);

        const x = (-offsetX + xMin) * scale + matrix[4];
        const y = (-offsetY + yMin) * scale + matrix[5];

        // 縮めてかけた結果は、見える範囲だけを元の大きさに引き伸ばしてから重ねる
        // A result made at a reduced size is stretched back, only where visible, before compositing
        const view = scale === 1
            ? { "texture": textureObject, x, y }
            : filterStretchToViewUseCase(textureObject, scale, x, y);

        if (view) {
            $context.reset();
            $context.setTransform(1, 0, 0, 1, 0, 0);
            $context.globalCompositeOperation = blend_mode;
            blendDrawFilterToMainUseCase(view.texture, color_transform, view.x, view.y);
            if (view.texture !== textureObject) {
                textureManagerReleaseTextureObjectUseCase(view.texture);
            }
        }
    }

    if (!useCache) {
        $cacheStore.set(unique_key, "fKey", key);
        $cacheStore.set(unique_key, "fDrawId", node.drawId);
        $cacheStore.set(unique_key, "fTexture", textureObject);
        $cacheStore.set(unique_key, "offsetX", offsetX);
        $cacheStore.set(unique_key, "offsetY", offsetY);
    }

    if (currentAttachmentObject) {
        $context.bind(currentAttachmentObject);
    }
};