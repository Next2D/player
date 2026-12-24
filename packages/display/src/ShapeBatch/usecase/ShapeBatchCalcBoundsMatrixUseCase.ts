import type { ShapeBatch } from "../../ShapeBatch";
import { Matrix } from "@next2d/geom";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { $getBoundsArray } from "../../DisplayObjectUtil";

/**
 * @description ShapeBatch の表示中の画像を合わせた範囲を返します。
 *              matrix を渡すと、ShapeBatch 自身の行列に続けてそれを掛けた座標で返します。
 *              use_own_matrix が false なら、ShapeBatch 自身の行列を掛けません (自分の座標での範囲)。
 *              Returns the bounds of the visible images of a ShapeBatch combined.
 *              When matrix is given, the coordinates are transformed by the ShapeBatch's own matrix and
 *              then by it. When use_own_matrix is false, the own matrix is not applied (local bounds).
 *
 * @param  {ShapeBatch} shape_batch
 * @param  {Float32Array | null} [matrix=null]
 * @param  {boolean} [use_own_matrix=true]
 * @return {Float32Array}
 * @method
 * @public
 */
export const execute = (
    shape_batch: ShapeBatch,
    matrix: Float32Array | null = null,
    use_own_matrix: boolean = true
): Float32Array => {

    const rawMatrix = use_own_matrix ? displayObjectGetRawMatrixUseCase(shape_batch) : null;
    const multiplied = rawMatrix && matrix
        ? Matrix.multiply(matrix, rawMatrix)
        : null;
    const tMatrix = multiplied || rawMatrix || matrix;

    const p0 = tMatrix ? tMatrix[0] : 1, p1 = tMatrix ? tMatrix[1] : 0, p2 = tMatrix ? tMatrix[2] : 0;
    const p3 = tMatrix ? tMatrix[3] : 1, p4 = tMatrix ? tMatrix[4] : 0, p5 = tMatrix ? tMatrix[5] : 0;

    const sources = shape_batch.$sources;
    const matrices = shape_batch.$matrices;
    const sourceIndexes = shape_batch.$sourceIndexes;
    const visibles = shape_batch.$visibles;

    const no = Number.MAX_VALUE;
    let xMin = no, yMin = no, xMax = -no, yMax = -no;
    for (let index = 0; index < shape_batch.$count; index++) {

        const source = sources[sourceIndexes[index]];
        if (!visibles[index] || !source) {
            continue;
        }

        const graphics = source.graphics;
        const gxMin = graphics.xMin, gyMin = graphics.yMin;
        const gxMax = graphics.xMax, gyMax = graphics.yMax;
        if (!(gxMax >= gxMin) || !(gyMax >= gyMin)) {
            continue;
        }

        const m = index * 6;
        const i0 = matrices[m    ], i1 = matrices[m + 1], i2 = matrices[m + 2];
        const i3 = matrices[m + 3], i4 = matrices[m + 4], i5 = matrices[m + 5];
        const a  = p0 * i0 + p2 * i1;
        const b  = p1 * i0 + p3 * i1;
        const c  = p0 * i2 + p2 * i3;
        const d  = p1 * i2 + p3 * i3;
        const tx = p0 * i4 + p2 * i5 + p4;
        const ty = p1 * i4 + p3 * i5 + p5;

        const xs = [
            a * gxMin + c * gyMin + tx, a * gxMax + c * gyMin + tx,
            a * gxMin + c * gyMax + tx, a * gxMax + c * gyMax + tx
        ];
        const ys = [
            b * gxMin + d * gyMin + ty, b * gxMax + d * gyMin + ty,
            b * gxMin + d * gyMax + ty, b * gxMax + d * gyMax + ty
        ];
        for (let corner = 0; corner < 4; corner++) {
            if (xs[corner] < xMin) { xMin = xs[corner] }
            if (xs[corner] > xMax) { xMax = xs[corner] }
            if (ys[corner] < yMin) { yMin = ys[corner] }
            if (ys[corner] > yMax) { yMax = ys[corner] }
        }
    }

    if (multiplied) {
        Matrix.release(multiplied);
    }

    return xMin > xMax
        ? $getBoundsArray(0, 0, 0, 0)
        : $getBoundsArray(xMin, yMin, xMax, yMax);
};
