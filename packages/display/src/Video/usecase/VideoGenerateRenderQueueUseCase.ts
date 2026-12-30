import type { Video } from "@next2d/media";
import { execute as displayObjectGetRawColorTransformUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawColorTransformUseCase";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { execute as displayObjectCalcBoundsMatrixService } from "../../DisplayObject/service/DisplayObjectCalcBoundsMatrixService";
import { execute as displayObjectBlendToNumberService } from "../../DisplayObject/service/DisplayObjectBlendToNumberService";
import { $cacheStore } from "@next2d/cache";
import { renderQueue } from "@next2d/render-queue";
import {
    $clamp,
    $RENDERER_VIDEO_TYPE,
    $poolBoundsArray,
    $getBoundsArray,
    $prepareFilterBuffers,
    $pushFilterBuffers,
    $getFilterUpdated,
    $renderRecordState
} from "../../DisplayObjectUtil";
import {
    ColorTransform,
    Matrix
} from "@next2d/geom";

/**
 * @description renderer workerに渡すVideoの描画データを生成
 *              Generate drawing data of Video to pass to renderer
 *
 * @param  {Video} video
 * @param  {ImageBitmap[]} image_bitmaps
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    video: Video,
    image_bitmaps: ImageBitmap[],
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number
): void => {

    // 動画の描画データは使い回さないので、親の入れ物にも使い回させない
    // Video records are not reused, so neither are those of its parent containers
    $renderRecordState.block++;

    if (!video.visible
        || !video.$videoElement
        || !video.$offscreenCanvas
        || !video.loaded
    ) {
        renderQueue.push1(0);
        return ;
    }

    // transformed ColorTransform(tColorTransform)
    const rawColor = displayObjectGetRawColorTransformUseCase(video);
    const tColorTransform = rawColor
        && (rawColor[0] !== 1 || rawColor[1] !== 1
            || rawColor[2] !== 1 || rawColor[3] !== 1
            || rawColor[4] !== 0 || rawColor[5] !== 0
            || rawColor[6] !== 0 || rawColor[7] !== 0)
        ? ColorTransform.multiply(color_transform, rawColor)
        : color_transform;

    const alpha = $clamp(tColorTransform[3] + tColorTransform[7] / 255, 0, 1, 0);
    if (!alpha) {
        if (tColorTransform !== color_transform) {
            ColorTransform.release(tColorTransform);
        }
        renderQueue.push1(0);
        return ;
    }

    // transformed matrix(tMatrix)
    const rawMatrix = displayObjectGetRawMatrixUseCase(video);
    const tMatrix = rawMatrix
        && (rawMatrix[0] !== 1 || rawMatrix[1] !== 0
            || rawMatrix[2] !== 0 || rawMatrix[3] !== 1
            || rawMatrix[4] !== 0 || rawMatrix[5] !== 0)
        ? Matrix.multiply(matrix, rawMatrix)
        : matrix;

    // draw text
    const bounds = displayObjectCalcBoundsMatrixService(
        0, 0, video.videoWidth, video.videoHeight,
        tMatrix
    );

    const xMin = bounds[0];
    const yMin = bounds[1];
    const xMax = bounds[2];
    const yMax = bounds[3];
    $poolBoundsArray(bounds);

    const width  = Math.ceil(Math.abs(xMax - xMin));
    const height = Math.ceil(Math.abs(yMax - yMin));
    switch (true) {

        case width === 0:
        case height === 0:
        case width === -Infinity:
        case height === -Infinity:
        case width === Infinity:
        case height === Infinity:
            if (tColorTransform !== color_transform) {
                ColorTransform.release(tColorTransform);
            }
            if (tMatrix !== matrix) {
                Matrix.release(tMatrix);
            }

            renderQueue.push1(0);
            return;

        default:
            break;

    }

    if (0 > xMin + width
        || 0 > yMin + height
        || xMin > renderer_width
        || yMin > renderer_height
    ) {
        if (tColorTransform !== color_transform) {
            ColorTransform.release(tColorTransform);
        }
        if (tMatrix !== matrix) {
            Matrix.release(tMatrix);
        }

        renderQueue.push1(0);
        return;
    }

    // キャッシュのキーはインスタンスごと (instanceId)。アセットから作った Video でも、再生位置はインスタンスごとに
    // 違うので、アセットのキーで共有すると、別のインスタンスの映像で描かれてしまう
    if (!video.uniqueKey) {
        video.uniqueKey = `${video.instanceId}`;
    }

    // rennder on
    renderQueue.pushVideoBuffer(
        1, $RENDERER_VIDEO_TYPE,
        tMatrix[0], tMatrix[1], tMatrix[2], tMatrix[3], tMatrix[4], tMatrix[5],
        tColorTransform[0], tColorTransform[1], tColorTransform[2], tColorTransform[3],
        tColorTransform[4], tColorTransform[5], tColorTransform[6], tColorTransform[7],
        xMin, yMin, xMax, yMax,
        0, 0, video.videoWidth, video.videoHeight,
        +video.uniqueKey, +video.changed,
        video.instanceId // フィルターキャッシュ用のユニークキー
    );

    if (video.$cache && !video.$cache.has(video.uniqueKey)) {
        video.$cache = null;
    }

    const cache = video.$cache
        ? video.$cache.get("0")
        : $cacheStore.get(video.uniqueKey, "0");

    if (!cache || video.changed) {

        // cache, node
        renderQueue.push2(0, +cache);

        const context = video.$context;
        if (context) {

            const x = video.videoWidth / 2;
            const y = video.videoHeight / 2;

            // 反転して転送
            context.save();
            context.translate(x, y);
            context.rotate(Math.PI);
            context.scale(-1, 1);
            context.drawImage(
                video.$videoElement, -x, -y,
                video.videoWidth, video.videoHeight
            );
            context.restore();

            image_bitmaps.push(
                video.$offscreenCanvas.transferToImageBitmap()
            );
        }

        if (!cache) {
            $cacheStore.set(video.uniqueKey, "0", true);
        }

        if (video.$cache) {
            video.$cache = null;
        }
    } else {
        if (!video.$cache) {
            video.$cache = $cacheStore.getById(video.uniqueKey);
            video.$cache.set(video.uniqueKey, true);
        }
        renderQueue.push1(1);
    }

    renderQueue.push1(
        displayObjectBlendToNumberService(video.blendMode)
    );

    if (video.filters?.length) {

        const bounds = $getBoundsArray(0, 0, 0, 0);
        const paramsLength = $prepareFilterBuffers(video.filters, bounds, video);

        if (paramsLength > 0) {
            renderQueue.push7(
                1, +$getFilterUpdated(),
                bounds[0], bounds[1], bounds[2], bounds[3],
                paramsLength
            );
            $pushFilterBuffers(video.filters, video);
        } else {
            renderQueue.push1(0);
        }

        $poolBoundsArray(bounds);
    } else {
        renderQueue.push1(0);
    }

    if (tColorTransform !== color_transform) {
        ColorTransform.release(tColorTransform);
    }
    if (tMatrix !== matrix) {
        Matrix.release(tMatrix);
    }
};