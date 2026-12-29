import type { Node } from "@next2d/texture-packer";
import { $context } from "../../RendererUtil";
import { execute as displayObjectIsRasterScaleDriftedService } from "./DisplayObjectIsRasterScaleDriftedService";

/**
 * @description フィルターをかける前に、元の絵を表示の大きさへ伸縮する必要があるかどうかを返します。
 *              使い回した絵や cacheAsBitmap の絵は、表示と違う倍率で描かれていることがあります。
 *              表示の大きさが上限を超えるときは、その大きさのテクスチャを作れないことがあるので伸縮しません。
 *              Returns whether the source art has to be scaled to the displayed size before filtering.
 *              Reused art and cacheAsBitmap art may have been drawn at a scale different from the displayed one.
 *              It is not scaled when the displayed size exceeds the limit, as such a texture may not be created.
 *
 * @param  {Node} node
 * @param  {Float32Array} matrix
 * @param  {number} base_width - 倍率をかける前の幅 / Width before scaling
 * @param  {number} base_height - 倍率をかける前の高さ / Height before scaling
 * @param  {number} width - 表示の幅 / Displayed width
 * @param  {number} height - 表示の高さ / Displayed height
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = (
    node: Node,
    matrix: Float32Array,
    base_width: number,
    base_height: number,
    width: number,
    height: number
): boolean => {
    return Math.max(width, height) <= $context.renderMaxSize
        && displayObjectIsRasterScaleDriftedService(
            node, base_width, base_height,
            Math.sqrt(matrix[0] * matrix[0] + matrix[1] * matrix[1]),
            Math.sqrt(matrix[2] * matrix[2] + matrix[3] * matrix[3])
        );
};
