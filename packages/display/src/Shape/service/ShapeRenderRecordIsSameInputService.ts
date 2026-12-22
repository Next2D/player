import type { Shape } from "../../Shape";
import type { Graphics } from "../../Graphics";
import { stage } from "../../Stage";

/**
 * @description 覚えた描画データを作ったときと、入力がすべて同じかを返却します。
 *              描画データを変える入力は、参照（Graphics、行列、色、キャッシュのキーなど）と、
 *              値（親から渡された行列と色、自身の行列と色、図形の範囲、描画先の大きさ）です。
 *              フィルター・タイムライン配置のものは、使い回さないので false を返します。
 *
 *              Returns whether every input equals the one the stored render record was made with.
 *              The inputs are references (Graphics, matrix, color, cache keys and so on) and values
 *              (the matrix and color from the parent, its own matrix and color, the shape bounds,
 *              and the renderer size). Shapes with filters or placed by a timeline are never reused.
 *
 * @param  {Shape} shape
 * @param  {Graphics} graphics
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @return {boolean}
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
): boolean => {

    const refs  = shape.$renderRecordRefs;
    const input = shape.$renderRecordInput;
    if (!refs || !input) {
        return false;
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
        return false;
    }

    for (let idx = 0; idx < 6; ++idx) {
        if (matrix[idx] !== input[idx]) {
            return false;
        }
    }
    for (let idx = 0; idx < 8; ++idx) {
        if (color_transform[idx] !== input[6 + idx]) {
            return false;
        }
    }

    if (ownMatrix) {
        const rawData = ownMatrix.rawData;
        for (let idx = 0; idx < 6; ++idx) {
            if (rawData[idx] !== input[14 + idx]) {
                return false;
            }
        }
    }

    if (ownColor) {
        const rawData = ownColor.rawData;
        for (let idx = 0; idx < 8; ++idx) {
            if (rawData[idx] !== input[20 + idx]) {
                return false;
            }
        }
    }

    if (graphics.xMin !== input[28]
        || graphics.yMin !== input[29]
        || graphics.xMax !== input[30]
        || graphics.yMax !== input[31]
        || +graphics.isDrawable !== input[32]
        || renderer_width  !== input[33]
        || renderer_height !== input[34]
        || stage.rendererScale !== input[35]
    ) {
        return false;
    }

    if (cacheMatrix) {
        const rawData = cacheMatrix.rawData;
        for (let idx = 0; idx < 4; ++idx) {
            if (rawData[idx] !== input[36 + idx]) {
                return false;
            }
        }
    }

    return true;
};
