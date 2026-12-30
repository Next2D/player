/**
 * @description ブレンド用のレイヤーが描画先より大きいとき、範囲を見える部分まで狭めます (渡された配列を書き換えます)。
 *              左と上は整数の分だけ削るので、端数の位置は変わらず、中身の絵も変わりません。
 *              何も見えないときは、大きさが 0 以下の範囲になります。
 *              Narrows the bounds of a blend layer larger than the destination to the visible part, in place.
 *              The left and top are cut by whole pixels, so the fractional position and the picture stay the same.
 *              The bounds become empty when nothing is visible.
 *
 * @param  {Float32Array} bounds
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @return {boolean} 狭めたら true / true when narrowed
 * @method
 * @protected
 */
export const execute = (
    bounds: Float32Array,
    renderer_width: number,
    renderer_height: number
): boolean => {

    // 中身の大きさで作ったレイヤーの中 (画面の大きさが Infinity) では、比べた結果が必ず false になる
    // Inside a layer sized to its content (the screen size is Infinity), these comparisons are always false
    if (!(renderer_width > 0 && renderer_height > 0)
        || !(bounds[2] - bounds[0] > renderer_width || bounds[3] - bounds[1] > renderer_height)
    ) {
        return false;
    }

    if (bounds[0] < 0) {
        bounds[0] += Math.floor(-bounds[0]);
    }
    if (bounds[1] < 0) {
        bounds[1] += Math.floor(-bounds[1]);
    }
    bounds[2] = Math.min(bounds[2], renderer_width);
    bounds[3] = Math.min(bounds[3], renderer_height);
    return true;
};
