import {
    $isInstanceRecording,
    $cancelInstanceRecording
} from "@next2d/render-queue";
import { $context } from "../../RendererUtil";
import {
    $getInstanceRecord,
    $setInstanceRecord
} from "../service/DisplayObjectContainerInstanceRecordService";

/**
 * @description 中身が前と同じ入れ物を描画します。番号が同じなら、描画データは前とまったく同じです。
 *              最初の 1 回は普通に描きながらインスタンスを覚え、次からは覚えたものを写して読み飛ばします。
 *              Draws a container whose content is the same as before. The same id means exactly the same data.
 *              The first time it is drawn as usual while recording the instances; after that the recorded
 *              ones are appended and the data is skipped.
 *
 * @param  {Float32Array} render_queue
 * @param  {number} index
 * @param  {ImageBitmap[] | null} image_bitmaps
 * @param  {Function} container_render_use_case
 * @return {number}
 * @method
 * @protected
 */
export const execute = (
    render_queue: Float32Array,
    index: number,
    image_bitmaps: ImageBitmap[] | null,
    container_render_use_case: (
        render_queue: Float32Array,
        index: number,
        image_bitmaps: ImageBitmap[] | null
    ) => number
): number => {

    const id     = render_queue[index++];
    const length = render_queue[index++];
    const end    = index + length;

    const record = $getInstanceRecord(id);
    if (record && $context.drawInstanceRecord(record)) {
        return end;
    }

    // 中身は「描く印 1、種類 0 (入れ物)」から始まる
    // The data starts with 1 (visible) and type 0 (container)
    index += 2;

    // 外側の入れ物を覚えている途中か、使い回せないと分かっているものは、普通に描く
    // Draw as usual while an outer container is being recorded, or when it is known not to be reusable
    if (record === null || $isInstanceRecording()) {
        container_render_use_case(render_queue, index, image_bitmaps);
        return end;
    }

    $context.beginInstanceRecord();
    try {
        container_render_use_case(render_queue, index, image_bitmaps);
        $setInstanceRecord(id, $context.endInstanceRecord());
    } finally {
        $cancelInstanceRecording();
    }
    return end;
};
