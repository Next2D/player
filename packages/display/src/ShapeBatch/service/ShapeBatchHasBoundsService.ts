import type { ShapeBatch } from "../../ShapeBatch";

/**
 * @description 大きさのある画像を、表示中のものとして 1 つでも持つかを返します。
 *              持たないときは範囲が無いので、入れ物の範囲の計算に含めません（含めると原点まで広がる）。
 *              Returns whether at least one visible image has a size. Without one there are no bounds, so
 *              the batch is left out of its container's bounds (including it would stretch them to the origin).
 *
 * @param  {ShapeBatch} shape_batch
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = (shape_batch: ShapeBatch): boolean =>
{
    for (let index = 0; index < shape_batch.$count; ++index) {

        const source = shape_batch.$sources[shape_batch.$sourceIndexes[index]];
        if (!shape_batch.$visibles[index] || !source) {
            continue;
        }

        const graphics = source.graphics;
        if (graphics.xMax >= graphics.xMin && graphics.yMax >= graphics.yMin) {
            return true;
        }
    }
    return false;
};
