import type { Node } from "@next2d/texture-packer";
import { execute as textureManagerCreateFromPixelsUseCase } from "../../TextureManager/usecase/TextureManagerCreateFromPixelsUseCase";
import { execute as textureManagerReleaseTextureObjectUseCase } from "../../TextureManager/usecase/TextureManagerReleaseTextureObjectUseCase";
import { execute as variantsBlendTexturePremultiplyShaderService } from "../../Shader/Variants/Blend/service/VariantsBlendTexturePremultiplyShaderService";
import { execute as shaderManagerSetTextureUniformService } from "../../Shader/ShaderManager/service/ShaderManagerSetTextureUniformService";
import { execute as shaderManagerDrawTextureUseCase } from "../../Shader/ShaderManager/usecase/ShaderManagerDrawTextureUseCase";
import { execute as blendResetService } from "../../Blend/service/BlendResetService";

/**
 * @description ピクセルを描画します。
 *              Draw pixels.
 *
 * @param  {Node} node
 * @param  {Uint8Array} pixels
 * @return {void}
 * @method
 * @protected
 */
export const execute = (node: Node, pixels: Uint8Array): void =>
{
    // プールのテクスチャは使わない。初めて表示するビットマップが多いと、同じ大きさの
    // テクスチャを描画待ちのまま書き換え続けることになり、GPU がその都度直列化して止まる
    // (16 四方 800 枚で約 300ms)。毎回新しいテクスチャへ転送し、描いたら削除する
    // Do not use a pooled texture. Rewriting the same texture while earlier draws still
    // read it makes the GPU serialize every upload, which stalls when many bitmaps are
    // shown for the first time. Upload into a fresh texture and delete it after drawing.
    const textureObject = textureManagerCreateFromPixelsUseCase(node.w, node.h, pixels, false, false);

    const shaderManager = variantsBlendTexturePremultiplyShaderService();
    shaderManagerSetTextureUniformService(shaderManager, node.w, node.h);

    // テクスチャを描画
    blendResetService();
    shaderManagerDrawTextureUseCase(shaderManager);

    // テクスチャオブジェクトを削除 (描画待ちの間は GL が保持する)
    textureManagerReleaseTextureObjectUseCase(textureObject, false);
};