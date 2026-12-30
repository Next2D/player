import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { ITextureObject } from "../../interface/ITextureObject";
import { execute as frameBufferManagerGetAttachmentObjectUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerGetAttachmentObjectUseCase";
import { execute as frameBufferManagerReleaseAttachmentObjectUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerReleaseAttachmentObjectUseCase";
import { execute as textureManagerBind0UseCase } from "../../TextureManager/usecase/TextureManagerBind0UseCase";
import { execute as variantsBlendMatrixTextureShaderService } from "../../Shader/Variants/Blend/service/VariantsBlendMatrixTextureShaderService";
import { execute as shaderManagerSetMatrixTextureUniformService } from "../../Shader/ShaderManager/service/ShaderManagerSetMatrixTextureUniformService";
import { execute as shaderManagerDrawTextureUseCase } from "../../Shader/ShaderManager/usecase/ShaderManagerDrawTextureUseCase";
import { execute as blendResetService } from "../../Blend/service/BlendResetService";
import { $context } from "../../WebGLUtil";

/**
 * @description 縮めてかけたフィルターの結果のうち、描画先に見える範囲だけを、表示の大きさに引き伸ばして返します。
 *              表示の大きさのテクスチャは上限を超えるので、全体は作りません。見える範囲が無ければ null です。
 *              Stretches the part of a reduced filter result that is visible in the destination to the displayed size.
 *              The whole is never made, as a texture of that size exceeds the limit. Returns null when nothing is visible.
 *
 * @param  {ITextureObject} texture_object
 * @param  {number} scale
 * @param  {number} x - 描画先での左端 / Left edge in the destination
 * @param  {number} y - 描画先での上端 / Top edge in the destination
 * @return {object | null}
 * @method
 * @protected
 */
export const execute = (
    texture_object: ITextureObject,
    scale: number,
    x: number,
    y: number
): { "texture": ITextureObject, "x": number, "y": number } | null => {

    const mainAttachmentObject = $context.$mainAttachmentObject as IAttachmentObject;
    const xMin = Math.max(0, Math.floor(x));
    const yMin = Math.max(0, Math.floor(y));
    const width  = Math.min(mainAttachmentObject.width,  Math.ceil(x + texture_object.width  * scale)) - xMin;
    const height = Math.min(mainAttachmentObject.height, Math.ceil(y + texture_object.height * scale)) - yMin;
    if (!(width > 0 && height > 0)) {
        return null;
    }

    const currentAttachmentObject = $context.currentAttachmentObject;
    const attachmentObject = frameBufferManagerGetAttachmentObjectUseCase(width, height, false);
    $context.bind(attachmentObject);
    $context.reset();
    $context.setTransform(scale, 0, 0, scale, x - xMin, y - yMin);
    blendResetService();

    textureManagerBind0UseCase(texture_object, true);

    const shaderManager = variantsBlendMatrixTextureShaderService();
    shaderManagerSetMatrixTextureUniformService(
        shaderManager, texture_object.width, texture_object.height
    );
    shaderManagerDrawTextureUseCase(shaderManager);

    const texture = attachmentObject.texture as ITextureObject;
    frameBufferManagerReleaseAttachmentObjectUseCase(attachmentObject, false);
    if (currentAttachmentObject) {
        $context.bind(currentAttachmentObject);
    }

    return { texture, "x": xMin, "y": yMin };
};
