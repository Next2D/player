import { $context } from "../../RendererUtil";

/**
 * @description ベクター (図形・文字) をアトラスに描く大きさが上限を超える場合に、
 *              倍率に掛ける縮小率を返します。収まるときは 1 です。
 *              描く大きさは DPR × 画面の拡大率 × 表示物の拡大率で決まるので、大きく拡大すると上限を超える。
 *              縮小した絵は cacheAsBitmap と同じ経路で元の大きさに引き伸ばして描く (少しぼやけるが、落ちない)。
 *              同じ倍率・同じ範囲からは必ず同じ値になるので、キャッシュの再利用時も同じ縮小率になる。
 *
 *              Returns the ratio to apply to the raster scale when a vector (shape or text) would be drawn
 *              into the atlas larger than the limit, or 1 when it fits. The raster size is the product of the
 *              DPR, the view scale and the object's scale, so a large zoom exceeds the limit. The reduced
 *              raster is stretched back like cacheAsBitmap (slightly blurry instead of failing). The same
 *              scale and bounds always give the same ratio, so a reused cache gets the same ratio as well.
 *
 * @param  {number} width  - 倍率を掛ける前の幅 / width before scaling
 * @param  {number} height - 倍率を掛ける前の高さ / height before scaling
 * @param  {number} x_scale
 * @param  {number} y_scale
 * @return {number}
 * @method
 * @protected
 */
export const execute = (
    width: number,
    height: number,
    x_scale: number,
    y_scale: number
): number => {

    const scaledWidth  = Math.abs(width)  * x_scale;
    const scaledHeight = Math.abs(height) * y_scale;
    const longest = scaledWidth > scaledHeight ? scaledWidth : scaledHeight;

    // 端数の切り上げ (Math.ceil) で上限を超えないよう、1px 余裕を持たせる
    const limit = $context.renderMaxSize - 1;
    if (!(longest > limit)) {
        return 1;
    }

    return limit / longest;
};
