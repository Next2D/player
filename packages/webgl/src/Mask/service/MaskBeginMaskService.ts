import {
    $setMaskDrawing,
    $clipLevels
} from "../../Mask";
import {
    $gl,
    $context,
    $enableStencilTest
} from "../../WebGLUtil";

/**
 * @description マスク描画の開始準備
 *              Prepare to start drawing the mask
 *
 * @return {void}
 * @method
 * @protected
 */
export const execute = (): void =>
{
    const currentAttachmentObject = $context.currentAttachmentObject;
    if (!currentAttachmentObject) {
        return;
    }

    currentAttachmentObject.mask = true;
    currentAttachmentObject.clipLevel++;
    $clipLevels.set(
        currentAttachmentObject.clipLevel,
        currentAttachmentObject.clipLevel
    );

    // 入れ子のときは、外側のマスクで描く設定 (EQUAL / KEEP) のままなので、毎回マスクを書く設定にする
    // Inside another mask the state still tests the outer one (EQUAL / KEEP), so always switch to writing
    $setMaskDrawing(true);

    $enableStencilTest();
    $gl.enable($gl.SAMPLE_ALPHA_TO_COVERAGE);

    $gl.stencilFunc($gl.ALWAYS, 0, 0xff);
    $gl.stencilOp($gl.ZERO, $gl.INVERT, $gl.INVERT);
    $gl.colorMask(false, false, false, false);
};
