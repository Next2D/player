import type { Shape } from "../../Shape";
import { execute as displayObjectCalcBoundsMatrixService } from "../../DisplayObject/service/DisplayObjectCalcBoundsMatrixService";
import { execute as shapeGetRenderBoundsService } from "../service/ShapeGetRenderBoundsService";
import { execute as shapeIsGridEnabledService } from "../service/ShapeIsGridEnabledService";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { $getBoundsArray } from "../../DisplayObjectUtil";

/**
 * @description 計算の途中の範囲。表示物の数だけ毎フレーム呼ばれるので、プールの出し入れを省く。
 *              32bit に丸めた値で計算を続けるため、型付き配列のまま使う
 *              Bounds used during the calculation. This runs for every object each frame, so the pool is avoided.
 *              A typed array keeps the calculation going with values rounded to 32 bits
 *
 * @type {Float32Array}
 * @private
 */
const $rawBounds: Float32Array = new Float32Array(4);

/**
 * @description 計算の途中の行列
 *              Matrix used during the calculation
 *
 * @type {Float32Array}
 * @private
 */
const $matrix: Float32Array = new Float32Array(6);

/**
 * @description Shapeの描画範囲を計算します。
 *              Calculate the drawing area of Shape.
 *
 * @param  {Shape} shape
 * @param  {Float32Array | null} [matrix=null]
 * @param  {boolean} [is_render=false] true なら、線のはみ出しを含む描画用の範囲を使う
 *                                     / true uses the render bounds, including what strokes add outside
 * @param  {Float32Array} [output] 呼び出し元所有の出力先 / Caller-owned output
 * @return {Float32Array}
 * @method
 * @protected
 */
export const execute = (
    shape: Shape,
    matrix: Float32Array | null = null,
    is_render: boolean = false,
    output?: Float32Array
): Float32Array =>
{
    const graphics  = shape.graphics;
    const rawMatrix = displayObjectGetRawMatrixUseCase(shape);

    const renderBounds = is_render && graphics.$hasStroke
        ? shapeGetRenderBoundsService(shape, shapeIsGridEnabledService(shape, rawMatrix))
        : null;
    if (renderBounds) {
        $rawBounds.set(renderBounds);
    } else {
        $rawBounds[0] = graphics.xMin;
        $rawBounds[1] = graphics.yMin;
        $rawBounds[2] = graphics.xMax;
        $rawBounds[3] = graphics.yMax;
    }

    let tMatrix = rawMatrix;

    // cacheAsBitmap倍率をrawMatrixに適用
    const cacheMatrix = shape.cacheAsBitmap;
    if (cacheMatrix) {
        const m = cacheMatrix.rawData;
        const csx = Math.sqrt(m[0] * m[0] + m[1] * m[1]);
        const csy = Math.sqrt(m[2] * m[2] + m[3] * m[3]);
        $matrix[0] = rawMatrix ? rawMatrix[0] * csx : csx;
        $matrix[1] = rawMatrix ? rawMatrix[1] * csx : 0;
        $matrix[2] = rawMatrix ? rawMatrix[2] * csy : 0;
        $matrix[3] = rawMatrix ? rawMatrix[3] * csy : csy;
        $matrix[4] = rawMatrix ? rawMatrix[4] : 0;
        $matrix[5] = rawMatrix ? rawMatrix[5] : 0;
        tMatrix = $matrix;
    }

    if (matrix) {
        if (tMatrix) {
            // Matrix.multiply(matrix, tMatrix) と同じ
            // Same as Matrix.multiply(matrix, tMatrix)
            const a0 = matrix[0], a1 = matrix[1], a2 = matrix[2], a3 = matrix[3];
            const b0 = tMatrix[0], b1 = tMatrix[1], b2 = tMatrix[2], b3 = tMatrix[3], b4 = tMatrix[4], b5 = tMatrix[5];
            $matrix[0] = a0 * b0 + a2 * b1;
            $matrix[1] = a1 * b0 + a3 * b1;
            $matrix[2] = a0 * b2 + a2 * b3;
            $matrix[3] = a1 * b2 + a3 * b3;
            $matrix[4] = a0 * b4 + a2 * b5 + matrix[4];
            $matrix[5] = a1 * b4 + a3 * b5 + matrix[5];
            tMatrix = $matrix;
        } else {
            tMatrix = matrix;
        }
    }

    if (tMatrix) {
        return displayObjectCalcBoundsMatrixService(
            $rawBounds[0], $rawBounds[1], $rawBounds[2], $rawBounds[3],
            tMatrix, output
        );
    }

    if (output) {
        output.set($rawBounds);
        return output;
    }
    return $getBoundsArray($rawBounds[0], $rawBounds[1], $rawBounds[2], $rawBounds[3]);
};
