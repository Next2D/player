import type { Node } from "@next2d/texture-packer";

/**
 * @description 補正せずに表示してよい、大きさの差の上限 (画素)
 *              Largest size difference, in pixels, displayed without correction
 *
 * @type {number}
 * @const
 */
const $TOLERANCE: number = 1 / 16;

/**
 * @description 使い回す絵の倍率が、表示する倍率と見て分かるほど違うかどうかを返します。
 *              キャッシュのキーは倍率を 0.01 単位に丸めるので、少し違う倍率で描いた絵が使い回されます。
 *              Returns whether the reused art was drawn at a scale visibly different from the displayed one.
 *              Cache keys round the scale to 0.01, so art drawn at a slightly different scale is reused.
 *
 * @param  {Node} node
 * @param  {number} width - 倍率をかける前の幅 / Width before scaling
 * @param  {number} height - 倍率をかける前の高さ / Height before scaling
 * @param  {number} x_scale
 * @param  {number} y_scale
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = (
    node: Node,
    width: number,
    height: number,
    x_scale: number,
    y_scale: number
): boolean => {
    return node.scaleX !== x_scale && Math.abs((node.scaleX - x_scale) * width) > $TOLERANCE
        || node.scaleY !== y_scale && Math.abs((node.scaleY - y_scale) * height) > $TOLERANCE;
};
