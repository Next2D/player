import type { Node } from "@next2d/texture-packer";
import { $context } from "../../RendererUtil";
import { execute as displayObjectReportErrorService } from "./DisplayObjectReportErrorService";

/**
 * @description アトラスに領域を確保します。上限を超える大きさや、空きが無いときは null を返します。
 *              呼び出し側は、そのオブジェクトの描画データを読み飛ばして、後ろの描画を続けます。
 *              Allocates a node in the atlas. Returns null when it is larger than the limit or no space is left.
 *              The caller then skips the data of that object and keeps drawing what follows.
 *
 * @param  {number} width
 * @param  {number} height
 * @return {Node | null}
 * @method
 * @protected
 */
export const execute = (width: number, height: number): Node | null =>
{
    try {
        return $context.createNode(width, height);
    } catch (error) {
        displayObjectReportErrorService(error);
        return null;
    }
};
