import type { IPlayerHitObject } from "../../interface/IPlayerHitObject";
import type { ShapeBatch } from "../../ShapeBatch";
import { Matrix } from "@next2d/geom";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { execute as graphicsHitTestService } from "../../Graphics/service/GraphicsHitTestService";

/**
 * @description ShapeBatch のヒット判定。表示中の画像を、手前 (後から足したもの) から順に、
 *              その画像の描画命令で判定します。
 *              Hit test of a ShapeBatch. Tests the visible images from the front (the last added first),
 *              using each image's drawing commands.
 *
 * @param  {ShapeBatch} shape_batch
 * @param  {CanvasRenderingContext2D} hit_context
 * @param  {Float32Array} matrix
 * @param  {IPlayerHitObject} hit_object
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = (
    shape_batch: ShapeBatch,
    hit_context: CanvasRenderingContext2D,
    matrix: Float32Array,
    hit_object: IPlayerHitObject
): boolean => {

    const rawMatrix = displayObjectGetRawMatrixUseCase(shape_batch);
    const tMatrix = rawMatrix
        ? Matrix.multiply(matrix, rawMatrix)
        : matrix;

    const p0 = tMatrix[0], p1 = tMatrix[1], p2 = tMatrix[2];
    const p3 = tMatrix[3], p4 = tMatrix[4], p5 = tMatrix[5];

    const sources = shape_batch.$sources;
    const matrices = shape_batch.$matrices;
    const sourceIndexes = shape_batch.$sourceIndexes;
    const visibles = shape_batch.$visibles;

    let hit = false;
    for (let index = shape_batch.$count - 1; index > -1; --index) {

        const source = sources[sourceIndexes[index]];
        if (!visibles[index] || !source) {
            continue;
        }

        const graphics = source.graphics;
        const commands = graphics.buffer;
        const bitmap = source.bitmap;
        if (bitmap ? !bitmap.length : !commands.length) {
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

        // ポインタを画像の座標へ戻し、範囲の外なら描画命令の再生を省く
        // Map the pointer into the image's coordinates and skip replaying commands outside its bounds
        const det = a * d - b * c;
        if (!det) {
            continue;
        }
        const dx = hit_object.x - tx;
        const dy = hit_object.y - ty;
        const localX = (d * dx - c * dy) / det;
        const localY = (a * dy - b * dx) / det;
        if (localX < graphics.xMin || localX > graphics.xMax
            || localY < graphics.yMin || localY > graphics.yMax
        ) {
            continue;
        }

        // 画素の元は、Shape の画像と同じく範囲 (0, 0)-(幅, 高さ) の中なら当たり
        // A pixel source hits inside its bounds (0, 0)-(width, height), the same as a Shape image
        if (bitmap) {
            hit = true;
            break;
        }

        hit_context.beginPath();
        hit_context.setTransform(a, b, c, d, tx, ty);
        if (graphicsHitTestService(hit_context, commands, hit_object)) {
            hit = true;
            break;
        }
    }

    if (tMatrix !== matrix) {
        Matrix.release(tMatrix);
    }

    return hit;
};
