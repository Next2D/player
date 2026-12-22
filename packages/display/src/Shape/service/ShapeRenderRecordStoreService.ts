import type { Shape } from "../../Shape";
import { renderQueue } from "@next2d/render-queue";

/**
 * @description いま作った描画データ（record_start から現在の位置まで）を覚えます。
 *              長さが変わらなければ、前の配列を使い回します。
 *
 *              Stores the render record just generated (from record_start to the current offset).
 *              The previous array is reused when the length is unchanged.
 *
 * @param  {Shape} shape
 * @param  {number} record_start
 * @return {void}
 * @method
 * @protected
 */
export const execute = (shape: Shape, record_start: number): void =>
{
    const length = renderQueue.offset - record_start;

    let record = shape.$renderRecord;
    if (!record || record.length !== length) {
        record = shape.$renderRecord = new Float32Array(length);
    }

    record.set(renderQueue.buffer.subarray(record_start, renderQueue.offset));
};
