import type { TextField } from "@next2d/text";
import { execute as displayObjectGetRawColorTransformUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawColorTransformUseCase";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { execute as displayObjectCalcBoundsMatrixService } from "../../DisplayObject/service/DisplayObjectCalcBoundsMatrixService";
import { execute as displayObjectBlendToNumberService } from "../../DisplayObject/service/DisplayObjectBlendToNumberService";
import { execute as displayObjectIsOutsideViewService } from "../../DisplayObject/service/DisplayObjectIsOutsideViewService";
import { $cacheStore, $cacheIdRegistry } from "@next2d/cache";
import { renderQueue, encodeTextData } from "@next2d/render-queue";
import { stage } from "../../Stage";
import {
    $clamp,
    $RENDERER_TEXT_TYPE,
    $poolBoundsArray,
    $getBoundsArray,
    $getFloat32Array6,
    $poolFloat32Array6,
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
 * @type {TextEncoder}
 * @private
 */
const $textEncoder: TextEncoder = new TextEncoder();

/**
 * @description renderer workerに渡すTextFieldの描画データを生成
 *              Generate drawing data of TextField to pass to renderer
 *
 * @param  {TextField} text_field
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    text_field: TextField,
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number
): void => {

    // 見た目が変わらず、次も同じ描画データになる文字だけ、親の入れ物に使い回させる。
    // 文字の変更・スクロール・カーソルの点滅などは、どれも changed を立てる
    // Let the parent containers reuse the record only when the text will generate the same one next time.
    // Changing the text, scrolling, the blinking caret and so on all set changed
    const reusable = !text_field.changed
        && !text_field.filters?.length
        && !text_field.cacheAsBitmap
        && text_field.placeObject === null
        && text_field.placeId === -1;
    if (!reusable) {
        $renderRecordState.block++;
    }

    if (!text_field.visible) {
        renderQueue.push1(0);
        return ;
    }

    // 前の回に画面の外だったものは、まだ外にいるかを位置だけで先に調べる (Shape と同じ)
    // What was off-screen last time is first checked by position alone, as in Shape
    if (text_field.$offscreen) {
        if (!text_field.cacheAsBitmap && displayObjectIsOutsideViewService(
            text_field.xMin, text_field.yMin,
            text_field.xMax, text_field.yMax,
            matrix,
            text_field.$matrix
                ? text_field.$matrix.rawData
                : displayObjectGetRawMatrixUseCase(text_field as any),
            renderer_width, renderer_height
        )) {
            renderQueue.push1(0);
            return ;
        }
        text_field.$offscreen = false;
    }

    // transformed ColorTransform(tColorTransform)
    const rawColor = displayObjectGetRawColorTransformUseCase(text_field as any);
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
    const rawMatrix = displayObjectGetRawMatrixUseCase(text_field as any);
    const tMatrix = rawMatrix
        && (rawMatrix[0] !== 1 || rawMatrix[1] !== 0
            || rawMatrix[2] !== 0 || rawMatrix[3] !== 1
            || rawMatrix[4] !== 0 || rawMatrix[5] !== 0)
        ? Matrix.multiply(matrix, rawMatrix)
        : matrix;

    // cacheAsBitmap の倍率は表示の大きさにもかかる。画面の外かどうかも、かけた後の範囲で判定する
    // The cacheAsBitmap scale also applies to the displayed size, so the off-screen check uses the scaled bounds
    const cacheMatrix = (text_field as any).cacheAsBitmap;
    let cacheScaleX = 1;
    let cacheScaleY = 1;
    let boundsMatrix = tMatrix;
    if (cacheMatrix) {
        const m = cacheMatrix.rawData;
        cacheScaleX = Math.sqrt(m[0] * m[0] + m[1] * m[1]);
        cacheScaleY = Math.sqrt(m[2] * m[2] + m[3] * m[3]);
        if (cacheScaleX !== 1 || cacheScaleY !== 1) {
            boundsMatrix = $getFloat32Array6(
                tMatrix[0] * cacheScaleX, tMatrix[1] * cacheScaleX,
                tMatrix[2] * cacheScaleY, tMatrix[3] * cacheScaleY,
                tMatrix[4], tMatrix[5]
            );
        }
    }

    const bounds = displayObjectCalcBoundsMatrixService(
        text_field.xMin, text_field.yMin,
        text_field.xMax, text_field.yMax,
        boundsMatrix
    );
    if (boundsMatrix !== tMatrix) {
        $poolFloat32Array6(boundsMatrix);
    }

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
        text_field.$offscreen = true;
        if (tColorTransform !== color_transform) {
            ColorTransform.release(tColorTransform);
        }
        if (tMatrix !== matrix) {
            Matrix.release(tMatrix);
        }
        renderQueue.push1(0);
        return;
    }

    // アセットから作った TextField は、見た目がアセットどおりの間だけ、同じアセットのインスタンスと
    // キャッシュを共有する (タイムラインで同じ文字を何度も使うときに、作り直さずに済む)。
    // 文字・背景色・書式などを変えたインスタンスは、インスタンスごとのキー (instanceId) にする。
    // 共有したままだと、同じキャッシュを取り合い、別のインスタンスの見た目で描かれてしまう
    const sharesAsset = Boolean(text_field.characterId && text_field.loaderInfo)
        && text_field.$rasterRevision === text_field.$characterRevision;
    if (!text_field.uniqueKey) {
        text_field.uniqueKey = sharesAsset
            ? $cacheIdRegistry.acquireKey(
                text_field, `c:${(text_field.loaderInfo as NonNullable<typeof text_field.loaderInfo>).id}:${text_field.characterId}`
            )
            : `${text_field.instanceId}`;
    } else if (!sharesAsset && +text_field.uniqueKey < 0) {
        // アセットのキー (表から受け取った負の ID) から、インスタンスごとのキーに切り替える
        $cacheIdRegistry.release(text_field);
        text_field.uniqueKey = `${text_field.instanceId}`;
        text_field.$cache    = null;
    }

    // cacheAsBitmap: 指定Matrix × 自身のスケール × stageのrendererScaleでキャッシュ品質を決定
    // 1.0基準: Matrix(1,0,0,1)はdisplayObjectの等倍スケールを意味する
    let renderXScale: number;
    let renderYScale: number;
    if (cacheMatrix) {
        const ownScaleX = rawMatrix
            ? Math.sqrt(rawMatrix[0] * rawMatrix[0] + rawMatrix[1] * rawMatrix[1])
            : 1;
        const ownScaleY = rawMatrix
            ? Math.sqrt(rawMatrix[2] * rawMatrix[2] + rawMatrix[3] * rawMatrix[3])
            : 1;

        renderXScale = cacheScaleX * ownScaleX * stage.rendererScale;
        renderYScale = cacheScaleY * ownScaleY * stage.rendererScale;
    } else {
        renderXScale = Math.sqrt(
            tMatrix[0] * tMatrix[0]
            + tMatrix[1] * tMatrix[1]
        );
        renderYScale = Math.sqrt(
            tMatrix[2] * tMatrix[2]
            + tMatrix[3] * tMatrix[3]
        );
    }

    // 回転・スキュー時はスクリーンboundsが0にならなくても、片軸のスケールが0なら
    // 面積0で描画結果がなく、Worker側のノードサイズも0になるためスキップする
    if (!renderXScale || !renderYScale) {
        if (tColorTransform !== color_transform) {
            ColorTransform.release(tColorTransform);
        }
        if (tMatrix !== matrix) {
            Matrix.release(tMatrix);
        }
        renderQueue.push1(0);
        return;
    }

    const xScaleRounded = Math.round(renderXScale * 100) / 100;
    const yScaleRounded = Math.round(renderYScale * 100) / 100;

    if (cacheMatrix && text_field.cacheKey
        && text_field.cacheParams[0] === xScaleRounded
        && text_field.cacheParams[1] === yScaleRounded
    ) {
        // cacheAsBitmap: スケール未変更のためキャッシュキーを維持
    } else if (text_field.changed
        && !text_field.cacheKey
        || text_field.cacheParams[0] !== xScaleRounded
        || text_field.cacheParams[1] !== yScaleRounded
        || text_field.cacheParams[2] !== tColorTransform[7]
    ) {
        text_field.cacheKey = $cacheStore.generateKeys(xScaleRounded, yScaleRounded, tColorTransform[7]);
        text_field.cacheParams[0] = xScaleRounded;
        text_field.cacheParams[1] = yScaleRounded;
        text_field.cacheParams[2] = tColorTransform[7];
    }

    const cacheKey = text_field.cacheKey;

    // rennder on
    renderQueue.pushTextFieldBuffer(
        1, $RENDERER_TEXT_TYPE,
        tMatrix[0] * cacheScaleX, tMatrix[1] * cacheScaleX,
        tMatrix[2] * cacheScaleY, tMatrix[3] * cacheScaleY,
        tMatrix[4], tMatrix[5],
        tColorTransform[0], tColorTransform[1], tColorTransform[2], tColorTransform[3],
        tColorTransform[4], tColorTransform[5], tColorTransform[6], tColorTransform[7],
        xMin, yMin, xMax, yMax,
        text_field.xMin, text_field.yMin,
        text_field.xMax, text_field.yMax,
        +text_field.uniqueKey, cacheKey, +text_field.changed | (cacheMatrix ? 2 : 0),
        renderXScale, renderYScale,
        text_field.instanceId // フィルターキャッシュ用のユニークキー
    );

    if (text_field.$cache && !text_field.$cache.has(text_field.uniqueKey)) {
        text_field.$cache = null;
    }

    const cache = text_field.$cache
        ? text_field.$cache.get(`${cacheKey}`)
        : $cacheStore.get(text_field.uniqueKey, `${cacheKey}`);

    // Timeline characters can share a raster across instances. Keep their
    // existing invalidation rule; instance-owned text uses per-entry revisions.
    const rasterChanged = sharesAsset
        ? text_field.changed
        : cache !== text_field.$rasterRevision;
    if (!cache || rasterChanged) {

        // 次はキャッシュを使う短い描画データになる
        // The next record will be the short one using the cache
        $renderRecordState.block++;

        // cache none
        renderQueue.push2(0, +Boolean(cache));

        const buffer = $textEncoder.encode(encodeTextData(text_field.$textData));

        // バイト数をヘッダに書き、本体は4バイト/floatでパックして転送量を1/4にする
        renderQueue.push1(buffer.length);
        renderQueue.setUint8(buffer);

        // text setting
        switch (text_field.autoSize) {

            case "center":
                renderQueue.push1(0);
                break;

            case "left":
                renderQueue.push1(1);
                break;

            case "none":
                renderQueue.push1(2);
                break;

            case "right":
                renderQueue.push1(3);
                break;

        }

        renderQueue.push19(
            text_field.stopIndex,
            text_field.scrollX,
            text_field.scrollY,
            text_field.textWidth,
            text_field.textHeight,
            Math.abs(text_field.xMax - text_field.xMin),
            Math.abs(text_field.yMax - text_field.yMin),
            text_field.focusIndex,
            text_field.selectIndex,
            +text_field.focusVisible,
            text_field.thickness,
            text_field.thicknessColor,
            +text_field.wordWrap,
            +text_field.border,
            text_field.borderColor,
            +text_field.background,
            text_field.backgroundColor,
            text_field.defaultTextFormat.color || 0,
            text_field.defaultTextFormat.size || 0
        );

        $cacheStore.set(text_field.uniqueKey, `${cacheKey}`, text_field.$rasterRevision);

        if (text_field.$cache) {
            text_field.$cache = null;
        }
    } else {
        if (!text_field.$cache) {
            text_field.$cache = $cacheStore.getById(text_field.uniqueKey);
            text_field.$cache.set(text_field.uniqueKey, true);
        }
        renderQueue.push1(1);

        // 入れ物が写す前に、キャッシュが残っているかを調べられるようにする
        // Lets the container check that the cache remains before copying its record
        if (reusable) {
            const cacheKeyString = `${cacheKey}`;
            if (text_field.$cacheKeyString !== cacheKeyString) {
                text_field.$cacheKeyString = cacheKeyString;
            }
            $renderRecordState.hitShapes.push(text_field);
        }
    }

    renderQueue.push1(
        displayObjectBlendToNumberService(text_field.blendMode)
    );

    if (text_field.filters?.length) {

        const bounds = $getBoundsArray(0, 0, 0, 0);
        const paramsLength = $prepareFilterBuffers(text_field.filters, bounds, text_field);

        if (paramsLength > 0) {
            renderQueue.push7(
                1, +$getFilterUpdated(),
                bounds[0], bounds[1], bounds[2], bounds[3],
                paramsLength
            );
            $pushFilterBuffers(text_field.filters, text_field);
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
