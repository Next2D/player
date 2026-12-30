import { execute as shaderManagerFillUseCase } from "../../Shader/ShaderManager/usecase/ShaderManagerFillUseCase";
import { execute as variantsShapeRectShaderService } from "../../Shader/Variants/Shape/service/VariantsShapeRectShaderService";
import { $getRectVertexArrayObject } from "../../VertexArrayObject";
import {
    $gl,
    $context
} from "../../WebGLUtil";

/**
 * @description マスクの合成処理
 *              Mask synthesis processing
 *
 * @return {void}
 * @method
 * @protected
 */
export const execute = (): void =>
{
    const currentAttachmentObject = $context.currentAttachmentObject;
    if (!currentAttachmentObject) {
        return ;
    }

    // 自分の段以上のビットが 1 つでも立っていれば、自分の段のビットだけにまとめる。
    // 親のマスクのビットは自分の段のビットより小さいので、比較の結果にも、書き込みにも影響しない
    // If any bit at or above its own level is set, merge them into the bit of its own level.
    // Bits of the parent masks are smaller than that bit, so they neither affect the comparison nor are written
    const mask = 1 << currentAttachmentObject.clipLevel - 1;
    $gl.disable($gl.SAMPLE_ALPHA_TO_COVERAGE);
    $gl.stencilMask(0xff & ~(mask - 1));
    $gl.stencilFunc($gl.LEQUAL, mask, 0xff);
    $gl.stencilOp($gl.ZERO, $gl.REPLACE, $gl.REPLACE);
    shaderManagerFillUseCase(
        variantsShapeRectShaderService(),
        $getRectVertexArrayObject(),
        0, 6
    );

    // 続けて図形を書けるように、マスクを書く設定へ戻す
    // Back to the state for writing masks so that more shapes can follow
    $gl.enable($gl.SAMPLE_ALPHA_TO_COVERAGE);
    $gl.stencilMask(0xff);
    $gl.stencilFunc($gl.ALWAYS, 0, 0xff);
    $gl.stencilOp($gl.ZERO, $gl.INVERT, $gl.INVERT);
};
