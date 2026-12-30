/**
 * @description フィルター用のレイヤーが、フィルターで広がる分も含めてテクスチャの上限に収まる縮小率を返します。
 *              収まるときは 1 です。縮めた結果は、重ねるときに元の大きさへ引き伸ばします。
 *              Returns the ratio that fits a filter layer, including what the filters add, within the texture limit,
 *              or 1 when it already fits. The reduced result is stretched back when it is composited.
 *
 * @param  {number} width
 * @param  {number} height
 * @param  {Float32Array} filter_bounds - フィルターで広がる範囲 (拡大率をかける前) / Growth by the filters before scaling
 * @param  {Float32Array} matrix
 * @param  {number} max_size - テクスチャの一辺の上限 / Maximum side length of a texture
 * @return {number}
 * @method
 * @protected
 */
export const execute = (
    width: number,
    height: number,
    filter_bounds: Float32Array,
    matrix: Float32Array,
    max_size: number
): number => {

    const scaleX = Math.sqrt(matrix[0] * matrix[0] + matrix[1] * matrix[1]);
    const scaleY = Math.sqrt(matrix[2] * matrix[2] + matrix[3] * matrix[3]);
    const longest = Math.max(
        width  + (filter_bounds[2] - filter_bounds[0]) * scaleX,
        height + (filter_bounds[3] - filter_bounds[1]) * scaleY
    );

    // 端数の切り上げで上限を超えないよう、少し余裕を持たせる
    // Leave a little room so that rounding up never exceeds the limit
    const limit = max_size - 8;
    return longest > limit ? limit / longest : 1;
};
