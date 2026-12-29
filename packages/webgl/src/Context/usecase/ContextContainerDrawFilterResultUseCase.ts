import type { IBlendMode } from "../../interface/IBlendMode";
import type { ITextureObject } from "../../interface/ITextureObject";
import { execute as blendDrawFilterToMainUseCase } from "../../Blend/usecase/BlendDrawFilterToMainUseCase";
import { execute as filterStretchToViewUseCase } from "../../Filter/usecase/FilterStretchToViewUseCase";
import { execute as textureManagerReleaseTextureObjectUseCase } from "../../TextureManager/usecase/TextureManagerReleaseTextureObjectUseCase";
import {
    $context,
    $devicePixelRatio
} from "../../WebGLUtil";

/**
 * @description コンテナのフィルター結果をメインに合成します。渡されたテクスチャは解放しません。
 *              Composites the filter result of a container to the main attachment. The texture is not released.
 *
 * @param  {ITextureObject} texture_object
 * @param  {IBlendMode} blend_mode
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {Float32Array} filter_bounds
 * @param  {number} [scale=1] - 縮めて作った結果を引き伸ばす倍率 / Stretch for a result made at a reduced size
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    texture_object: ITextureObject,
    blend_mode: IBlendMode,
    matrix: Float32Array,
    color_transform: Float32Array,
    filter_bounds: Float32Array,
    scale: number = 1
): void => {

    const scaleX = Math.sqrt(matrix[0] * matrix[0] + matrix[1] * matrix[1]);
    const scaleY = Math.sqrt(matrix[2] * matrix[2] + matrix[3] * matrix[3]);
    const x = filter_bounds[0] * (scaleX / $devicePixelRatio) * scale + matrix[4];
    const y = filter_bounds[1] * (scaleY / $devicePixelRatio) * scale + matrix[5];

    const view = scale === 1
        ? { "texture": texture_object, x, y }
        : filterStretchToViewUseCase(texture_object, scale, x, y);
    if (!view) {
        return ;
    }

    $context.reset();
    $context.globalCompositeOperation = blend_mode;
    blendDrawFilterToMainUseCase(view.texture, color_transform, view.x, view.y);

    if (view.texture !== texture_object) {
        textureManagerReleaseTextureObjectUseCase(view.texture);
    }
};
