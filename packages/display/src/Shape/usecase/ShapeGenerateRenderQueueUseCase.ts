import type { Shape } from "../../Shape";
import type { Rectangle } from"@next2d/geom";
import type { MovieClip } from "../../MovieClip";
import { renderQueue } from"@next2d/render-queue";
import { execute as displayObjectGetRawColorTransformUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawColorTransformUseCase";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { execute as displayObjectCalcBoundsMatrixService } from "../../DisplayObject/service/DisplayObjectCalcBoundsMatrixService";
import { execute as displayObjectBlendToNumberService } from "../../DisplayObject/service/DisplayObjectBlendToNumberService";
import { execute as displayObjectIsOutsideViewService } from "../../DisplayObject/service/DisplayObjectIsOutsideViewService";
import { stage } from "../../Stage";
import { execute as shapeGetRenderBoundsService } from "../service/ShapeGetRenderBoundsService";
import { execute as shapeIsGridEnabledService } from "../service/ShapeIsGridEnabledService";
import {
    execute as shapeRenderRecordCompareInputService,
    $INPUT_DIFFERENT,
    $INPUT_SAME
} from "../service/ShapeRenderRecordCompareInputService";
import { execute as shapeRenderRecordMoveService } from "../service/ShapeRenderRecordMoveService";
import { execute as shapeRenderRecordStoreInputService } from "../service/ShapeRenderRecordStoreInputService";
import { execute as shapeRenderRecordStoreService } from "../service/ShapeRenderRecordStoreService";
import { execute as shapeIsRenderCacheAliveService } from "../service/ShapeIsRenderCacheAliveService";
import { $cacheStore, $cacheIdRegistry } from "@next2d/cache";
import {
    $RENDERER_SHAPE_TYPE,
    $poolBoundsArray,
    $MATRIX_ARRAY_IDENTITY,
    $getFloat32Array6,
    $poolFloat32Array6,
    $getBoundsArray,
    $prepareFilterBuffers,
    $pushFilterBuffers,
    $getFilterUpdated,
    $renderRecordState,
    $RENDER_RECORD_BACKOFF
} from "../../DisplayObjectUtil";
import {
    ColorTransform,
    Matrix
} from "@next2d/geom";

// 同期的な境界計算の直後に4値をローカルへ取り出す。プールには返却しない。
// Copy all four values immediately after the synchronous calculation; never pool this buffer.
const $shapeBounds: Float32Array = new Float32Array(4);

/**
 * @description renderer workerに渡すShapeの描画データを生成
 *              Generate drawing data of Shape to pass to renderer
 *
 * @param  {Shape} shape
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    shape: Shape,
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number
): void => {

    if (!shape.visible) {
        renderQueue.push1(0);
        return ;
    }

    const graphics   = shape.graphics;

    // 前の回に画面の外だったものは、まだ外にいるかを位置だけで先に調べる。
    // 描いているものに余分な手間をかけないよう、外だったものだけにする
    // What was off-screen last time is first checked by position alone.
    // Only those, so that drawn shapes pay nothing extra
    if (shape.$offscreen) {
        if (!shape.cacheAsBitmap && !shape.scale9Grid) {
            const renderBounds = graphics.$hasStroke
                ? shapeGetRenderBoundsService(shape, false)
                : null;
            if (displayObjectIsOutsideViewService(
                renderBounds ? renderBounds[0] : graphics.xMin,
                renderBounds ? renderBounds[1] : graphics.yMin,
                renderBounds ? renderBounds[2] : graphics.xMax,
                renderBounds ? renderBounds[3] : graphics.yMax,
                matrix,
                shape.$matrix
                    ? shape.$matrix.rawData
                    : shape.placeObject !== null || shape.placeId !== -1
                        ? displayObjectGetRawMatrixUseCase(shape)
                        : null,
                renderer_width, renderer_height
            )) {
                renderQueue.push1(0);
                return ;
            }
        }
        shape.$offscreen = false;
    }

    // 入力が前と同じで、描画キャッシュも残っていれば、覚えた描画データをそのまま写す。
    // 位置だけが違うときは、覚えた描画データの位置を書き換えてから写す
    // If the inputs are unchanged and the render cache remains, copy the stored render record as is.
    // If only the position differs, update it in the stored record before copying
    let inputChanged = false;
    if (shape.$renderRecordValid) {
        const compared = shapeRenderRecordCompareInputService(
            shape, graphics, matrix, color_transform, renderer_width, renderer_height
        );
        if (compared === $INPUT_DIFFERENT) {
            inputChanged = true;
        } else if (shapeIsRenderCacheAliveService(shape) && (compared === $INPUT_SAME
            || shapeRenderRecordMoveService(shape, graphics, matrix, renderer_width, renderer_height))
        ) {
            const record = shape.$renderRecord as Float32Array;
            const offset = renderQueue.offset;
            if (renderQueue.buffer.length < offset + record.length) {
                renderQueue.resize(record.length);
            }
            renderQueue.buffer.set(record, offset);
            renderQueue.offset = offset + record.length;
            $renderRecordState.hitShapes.push(shape);
            return ;
        }
    }
    const recordStart = renderQueue.offset;

    const isDrawable = graphics.isDrawable;
    if (!isDrawable && !shape.isBitmap) {
        renderQueue.push1(0);
        return ;
    }

    // transformed ColorTransform(tColorTransform)
    // タイムライン上に置かれていないもの(placeObject が無く placeId が -1)は、getter と同じ値を直接読む。
    // 毎フレーム全ノードで呼ぶため、関数呼び出しを省く(JIT の無い環境で効く)
    // Read the same value the getter returns directly for objects not placed on a timeline.
    const timelinePlaced = shape.placeObject !== null || shape.placeId !== -1;
    const rawColor = shape.$colorTransform
        ? shape.$colorTransform.rawData
        : timelinePlaced
            ? displayObjectGetRawColorTransformUseCase(shape)
            : null;
    const tColorTransform = rawColor
        && (rawColor[0] !== 1 || rawColor[1] !== 1
        || rawColor[2] !== 1 || rawColor[3] !== 1
        || rawColor[4] !== 0 || rawColor[5] !== 0
        || rawColor[6] !== 0 || rawColor[7] !== 0)
        ? ColorTransform.multiply(color_transform, rawColor)
        : color_transform;

    // $clamp(value, 0, 1, 0) と同じ
    // Same as $clamp(value, 0, 1, 0)
    const alphaValue = tColorTransform[3] + tColorTransform[7] / 255;
    const alpha = isNaN(alphaValue) ? 0 : Math.min(Math.max(0, alphaValue), 1);
    if (!alpha) {
        if (tColorTransform !== color_transform) {
            ColorTransform.release(tColorTransform);
        }
        renderQueue.push1(0);
        return ;
    }

    // transformed matrix(tMatrix)
    const rawMatrix = shape.$matrix
        ? shape.$matrix.rawData
        : timelinePlaced
            ? displayObjectGetRawMatrixUseCase(shape)
            : null;
    const tMatrix = rawMatrix
        && (rawMatrix[0] !== 1 || rawMatrix[1] !== 0
        || rawMatrix[2] !== 0 || rawMatrix[3] !== 1
        || rawMatrix[4] !== 0 || rawMatrix[5] !== 0)
        ? Matrix.multiply(matrix, rawMatrix)
        : matrix;

    // cacheAsBitmap の倍率は表示の大きさにもかかる。画面の外かどうかも、かけた後の範囲で判定する
    // The cacheAsBitmap scale also applies to the displayed size, so the off-screen check uses the scaled bounds
    const cacheMatrix = shape.cacheAsBitmap;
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

    const isGridEnabled = shapeIsGridEnabledService(shape, rawMatrix);

    // 線が図形の範囲からはみ出すときは、広げた範囲で描く (width などの値は変えない)
    // Use the expanded bounds when strokes extend outside the shape's own bounds (width and so on stay the same)
    const renderBounds = graphics.$hasStroke
        ? shapeGetRenderBoundsService(shape, isGridEnabled)
        : null;
    const graphicsXMin = renderBounds ? renderBounds[0] : graphics.xMin;
    const graphicsYMin = renderBounds ? renderBounds[1] : graphics.yMin;
    const graphicsXMax = renderBounds ? renderBounds[2] : graphics.xMax;
    const graphicsYMax = renderBounds ? renderBounds[3] : graphics.yMax;

    const bounds = displayObjectCalcBoundsMatrixService(
        graphicsXMin, graphicsYMin,
        graphicsXMax, graphicsYMax,
        boundsMatrix, $shapeBounds
    );
    if (boundsMatrix !== tMatrix) {
        $poolFloat32Array6(boundsMatrix);
    }

    const xMin = bounds[0];
    const yMin = bounds[1];
    const xMax = bounds[2];
    const yMax = bounds[3];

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
        shape.$offscreen = true;
        if (tColorTransform !== color_transform) {
            ColorTransform.release(tColorTransform);
        }
        if (tMatrix !== matrix) {
            Matrix.release(tMatrix);
        }
        renderQueue.push1(0);
        return;
    }

    // キャッシュの ID は表から受け取る。ハッシュをそのまま使うと、中身の違う画像や図形が
    // 同じ値になったときに、別のもののキャッシュで描かれてしまう
    if (!shape.uniqueKey) {
        if (shape.characterId && shape.loaderInfo && !shape.$graphicsEdited) {
            shape.uniqueKey = $cacheIdRegistry.acquireKey(
                shape, `c:${shape.loaderInfo.id}:${shape.characterId}`
            );
        } else {
            shape.uniqueKey = shape.isBitmap
                ? $cacheIdRegistry.acquireBitmap(
                    shape, shape.$bitmapBuffer as Uint8Array, graphics.xMax, graphics.yMax
                )
                : $cacheIdRegistry.acquireVector(shape, graphics.buffer);
        }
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

    if (cacheMatrix && shape.cacheKey
        && shape.cacheParams[0] === xScaleRounded
        && shape.cacheParams[1] === yScaleRounded
    ) {
        // cacheAsBitmap: スケール未変更のためキャッシュキーを維持
    } else if (!shape.isBitmap
        && !shape.cacheKey
        || shape.cacheParams[0] !== xScaleRounded
        || shape.cacheParams[1] !== yScaleRounded
        || shape.cacheParams[2] !== tColorTransform[7]
    ) {
        shape.cacheKey = $cacheStore.generateKeys(xScaleRounded, yScaleRounded, tColorTransform[7]);
        shape.cacheParams[0] = xScaleRounded;
        shape.cacheParams[1] = yScaleRounded;
        shape.cacheParams[2] = tColorTransform[7];
    }

    const cacheKey = shape.isBitmap
        ? 0
        : shape.cacheKey;

    // 引数の評価順を維持し、getterから再入する前に行列・色を保存する。
    // Preserve argument evaluation order; snapshot transforms before getters can re-enter.
    const a = tMatrix[0] * cacheScaleX;
    const b = tMatrix[1] * cacheScaleX;
    const c = tMatrix[2] * cacheScaleY;
    const d = tMatrix[3] * cacheScaleY;
    const tx = tMatrix[4];
    const ty = tMatrix[5];
    const redMultiplier = tColorTransform[0];
    const greenMultiplier = tColorTransform[1];
    const blueMultiplier = tColorTransform[2];
    const alphaMultiplier = tColorTransform[3];
    const redOffset = tColorTransform[4];
    const greenOffset = tColorTransform[5];
    const blueOffset = tColorTransform[6];
    const alphaOffset = tColorTransform[7];
    const bitmapMode = shape.isBitmap ? 1 : cacheMatrix ? 2 : 0;
    const uniqueKey = +shape.uniqueKey;
    const instanceId = shape.instanceId;

    // 32引数の呼び出しを省き、同じ32要素のレコードへ直接書き込む。
    // Write the same 32-float record without the 32-argument call.
    if (renderQueue.buffer.length < renderQueue.offset + 32) {
        renderQueue.resize(32);
    }
    const queueBuffer = renderQueue.buffer;
    const queueOffset = renderQueue.offset;
    queueBuffer[queueOffset] = 1;
    queueBuffer[queueOffset + 1] = $RENDERER_SHAPE_TYPE;
    queueBuffer[queueOffset + 2] = a;
    queueBuffer[queueOffset + 3] = b;
    queueBuffer[queueOffset + 4] = c;
    queueBuffer[queueOffset + 5] = d;
    queueBuffer[queueOffset + 6] = tx;
    queueBuffer[queueOffset + 7] = ty;
    queueBuffer[queueOffset + 8] = redMultiplier;
    queueBuffer[queueOffset + 9] = greenMultiplier;
    queueBuffer[queueOffset + 10] = blueMultiplier;
    queueBuffer[queueOffset + 11] = alphaMultiplier;
    queueBuffer[queueOffset + 12] = redOffset;
    queueBuffer[queueOffset + 13] = greenOffset;
    queueBuffer[queueOffset + 14] = blueOffset;
    queueBuffer[queueOffset + 15] = alphaOffset;
    queueBuffer[queueOffset + 16] = xMin;
    queueBuffer[queueOffset + 17] = yMin;
    queueBuffer[queueOffset + 18] = xMax;
    queueBuffer[queueOffset + 19] = yMax;
    queueBuffer[queueOffset + 20] = graphicsXMin;
    queueBuffer[queueOffset + 21] = graphicsYMin;
    queueBuffer[queueOffset + 22] = graphicsXMax;
    queueBuffer[queueOffset + 23] = graphicsYMax;
    queueBuffer[queueOffset + 24] = +isGridEnabled;
    queueBuffer[queueOffset + 25] = +isDrawable;
    queueBuffer[queueOffset + 26] = bitmapMode;
    queueBuffer[queueOffset + 27] = uniqueKey;
    queueBuffer[queueOffset + 28] = cacheKey;
    queueBuffer[queueOffset + 29] = renderXScale;
    queueBuffer[queueOffset + 30] = renderYScale;
    queueBuffer[queueOffset + 31] = instanceId;
    renderQueue.offset = queueOffset + 32;

    if (shape.$cache && !shape.$cache.has(shape.uniqueKey)) {
        shape.$cache = null;
    }

    // キャッシュを引くキーの文字列は、キーが変わったときだけ作り直す
    // Rebuild the cache key string only when the key changes
    if (shape.$cacheKeyStringOf !== cacheKey) {
        shape.$cacheKeyStringOf = cacheKey;
        shape.$cacheKeyString = `${cacheKey}`;
    }
    const cacheKeyString = shape.$cacheKeyString;

    let cacheHit = false;
    const cache = shape.$cache
        ? shape.$cache.get(cacheKeyString)
        : $cacheStore.get(shape.uniqueKey, cacheKeyString);

    if (!cache) {

        renderQueue.push1(0);

        if (isGridEnabled) {

            const scale = stage.rendererScale;

            const stageMatrix = $getFloat32Array6(
                scale, 0, 0, scale, 0, 0
            );

            const pMatrix = Matrix.multiply(
                stageMatrix,
                rawMatrix ? rawMatrix : $MATRIX_ARRAY_IDENTITY
            );
            $poolFloat32Array6(stageMatrix);

            const rawData = (shape.parent as MovieClip).concatenatedMatrix.rawData;
            const aMatrix = $getFloat32Array6(
                rawData[0], rawData[1], rawData[2], rawData[3],
                rawData[4] * scale - xMin,
                rawData[5] * scale - yMin
            );
            Matrix.release(rawData);

            const apMatrix = Matrix.multiply(aMatrix, pMatrix);
            const aOffsetX = apMatrix[4] - (tMatrix[4] - xMin);
            const aOffsetY = apMatrix[5] - (tMatrix[5] - yMin);
            $poolFloat32Array6(apMatrix);

            const parentBounds = displayObjectCalcBoundsMatrixService(
                graphics.xMin, graphics.yMin,
                graphics.xMax, graphics.yMax,
                pMatrix
            );

            const parentXMin = parentBounds[0];
            const parentYMin = parentBounds[1];
            const parentXMax = parentBounds[2];
            const parentYMax = parentBounds[3];
            $poolBoundsArray(parentBounds);

            const parentWidth  = Math.ceil(Math.abs(parentXMax - parentXMin));
            const parentHeight = Math.ceil(Math.abs(parentYMax - parentYMin));

            const scale9Grid = shape.scale9Grid as Rectangle;

            const actualWidth  = Math.abs(graphics.xMax - graphics.xMin);
            const actualHeight = Math.abs(graphics.yMax - graphics.yMin);

            // 等倍サイズでの正規化
            const minXST = scale9Grid.width  > 0 ? (scale9Grid.x - graphics.xMin) / actualWidth  : 0.00001;
            const minYST = scale9Grid.height > 0 ? (scale9Grid.y - graphics.yMin) / actualHeight : 0.00001;
            const maxXST = scale9Grid.width  > 0 ? (scale9Grid.x + scale9Grid.width  - graphics.xMin) / actualWidth  : 0.99999;
            const maxYST = scale9Grid.height > 0 ? (scale9Grid.y + scale9Grid.height - graphics.yMin) / actualHeight : 0.99999;

            // 現在サイズでの正規化
            const sameWidth  = Math.ceil(actualWidth  * scale);
            const sameHeight = Math.ceil(actualHeight * scale);
            let minXPQ = sameWidth  * minXST / parentWidth;
            let minYPQ = sameHeight * minYST / parentHeight;
            let maxXPQ = (parentWidth  - sameWidth  * (1 - maxXST)) / parentWidth;
            let maxYPQ = (parentHeight - sameHeight * (1 - maxYST)) / parentHeight;

            if (minXPQ >= maxXPQ) {
                const m = minXST / (minXST + (1 - maxXST));
                minXPQ = Math.max(m - 0.00001, 0);
                maxXPQ = Math.min(m + 0.00001, 1);
            }

            if (minYPQ >= maxYPQ) {
                const m = minYST / (minYST + (1 - maxYST));
                minYPQ = Math.max(m - 0.00001, 0);
                maxYPQ = Math.min(m + 0.00001, 1);
            }

            renderQueue.push24(
                pMatrix[0], pMatrix[1], pMatrix[2], pMatrix[3], pMatrix[4], pMatrix[5],
                aMatrix[0], aMatrix[1], aMatrix[2], aMatrix[3], aMatrix[4] - aOffsetX, aMatrix[5] - aOffsetY,
                parentXMin, parentYMin, parentWidth, parentHeight,
                minXST, minYST, minXPQ, minYPQ,
                maxXST, maxYST, maxXPQ, maxYPQ
            );

            $poolFloat32Array6(aMatrix);
            $poolFloat32Array6(pMatrix);
        }

        if (isDrawable || isGridEnabled) {
            const buffer = graphics.buffer;
            renderQueue.push1(buffer.length);
            renderQueue.set(buffer);
        } else {
            // ビットマップのピクセルは1byte=1floatに展開せず4バイト/floatでパックし、
            // 転送量とキュー常駐メモリを1/4にする(読み出し側はShapeRenderUseCase)
            const buffer = shape.$bitmapBuffer as Uint8Array;
            renderQueue.push1(buffer.length);
            renderQueue.setUint8(buffer);
        }

        $cacheStore.set(shape.uniqueKey, cacheKeyString, true);

        if (shape.$cache) {
            shape.$cache = null;
        }

    } else {
        if (!shape.$cache) {
            shape.$cache = $cacheStore.getById(shape.uniqueKey);
            shape.$cache.set(shape.uniqueKey, true);
        }
        renderQueue.push1(1);
        cacheHit = true;
    }

    const blendMode = shape.$blendMode
        || (timelinePlaced ? shape.blendMode : "normal");
    renderQueue.push1(
        blendMode === "normal" ? 11 : displayObjectBlendToNumberService(blendMode)
    );

    const filters = shape.$filters
        || (timelinePlaced ? shape.filters : null);
    if (filters) {

        const bounds = $getBoundsArray(0, 0, 0, 0);
        const paramsLength = $prepareFilterBuffers(filters, bounds, shape);

        if (paramsLength > 0) {
            renderQueue.push7(
                1, +$getFilterUpdated(),
                bounds[0], bounds[1], bounds[2], bounds[3],
                paramsLength
            );
            $pushFilterBuffers(filters, shape);
        } else {
            renderQueue.push1(0);
        }

        $poolBoundsArray(bounds);
    } else {
        renderQueue.push1(0);
    }

    // 描画データを覚える。入力が 2 回続けて、位置のほかは同じだったときだけ覚え、変わったものはしばらく覚え直さない
    // （回転や色が変わり続けるものに、覚える手間を毎回かけないため）
    // フィルター・9 分割・タイムライン配置・キャッシュを作り直したものは覚えず、親の入れ物にも覚えさせない
    // Store the render record only when the inputs other than the position were the same twice in a row; after a change,
    // wait a while before trying again so that shapes that keep changing do not pay for it every time.
    // Shapes with filters, scale9Grid, a timeline placement or a regenerated cache are not stored,
    // and neither are their parent containers.
    if (cacheHit && !filters && !isGridEnabled && !timelinePlaced) {
        $renderRecordState.hitShapes.push(shape);
        if (shape.$renderRecordSkip > 0) {
            shape.$renderRecordSkip--;
            shape.$renderRecordValid = false;
        } else {
            const compared = inputChanged
                ? $INPUT_DIFFERENT
                : shapeRenderRecordCompareInputService(
                    shape, graphics, matrix, color_transform, renderer_width, renderer_height
                );
            if (compared === $INPUT_DIFFERENT && shape.$renderRecordInput) {
                shape.$renderRecordSkip = $RENDER_RECORD_BACKOFF;
            }
            if (compared !== $INPUT_SAME) {
                shapeRenderRecordStoreInputService(
                    shape, graphics, matrix, color_transform, renderer_width, renderer_height
                );
            }
            shape.$renderRecordValid = compared !== $INPUT_DIFFERENT;
            if (shape.$renderRecordValid) {
                shapeRenderRecordStoreService(shape, recordStart);
            }
        }
    } else {
        shape.$renderRecordValid = false;
        $renderRecordState.block++;
    }

    if (tColorTransform !== color_transform) {
        ColorTransform.release(tColorTransform);
    }
    if (tMatrix !== matrix) {
        Matrix.release(tMatrix);
    }
};

