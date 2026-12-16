import type { ITextureObject } from "../../interface/ITextureObject";
import { $gl } from "../../WebGLUtil";
import {
    $boundTextures,
    $releaseTextureToPool
} from "../../TextureManager";

/**
 * @description TextureObjectをオブジェクトプールに保管、サイズオーバー時は削除します。
 *              Stores the TextureObject in the object pool and deletes it if it exceeds the size.
 *
 *              use_pool=false の時はプールへ返さず、すぐに削除します。
 *              When use_pool is false, the texture is deleted without being pooled.
 *
 * @param  {ITextureObject} texture_object
 * @param  {boolean} [use_pool=true]
 * @return {void}
 * @method
 * @protected
 */
export const execute = (texture_object: ITextureObject, use_pool: boolean = true): void =>
{
    for (let idx = 0; idx < $boundTextures.length; ++idx) {
        if ($boundTextures[idx] === texture_object) {
            $boundTextures[idx] = null;
        }
    }

    if (!use_pool || !$releaseTextureToPool(texture_object)) {
        $gl.deleteTexture(texture_object.resource);
    }
};
