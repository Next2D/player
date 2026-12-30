import type { Shape } from "../../Shape";
import { Matrix } from "@next2d/geom";
import { renderQueue } from "@next2d/render-queue";
import { $RENDERER_SHAPE_TYPE } from "../../DisplayObjectUtil";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";

/**
 * @description renderer workerに渡すShapeのマスク描画データを生成
 *              Generate mask drawing data of Shape to pass to renderer worker
 *
 * @param  {Shape} shape
 * @param  {Float32Array} matrix
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    shape: Shape,
    matrix: Float32Array
): void => {

    // transformed matrix(tMatrix)
    const rawMatrix = displayObjectGetRawMatrixUseCase(shape);
    const tMatrix = rawMatrix
        ? Matrix.multiply(matrix, rawMatrix)
        : matrix;

    if (tMatrix !== matrix) {
        Matrix.release(tMatrix);
    }

    // マスクには 9 分割を使わない (全体をそのまま拡大縮小する)。印だけを立てると、受け手が
    // 9 分割の値を 24 個読み、後ろの描画データがすべてずれる
    // scale9Grid is not applied to masks (the whole shape is scaled as is). Setting only the flag makes the
    // receiver read 24 grid values and shifts all of the following data
    const buffer = shape.graphics.buffer;
    renderQueue.push9(
        $RENDERER_SHAPE_TYPE,
        tMatrix[0], tMatrix[1], tMatrix[2], tMatrix[3], tMatrix[4], tMatrix[5],
        0, buffer.length
    );
    renderQueue.set(buffer);
};