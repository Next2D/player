import type { Node } from "@next2d/texture-packer";
import { $context } from "../../RendererUtil";
import { execute as displayObjectFitRasterScaleService } from "../service/DisplayObjectFitRasterScaleService";
import { execute as displayObjectIsFilterSourceScaledService } from "../service/DisplayObjectIsFilterSourceScaledService";
import { execute as displayObjectGetBlendModeService } from "../service/DisplayObjectGetBlendModeService";

/**
 * @description フィルターをかけて描画します。
 *              表示の大きさが上限を超えるときは、上限に収まる大きさに縮めてかけ、描くときに元の大きさへ引き伸ばします。
 *              Draws with filters. When the displayed size exceeds the limit, the filters are applied at a reduced
 *              size that fits, and the result is stretched back to the displayed size when it is drawn.
 *
 * @param  {Node} node
 * @param  {string} unique_key
 * @param  {boolean} updated
 * @param  {number} width - 表示の幅 (端数あり) / Displayed width, not rounded
 * @param  {number} height - 表示の高さ (端数あり) / Displayed height, not rounded
 * @param  {number} base_width - 倍率をかける前の幅 / Width before scaling
 * @param  {number} base_height - 倍率をかける前の高さ / Height before scaling
 * @param  {boolean} is_pixels - 画像と動画。いつも 1 倍で描いてある / Bitmaps and videos, always drawn at scale 1
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} blend_mode
 * @param  {Float32Array} bounds
 * @param  {Float32Array} params
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    node: Node,
    unique_key: string,
    updated: boolean,
    width: number,
    height: number,
    base_width: number,
    base_height: number,
    is_pixels: boolean,
    matrix: Float32Array,
    color_transform: Float32Array,
    blend_mode: number,
    bounds: Float32Array,
    params: Float32Array
): void => {

    const ratio = displayObjectFitRasterScaleService(width, height, 1, 1);
    const filterMatrix = ratio < 1
        ? new Float32Array([
            matrix[0] * ratio, matrix[1] * ratio,
            matrix[2] * ratio, matrix[3] * ratio,
            matrix[4], matrix[5]
        ])
        : matrix;

    $context.applyFilter(
        node, unique_key, updated,
        Math.ceil(width * ratio), Math.ceil(height * ratio),
        is_pixels || displayObjectIsFilterSourceScaledService(node, filterMatrix, base_width, base_height),
        filterMatrix, color_transform, displayObjectGetBlendModeService(blend_mode),
        bounds, params, 1 / ratio
    );
};
