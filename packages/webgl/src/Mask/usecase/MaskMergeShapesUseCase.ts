import { execute as maskUnionMaskService } from "../service/MaskUnionMaskService";
import { $clipLevels } from "../../Mask";
import {
    $context,
    $enableScissorTest
} from "../../WebGLUtil";

/**
 * @description マスクの図形は 1 つずつ別のビットに書かれるが、描画の判定が見るのは自分の段のビットだけなので、
 *              図形が 2 つ以上あれば、書き終えたところで 1 つのビットにまとめる。
 *              Each shape of a mask is written to its own bit, but drawing tests only the bit of the mask's level,
 *              so two or more shapes are merged into that bit once all of them are written.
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

    const clipLevel = currentAttachmentObject.clipLevel;
    const level = $clipLevels.get(clipLevel);
    if (level === undefined || level <= clipLevel + 1) {
        return ;
    }

    // 範囲は、このマスクの範囲のまま
    // The scissor box is still the bounds of this mask
    $enableScissorTest();
    maskUnionMaskService();
    $clipLevels.set(clipLevel, clipLevel + 1);
};
