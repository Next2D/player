import { execute as variantsBlendInstanceShaderService } from "../../Shader/Variants/Blend/service/VariantsBlendInstanceShaderService";
import { execute as shaderInstancedManagerDrawArraysInstancedUseCase } from "../../Shader/ShaderInstancedManager/usecase/ShaderInstancedManagerDrawArraysInstancedUseCase";
import { execute as blendOperationUseCase } from "../../Blend/usecase/BlendOperationUseCase";
import { execute as blendResetService } from "../../Blend/service/BlendResetService";
import { execute as frameBufferManagerTransferAtlasTextureService } from "../../FrameBufferManager/service/FrameBufferManagerTransferAtlasTextureService";
import { $currentBlendMode } from "../../Blend";

/**
 * @description インスタンス描画を実行します。
 *              Execute instance drawing.
 *
 * @return {void}
 * @method
 * @protected
 */
export const execute = (): void =>
{
    const shaderInstancedManager = variantsBlendInstanceShaderService();
    if (!shaderInstancedManager.count) {
        return ;
    }

    // Transfer to atlas texture.
    frameBufferManagerTransferAtlasTextureService();

    blendOperationUseCase($currentBlendMode);
    shaderInstancedManagerDrawArraysInstancedUseCase(
        shaderInstancedManager
    );

    // 消去などの合成設定を残すと、後に続くフィルターや複写の描画まで消えてしまう
    // Leaving a mode such as erase active would also wipe out the filter and copy draws that follow
    blendResetService();

    shaderInstancedManager.clear();
};
