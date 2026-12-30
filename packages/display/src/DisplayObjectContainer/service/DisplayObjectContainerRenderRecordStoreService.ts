import type { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { renderQueue } from "@next2d/render-queue";
import { execute as displayObjectContainerRenderRecordIsSameInputService } from "./DisplayObjectContainerRenderRecordIsSameInputService";
import { execute as displayObjectContainerRenderRecordStoreInputService } from "./DisplayObjectContainerRenderRecordStoreInputService";
import {
    $renderRecordState,
    $RENDER_RECORD_BACKOFF,
    $RENDER_RECORD_ID_LIMIT
} from "../../DisplayObjectUtil";

/**
 * @description 中身が変わっていない入れ物の描画データを作り終えたあとに、使い回せるなら中身ごと覚えます。
 *              入力が 2 回続けて同じだったときだけ覚え、変わったときはしばらく覚え直しません。
 *              フィルター・マスク・ビットマップキャッシュ・合成・タイムライン配置の入れ物と、
 *              中に使い回せないもの（動画、作り直した Shape や文字など）がある入れ物は覚えず、
 *              親にも覚えさせません。
 *
 *              After generating an unchanged container, stores its whole render record when it can be reused.
 *              It is stored only when the inputs were the same twice in a row, and after a change it waits
 *              a while before trying again. A container with filters, a mask, cacheAsBitmap, a blend mode
 *              or a timeline placement, or with something that cannot be reused inside (video, a Shape or
 *              text whose cache was regenerated and so on), is not stored, and neither is its parent.
 *
 * @param  {DisplayObjectContainer} display_object_container
 * @param  {number} record_start      描画データの始まりの位置 / start offset of the record
 * @param  {number} block_before      作る前の $renderRecordState.block / $renderRecordState.block before generating
 * @param  {number} hit_shapes_start  作る前の $renderRecordState.hitShapes の長さ / length of $renderRecordState.hitShapes before generating
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @param  {boolean} in_filter_layer
 * @param  {number} [assigned_start]
 * @return {void}
 * @method
 * @protected
 */
export const execute = <P extends DisplayObjectContainer>(
    display_object_container: P,
    record_start: number,
    block_before: number,
    hit_shapes_start: number,
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number,
    in_filter_layer: boolean,
    assigned_start: number = $renderRecordState.assigned.length
): void => {

    display_object_container.$renderRecordValid   = false;
    display_object_container.$renderRecordBlocked = false;

    // 使い回せない入れ物は、親にも使い回させない
    // A container that cannot be reused keeps its parent from being reused too
    const blendMode = display_object_container.$blendMode;
    if (display_object_container.$filters
        || display_object_container.cacheAsBitmap
        || display_object_container.mask
        || blendMode && blendMode !== "normal"
        || display_object_container.placeObject !== null
        || display_object_container.placeId !== -1
    ) {
        $renderRecordState.block++;
        display_object_container.$renderRecordBlocked = true;
        return ;
    }

    // 中に使い回せないものがあった
    // Something inside cannot be reused
    if ($renderRecordState.block !== block_before) {
        display_object_container.$renderRecordBlocked = true;
        return ;
    }

    if (display_object_container.$renderRecordStale
        || !displayObjectContainerRenderRecordIsSameInputService(
            display_object_container, matrix, color_transform,
            renderer_width, renderer_height, in_filter_layer
        )
    ) {
        if (display_object_container.$renderRecordInput) {
            display_object_container.$renderRecordSkip = $RENDER_RECORD_BACKOFF;
        }
        display_object_container.$renderRecordStale = false;
        displayObjectContainerRenderRecordStoreInputService(
            display_object_container, matrix, color_transform,
            renderer_width, renderer_height, in_filter_layer
        );
        return ;
    }

    // 配列は、足りないときだけ作り直す
    // The array is reallocated only when it is too small
    const length = renderQueue.offset - record_start;
    let record = display_object_container.$renderRecord;
    if (!record || record.length < length) {
        record = display_object_container.$renderRecord = new Float32Array(length);
    }
    record.set(renderQueue.buffer.subarray(record_start, renderQueue.offset));
    display_object_container.$renderRecordLength = length;
    display_object_container.$renderRecordId = $renderRecordState.id = ($renderRecordState.id + 1) % $RENDER_RECORD_ID_LIMIT;

    // 写すときにキャッシュが残っているか調べるため、中の Shape を覚える
    // Keep the Shapes inside, to check that their caches remain when copying
    const hitShapes = $renderRecordState.hitShapes;
    const shapes = display_object_container.$renderRecordShapes
        || (display_object_container.$renderRecordShapes = []);
    shapes.length = 0;
    for (let idx = hit_shapes_start; idx < hitShapes.length; ++idx) {
        shapes.push(hitShapes[idx]);
    }

    // 外から渡された Matrix / ColorTransform は、直接書き換えられても通知が無いので、値の控えを取る
    // Matrices and color transforms given from outside can be written to without notice, so copy their values
    const assigned = $renderRecordState.assigned;
    if (assigned.length > assigned_start) {
        const objects = display_object_container.$renderRecordAssigned = assigned.slice(assigned_start);
        const values: number[] = display_object_container.$renderRecordAssignedInput = [];
        for (let idx = 0; idx < objects.length; ++idx) {
            const matrixData = objects[idx].$matrix?.rawData;
            for (let i = 0; i < 6; ++i) {
                values.push(matrixData ? matrixData[i] : 0);
            }
            const colorData = objects[idx].$colorTransform?.rawData;
            for (let i = 0; i < 8; ++i) {
                values.push(colorData ? colorData[i] : 0);
            }
        }
    } else {
        display_object_container.$renderRecordAssigned = null;
        display_object_container.$renderRecordAssignedInput = null;
    }

    display_object_container.$renderRecordValid = true;
};
