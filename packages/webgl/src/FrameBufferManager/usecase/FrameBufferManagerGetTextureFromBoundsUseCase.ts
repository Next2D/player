import type { ITextureObject } from "../../interface/ITextureObject";
import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import { execute as textureManagerGetMainTextureFromBoundsUseCase } from "../../TextureManager/usecase/TextureManagerGetMainTextureFromBoundsUseCase";
import { execute as frameBufferManagerCopyTextureRegionUseCase } from "./FrameBufferManagerCopyTextureRegionUseCase";
import { $context } from "../../WebGLUtil";

/**
 * @description 現在のアタッチメントオブジェクトから指定の範囲のtextureを取得します。
 *              Get a texture from the specified range of the current attachment object.
 *
 * @param  {number} x
 * @param  {number} y
 * @param  {number} width
 * @param  {number} height
 * @return {IAttachmentObject}
 * @method
 * @protected
 */
export const execute = (
    x: number,
    y: number,
    width: number,
    height: number
): ITextureObject => {

    const currentAttachmentObject = $context.currentAttachmentObject as IAttachmentObject;

    const mainTextureObject = textureManagerGetMainTextureFromBoundsUseCase(x, y, width, height);

    const textureObject = frameBufferManagerCopyTextureRegionUseCase(
        mainTextureObject, x, y, width, height
    );

    if (currentAttachmentObject) {
        $context.bind(currentAttachmentObject);
    }

    return textureObject;
};