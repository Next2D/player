import type { ITextureObject } from "../../interface/ITextureObject";
import { execute as variantsBlendTextureShaderService } from "../../Shader/Variants/Blend/service/VariantsBlendTextureShaderService";
import { execute as shaderManagerSetTextureUniformService } from "../../Shader/ShaderManager/service/ShaderManagerSetTextureUniformService";
import { execute as frameBufferManagerGetAttachmentObjectUseCase } from "./FrameBufferManagerGetAttachmentObjectUseCase";
import { execute as shaderManagerDrawTextureUseCase } from "../../Shader/ShaderManager/usecase/ShaderManagerDrawTextureUseCase";
import { execute as frameBufferManagerReleaseAttachmentObjectUseCase } from "./FrameBufferManagerReleaseAttachmentObjectUseCase";
import { execute as textureManagerBind0UseCase } from "../../TextureManager/usecase/TextureManagerBind0UseCase";
import { execute as blendResetService } from "../../Blend/service/BlendResetService";
import { $context } from "../../WebGLUtil";

/**
 * @description テクスチャの指定範囲を、新しいテクスチャに写して返す。描画先は元に戻さない
 *              Copies an area of a texture into a new texture. The bound target is not restored
 *
 * @param  {ITextureObject} texture_object
 * @param  {number} x
 * @param  {number} y
 * @param  {number} width
 * @param  {number} height
 * @return {ITextureObject}
 * @method
 * @protected
 */
export const execute = (
    texture_object: ITextureObject,
    x: number,
    y: number,
    width: number,
    height: number
): ITextureObject => {

    const attachmentObject = frameBufferManagerGetAttachmentObjectUseCase(width, height, false);
    $context.bind(attachmentObject);

    $context.save();
    $context.setTransform(1, 0, 0, 1, -x, -y);

    const shaderManager = variantsBlendTextureShaderService();
    shaderManagerSetTextureUniformService(
        shaderManager, texture_object.width, texture_object.height
    );

    blendResetService();
    textureManagerBind0UseCase(texture_object);
    shaderManagerDrawTextureUseCase(shaderManager);

    const textureObject = attachmentObject.texture as ITextureObject;

    $context.restore();
    frameBufferManagerReleaseAttachmentObjectUseCase(attachmentObject, false);

    return textureObject;
};
