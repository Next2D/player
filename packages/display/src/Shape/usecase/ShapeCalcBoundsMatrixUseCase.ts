import type { Shape } from "../../Shape";
import { Matrix } from "@next2d/geom";
import { execute as displayObjectCalcBoundsMatrixService } from "../../DisplayObject/service/DisplayObjectCalcBoundsMatrixService";
import { execute as shapeGetRawBoundsService } from "../service/ShapeGetRawBoundsService";
import { execute as shapeGetRenderBoundsService } from "../service/ShapeGetRenderBoundsService";
import { execute as shapeIsGridEnabledService } from "../service/ShapeIsGridEnabledService";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import {
    $poolBoundsArray,
    $getFloat32Array6,
    $poolFloat32Array6
} from "../../DisplayObjectUtil";

/**
 * @description Shapeの描画範囲を計算します。
 *              Calculate the drawing area of Shape.
 *
 * @param  {Shape} shape
 * @param  {Float32Array | null} [matrix=null]
 * @param  {boolean} [is_render=false] true なら、線のはみ出しを含む描画用の範囲を使う
 *                                     / true uses the render bounds, including what strokes add outside
 * @return {number[]}
 * @method
 * @protected
 */
export const execute = (
    shape: Shape,
    matrix: Float32Array | null = null,
    is_render: boolean = false
): Float32Array =>
{
    const rawBounds = shapeGetRawBoundsService(shape);

    let rawMatrix = displayObjectGetRawMatrixUseCase(shape);

    if (is_render) {
        const renderBounds = shapeGetRenderBoundsService(
            shape, shapeIsGridEnabledService(shape, rawMatrix)
        );
        if (renderBounds) {
            rawBounds.set(renderBounds);
        }
    }

    // cacheAsBitmap倍率をrawMatrixに適用
    const cacheMatrix = shape.cacheAsBitmap;
    let scaledMatrix: Float32Array | null = null;
    if (cacheMatrix) {
        const m = cacheMatrix.rawData;
        const csx = Math.sqrt(m[0] * m[0] + m[1] * m[1]);
        const csy = Math.sqrt(m[2] * m[2] + m[3] * m[3]);
        if (rawMatrix) {
            scaledMatrix = $getFloat32Array6(
                rawMatrix[0] * csx, rawMatrix[1] * csx,
                rawMatrix[2] * csy, rawMatrix[3] * csy,
                rawMatrix[4], rawMatrix[5]
            );
        } else {
            scaledMatrix = $getFloat32Array6(csx, 0, 0, csy, 0, 0);
        }
        rawMatrix = scaledMatrix;
    }

    if (!rawMatrix) {
        if (matrix) {
            const calcBounds = displayObjectCalcBoundsMatrixService(
                rawBounds[0], rawBounds[1],
                rawBounds[2], rawBounds[3],
                matrix
            );
            $poolBoundsArray(rawBounds);

            return calcBounds;
        }

        return rawBounds;
    }

    // 親の行列と掛け合わせた行列は、ここでだけ使う (すぐにプールへ返す)
    const multiplied: Float32Array | null = matrix
        ? Matrix.multiply(matrix, rawMatrix)
        : null;

    const calcBounds = displayObjectCalcBoundsMatrixService(
        rawBounds[0], rawBounds[1],
        rawBounds[2], rawBounds[3],
        multiplied || rawMatrix
    );

    if (multiplied) {
        Matrix.release(multiplied);
    }

    if (scaledMatrix) {
        $poolFloat32Array6(scaledMatrix);
    }
    $poolBoundsArray(rawBounds);

    return calcBounds;
};