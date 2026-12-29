import type { Shape } from "../../Shape";
import type { Graphics } from "../../Graphics";
import { execute as shapeGetRenderBoundsService } from "./ShapeGetRenderBoundsService";
import { execute as displayObjectCalcBoundsMatrixService } from "../../DisplayObject/service/DisplayObjectCalcBoundsMatrixService";

/**
 * @type {Float32Array}
 * @private
 */
const $position: Float32Array = new Float32Array(6);

/**
 * @type {Float32Array}
 * @private
 */
const $bounds: Float32Array = new Float32Array(4);

/**
 * @description 位置だけが変わった図形の、覚えた描画データの位置と範囲を書き換える。
 *              画面の外に出たときは何も変えずに false を返す。計算は、作り直すときと同じ式で行う。
 *              Updates the position and bounds of the stored render record of a shape that only moved.
 *              Returns false without changes when it is outside the screen.
 *              Uses the same formulas as generating the record again.
 *
 * @param  {Shape} shape
 * @param  {Graphics} graphics
 * @param  {Float32Array} matrix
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
    renderer_width: number,
    renderer_height: number
): boolean => {

    const record  = shape.$renderRecord as Float32Array;
    const rawData = shape.$matrix ? shape.$matrix.rawData : null;

    // 2〜5 は cacheAsBitmap の倍率をかけた後の値で、範囲の計算にもこれを使う
    // Elements 2 to 5 already include the cacheAsBitmap scale, as the bounds need
    $position[0] = record[2];
    $position[1] = record[3];
    $position[2] = record[4];
    $position[3] = record[5];
    $position[4] = rawData
        ? matrix[0] * rawData[4] + matrix[2] * rawData[5] + matrix[4]
        : matrix[4];
    $position[5] = rawData
        ? matrix[1] * rawData[4] + matrix[3] * rawData[5] + matrix[5]
        : matrix[5];

    const renderBounds = graphics.$hasStroke
        ? shapeGetRenderBoundsService(shape, false)
        : null;
    if (renderBounds) {
        displayObjectCalcBoundsMatrixService(
            renderBounds[0], renderBounds[1], renderBounds[2], renderBounds[3],
            $position, $bounds
        );
    } else {
        displayObjectCalcBoundsMatrixService(
            graphics.xMin, graphics.yMin, graphics.xMax, graphics.yMax,
            $position, $bounds
        );
    }

    const xMin = $bounds[0];
    const yMin = $bounds[1];
    const width  = Math.ceil(Math.abs($bounds[2] - xMin));
    const height = Math.ceil(Math.abs($bounds[3] - yMin));

    // 描かないもの・数値でないものは、作り直す側に任せる
    // Leave anything not drawn, or not a number, to the full generation
    if (!(width > 0 && height > 0 && width < Infinity && height < Infinity
        && xMin + width >= 0 && yMin + height >= 0
        && xMin <= renderer_width && yMin <= renderer_height
    )) {
        return false;
    }

    record[6]  = $position[4];
    record[7]  = $position[5];
    record[16] = xMin;
    record[17] = yMin;
    record[18] = $bounds[2];
    record[19] = $bounds[3];

    const input = shape.$renderRecordInput as Float64Array;
    input[4] = matrix[4];
    input[5] = matrix[5];
    if (rawData) {
        input[18] = rawData[4];
        input[19] = rawData[5];
    }

    return true;
};
