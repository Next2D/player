import type { IBlendMode } from "../../interface/IBlendMode";
import type { ITextureObject } from "../../interface/ITextureObject";
import { execute as contextContainerDrawFilterResultUseCase } from "./ContextContainerDrawFilterResultUseCase";
import { $cacheStore } from "@next2d/cache";
import { $context } from "../../WebGLUtil";

/**
 * @description キャッシュされたフィルターテクスチャをメインに描画します。
 *              Draw a cached filter texture to the main attachment.
 *
 * @param  {IBlendMode} blend_mode
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {Float32Array} filter_bounds
 * @param  {string} unique_key
 * @param  {string} filter_key
 * @param  {number} [scale=1] - 縮めて作った結果を引き伸ばす倍率 / Stretch for a result made at a reduced size
 * @return {void}
 * @method
 * @public
 */
export const execute = (
    blend_mode: IBlendMode,
    matrix: Float32Array,
    color_transform: Float32Array,
    filter_bounds: Float32Array,
    unique_key: string,
    filter_key: string,
    scale: number = 1
): void => {

    const cachedKey = $cacheStore.get(unique_key, "fKey");
    if (cachedKey !== filter_key) {
        return;
    }

    const textureObject = $cacheStore.get(unique_key, "fTexture") as ITextureObject;
    if (!textureObject) {
        return;
    }

    $context.drawArraysInstanced();
    contextContainerDrawFilterResultUseCase(
        textureObject, blend_mode, matrix, color_transform, filter_bounds, scale
    );
};
