import type { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { Matrix } from "@next2d/geom";
import { renderQueue } from "@next2d/render-queue";
import { $RENDERER_CONTAINER_TYPE } from "../../DisplayObjectUtil";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { execute as shapeGenerateClipQueueUseCase } from "../../Shape/usecase/ShapeGenerateClipQueueUseCase";

/**
 * @description renderer workerに渡すDisplayObjectContainerのマスク描画データを生成
 *              Generate mask drawing data of DisplayObjectContainer to pass to renderer
 *
 * @param  {DisplayObjectContainer} display_object_container
 * @param  {Float32Array} matrix
 * @return {void}
 * @method
 * @protected
 */
export const execute = <P extends DisplayObjectContainer>(
    display_object_container: P,
    matrix: Float32Array
): void => {

    // transformed matrix(tMatrix)
    const rawMatrix = displayObjectGetRawMatrixUseCase(display_object_container);
    const tMatrix = rawMatrix
        ? Matrix.multiply(matrix, rawMatrix)
        : matrix;

    const children = display_object_container.children;
    renderQueue.push2($RENDERER_CONTAINER_TYPE, 0);

    // 受け手は、ここに書いた数だけ読む。マスクにできないものは積まないので、積んだ数を後から書く
    // The receiver reads as many entries as written here. Objects that cannot be a mask are not pushed,
    // so the number actually pushed is written afterwards
    const lengthOffset = renderQueue.offset - 1;
    let length = 0;

    for (let idx = 0; idx < children.length; idx++) {

        const child = children[idx];
        if (!child) {
            continue;
        }

        // mask instance
        if (child.isMask) {
            continue;
        }

        switch (true) {

            case child.isContainerEnabled:
                execute(child, tMatrix);
                length++;
                break;

            case child.isShape:
                shapeGenerateClipQueueUseCase(child, tMatrix);
                length++;
                break;

            // text, videoはマスク対象外
            default:
                break;

        }
    }

    renderQueue.buffer[lengthOffset] = length;

    if (tMatrix !== matrix) {
        Matrix.release(tMatrix);
    }
};