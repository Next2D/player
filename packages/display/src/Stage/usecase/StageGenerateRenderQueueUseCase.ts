import type { DisplayObject } from "../../DisplayObject";
import type { DisplayObjectContainer } from "../../DisplayObjectContainer";
import type { Shape } from "../../Shape";
import type { ShapeBatch } from "../../ShapeBatch";
import type { Video } from "@next2d/media";
import type { TextField } from "@next2d/text";
import { $cacheIdRegistry } from "@next2d/cache";
import { renderQueue } from "@next2d/render-queue";
import { stage } from "../../Stage";
import { execute as displayObjectContainerGenerateRenderQueueUseCase } from "../../DisplayObjectContainer/usecase/DisplayObjectContainerGenerateRenderQueueUseCase";
import { execute as shapeGenerateRenderQueueUseCase } from "../../Shape/usecase/ShapeGenerateRenderQueueUseCase";
import { execute as shapeBatchGenerateRenderQueueUseCase } from "../../ShapeBatch/usecase/ShapeBatchGenerateRenderQueueUseCase";
import { execute as videoGenerateRenderQueueUseCase } from "../../Video/usecase/VideoGenerateRenderQueueUseCase";
import { execute as textFieldGenerateRenderQueueUseCase } from "../../TextField/usecase/TextFieldGenerateRenderQueueUseCase";
import {
    $renderRecordState,
    $changeFrame
} from "../../DisplayObjectUtil";

/**
 * @description renderer workerに渡す描画データを生成
 *              Generate rendering data to be passed to the renderer worker
 *
 * @param  {D} display_object
 * @param  {ImageBitmap[]} image_bitmaps
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @return {void}
 * @method
 * @protected
 */
export const execute = <D extends DisplayObject> (
    display_object: D,
    image_bitmaps: ImageBitmap[],
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number
): void => {

    renderQueue.push1(stage.backgroundColor);

    // キャッシュを使う Shape の一覧は、回ごとに空から始める
    // The list of cache-hit shapes starts empty for each pass
    $renderRecordState.hitShapes.length = 0;
    $renderRecordState.assigned.length  = 0;

    // 作り終えるまで画像の中身は変わらないので、同じ配列は 1 回だけ調べる
    // Image contents cannot change until generation ends, so each array is checked only once
    $cacheIdRegistry.beginPass();

    switch (true) {

        case display_object.isContainerEnabled: // 0x00
            displayObjectContainerGenerateRenderQueueUseCase(
                display_object as unknown as DisplayObjectContainer,
                image_bitmaps,
                matrix,
                color_transform,
                renderer_width,
                renderer_height
            );
            break;

        case display_object.isShape: // 0x01
            shapeGenerateRenderQueueUseCase(
                display_object as unknown as Shape,
                matrix,
                color_transform,
                renderer_width,
                renderer_height
            );
            break;

        case display_object.isText: // 0x02
            textFieldGenerateRenderQueueUseCase(
                display_object as unknown as TextField,
                matrix,
                color_transform,
                renderer_width,
                renderer_height
            );
            break;

        case display_object.isVideo: // 0x03
            videoGenerateRenderQueueUseCase(
                display_object as unknown as Video,
                image_bitmaps,
                matrix,
                color_transform,
                renderer_width,
                renderer_height
            );
            break;

        case display_object.isShapeBatch: // 0x00
            shapeBatchGenerateRenderQueueUseCase(
                display_object as unknown as ShapeBatch,
                matrix,
                color_transform,
                renderer_width,
                renderer_height
            );
            break;

        default:
            break;

    }

    $cacheIdRegistry.endPass();

    display_object.changed = false;

    // 作り終えたら回を進める。描画の途中や前に付いた印は、もう上への伝搬を止めない
    // （作る途中で印を消された親や、読み飛ばされて印が残った中身があるため）
    // Advance the pass count when done. Marks set before or during this pass no longer stop
    // the upward propagation, because generation cleared some parents and skipped some subtrees.
    $changeFrame.value++;
};