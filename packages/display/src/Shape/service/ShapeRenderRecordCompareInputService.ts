import type { Shape } from "../../Shape";
import type { Graphics } from "../../Graphics";
import { stage } from "../../Stage";

/**
 * @description 比べた結果: 違う / result of the comparison: different
 *
 * @type {number}
 * @const
 */
export const $INPUT_DIFFERENT: number = 0;

/**
 * @description 比べた結果: すべて同じ / result of the comparison: all the same
 *
 * @type {number}
 * @const
 */
export const $INPUT_SAME: number = 1;

/**
 * @description 比べた結果: 位置だけが違う / result of the comparison: only the position differs
 *
 * @type {number}
 * @const
 */
export const $INPUT_MOVED: number = 2;

/**
 * @description 描画データを作る入力が、覚えたときと同じか、位置だけが違うか、それ以外も違うかを返す。
 *              フィルターのあるもの・タイムライン配置のものは使い回さないので、違うものとして返す。
 *              毎フレーム全ノードで呼ぶため、ループを使わずに比べる(JIT の無い環境で効く)
 *              Compares the inputs of the render record with the stored ones, and tells whether they are
 *              all the same, differ only in the position, or differ otherwise.
 *              Shapes with filters or placed by a timeline are never reused, so they count as different.
 *              Compared without loops, as this runs for every node each frame.
 *
 * @param  {Shape} shape
 * @param  {Graphics} graphics
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @return {number}
 * @method
 * @protected
 */
export const execute = (
    shape: Shape,
    graphics: Graphics,
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number
): number => {

    const refs  = shape.$renderRecordRefs;
    const input = shape.$renderRecordInput;
    if (!refs || !input) {
        return $INPUT_DIFFERENT;
    }

    const ownMatrix   = shape.$matrix;
    const ownColor    = shape.$colorTransform;
    const cacheMatrix = shape.cacheAsBitmap;
    if (refs[0] !== graphics
        || refs[1] !== shape.$bitmapBuffer
        || refs[2] !== ownMatrix
        || refs[3] !== ownColor
        || refs[4] !== cacheMatrix
        || refs[5] !== shape.uniqueKey
        || refs[6] !== shape.cacheKey
        || refs[7] !== shape.$blendMode
        || refs[8] !== shape.scale9Grid
        || shape.$filters
        || shape.placeObject !== null
        || shape.placeId !== -1
    ) {
        return $INPUT_DIFFERENT;
    }

    if (matrix[0] !== input[0] || matrix[1] !== input[1]
        || matrix[2] !== input[2] || matrix[3] !== input[3]
        || color_transform[0] !== input[6]  || color_transform[1] !== input[7]
        || color_transform[2] !== input[8]  || color_transform[3] !== input[9]
        || color_transform[4] !== input[10] || color_transform[5] !== input[11]
        || color_transform[6] !== input[12] || color_transform[7] !== input[13]
        || graphics.xMin !== input[28]
        || graphics.yMin !== input[29]
        || graphics.xMax !== input[30]
        || graphics.yMax !== input[31]
        || +graphics.isDrawable !== input[32]
        || renderer_width  !== input[33]
        || renderer_height !== input[34]
        || stage.rendererScale !== input[35]
    ) {
        return $INPUT_DIFFERENT;
    }

    let moved = matrix[4] !== input[4] || matrix[5] !== input[5];

    if (ownMatrix) {
        const rawData = ownMatrix.rawData;
        if (rawData[0] !== input[14] || rawData[1] !== input[15]
            || rawData[2] !== input[16] || rawData[3] !== input[17]
        ) {
            return $INPUT_DIFFERENT;
        }
        moved = moved || rawData[4] !== input[18] || rawData[5] !== input[19];
    }

    if (ownColor) {
        const rawData = ownColor.rawData;
        if (rawData[0] !== input[20] || rawData[1] !== input[21]
            || rawData[2] !== input[22] || rawData[3] !== input[23]
            || rawData[4] !== input[24] || rawData[5] !== input[25]
            || rawData[6] !== input[26] || rawData[7] !== input[27]
        ) {
            return $INPUT_DIFFERENT;
        }
    }

    if (cacheMatrix) {
        const rawData = cacheMatrix.rawData;
        if (rawData[0] !== input[36] || rawData[1] !== input[37]
            || rawData[2] !== input[38] || rawData[3] !== input[39]
        ) {
            return $INPUT_DIFFERENT;
        }
    }

    return moved ? $INPUT_MOVED : $INPUT_SAME;
};
