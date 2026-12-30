/**
 * @description 円弧を直線でつなぐときの、画面上の誤差の許容値 (ピクセル)
 *              Allowed on-screen error in pixels when an arc is made of straight lines
 *
 * @type {number}
 * @const
 */
const ARC_TOLERANCE: number = 0.1;

/**
 * @description 分割数の下限と上限
 *              Lower and upper limits of the number of segments
 *
 * @type {number}
 * @const
 */
const MIN_SEGMENTS: number = 8;
const MAX_SEGMENTS: number = 128;

/**
 * @description 円弧をいくつの直線に分けるかを、画面上の大きさから決めます。
 *              n 本に分けたときの誤差は r * (1 - cos(angle / 2n)) で、これが許容値に収まる数を返します。
 *              Returns how many straight lines an arc is split into, based on its on-screen size.
 *              With n lines the error is r * (1 - cos(angle / 2n)); the count keeps it within the tolerance.
 *
 * @param  {number} r - 半径
 * @param  {number} angle - 円弧の角度 (ラジアン)
 * @param  {number} pixel_scale - 座標 1 単位が画面上で何ピクセルになるか
 * @return {number}
 * @method
 * @protected
 */
export const execute = (r: number, angle: number, pixel_scale: number): number =>
{
    const radius = Math.abs(r) * pixel_scale;
    if (!(radius > ARC_TOLERANCE)) {
        return MIN_SEGMENTS;
    }

    const count = Math.ceil(Math.abs(angle) / (2 * Math.acos(1 - ARC_TOLERANCE / radius)));
    return Math.min(MAX_SEGMENTS, Math.max(MIN_SEGMENTS, count));
};
