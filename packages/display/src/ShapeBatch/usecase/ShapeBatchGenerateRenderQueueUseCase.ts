import type { ShapeBatch } from "../../ShapeBatch";
import type { IShapeBatchSource } from "../../interface/IShapeBatchSource";
import { renderQueue } from "@next2d/render-queue";
import { ColorTransform, Matrix } from "@next2d/geom";
import { $cacheStore, $cacheIdRegistry } from "@next2d/cache";
import { stage } from "../../Stage";
import { execute as displayObjectGetRawColorTransformUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawColorTransformUseCase";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { execute as shapeIsRenderCacheAliveService } from "../../Shape/service/ShapeIsRenderCacheAliveService";
import { execute as displayObjectBlendToNumberService } from "../../DisplayObject/service/DisplayObjectBlendToNumberService";
import {
    $RENDERER_CONTAINER_TYPE,
    $RENDERER_SHAPE_TYPE,
    $renderRecordState
} from "../../DisplayObjectUtil";

/**
 * @description 1 枚の画像の描画データの長さの上限 (描画命令を除く)。
 *              The maximum length of one image's render data (excluding drawing commands).
 *
 * @type {number}
 * @private
 */
const IMAGE_RECORD_LENGTH: number = 40;

/**
 * @description 呼ぶたびに増える番号。同じ呼び出しのなかで、同じ画像の元を二度覚えないために使う。
 *              A number that increases on every call, so that a source is kept only once per call.
 *
 * @type {number}
 * @private
 */
let $generateCount: number = 0;

/**
 * @description 描画データを作ったときの入力と同じか
 *              Whether the inputs are the same as when the render data was made
 *
 * @param  {Float32Array} input
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @param  {number} renderer_scale
 * @return {boolean}
 * @method
 * @private
 */
const isSameInput = (
    input: Float32Array,
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number,
    renderer_scale: number
): boolean => {
    for (let idx = 0; idx < 6; ++idx) {
        if (input[idx] !== Math.fround(matrix[idx])) {
            return false;
        }
    }
    for (let idx = 0; idx < 8; ++idx) {
        if (input[6 + idx] !== Math.fround(color_transform[idx])) {
            return false;
        }
    }
    return input[14] === Math.fround(renderer_width)
        && input[15] === Math.fround(renderer_height)
        && input[16] === Math.fround(renderer_scale);
};

/**
 * @description 描画データを作ったときの入力を覚えます
 *              Stores the inputs used to make the render data
 *
 * @param  {Float32Array} input
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @param  {number} renderer_scale
 * @return {void}
 * @method
 * @private
 */
const storeInput = (
    input: Float32Array,
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number,
    renderer_scale: number
): void => {
    for (let idx = 0; idx < 6; ++idx) {
        input[idx] = matrix[idx];
    }
    for (let idx = 0; idx < 8; ++idx) {
        input[6 + idx] = color_transform[idx];
    }
    input[14] = renderer_width;
    input[15] = renderer_height;
    input[16] = renderer_scale;
};

/**
 * @description 自身の Matrix / ColorTransform の値が、前の回と同じか。
 *              外から渡されたものは、直接書き換えられても変更の通知が無い
 *              Whether the values of its own Matrix / ColorTransform are the same as in the previous pass.
 *              Those given from outside can be written to directly without any notice
 *
 * @param  {Float32Array} input
 * @param  {ShapeBatch} shape_batch
 * @return {boolean}
 * @method
 * @private
 */
const isSameOwnTransform = (input: Float32Array, shape_batch: ShapeBatch): boolean =>
{
    if (shape_batch.$matrix) {
        const rawData = shape_batch.$matrix.rawData;
        for (let idx = 0; idx < 6; ++idx) {
            if (input[17 + idx] !== Math.fround(rawData[idx])) {
                return false;
            }
        }
    }
    if (shape_batch.$colorTransform) {
        const rawData = shape_batch.$colorTransform.rawData;
        for (let idx = 0; idx < 8; ++idx) {
            if (input[23 + idx] !== Math.fround(rawData[idx])) {
                return false;
            }
        }
    }
    return true;
};

/**
 * @description 自身の Matrix / ColorTransform の値を覚えます
 *              Stores the values of its own Matrix / ColorTransform
 *
 * @param  {Float32Array} input
 * @param  {ShapeBatch} shape_batch
 * @return {void}
 * @method
 * @private
 */
const storeOwnTransform = (input: Float32Array, shape_batch: ShapeBatch): void =>
{
    if (shape_batch.$matrix) {
        input.set(shape_batch.$matrix.rawData, 17);
    }
    if (shape_batch.$colorTransform) {
        input.set(shape_batch.$colorTransform.rawData, 23);
    }
};

/**
 * @description 画像の元のキャッシュが、すべて残っているか
 *              Whether the caches of all sources remain
 *
 * @param  {IShapeBatchSource[]} sources
 * @return {boolean}
 * @method
 * @private
 */
const isCacheAlive = (sources: IShapeBatchSource[]): boolean =>
{
    for (let idx = 0; idx < sources.length; ++idx) {
        if (!shapeIsRenderCacheAliveService(sources[idx])) {
            return false;
        }
    }
    return true;
};

/**
 * @description pushBitmap が画素を送ったか (呼んだ側が読んで戻す)
 *              Whether pushBitmap sent pixels (the caller reads and resets it)
 *
 * @type {boolean}
 * @private
 */
let $bitmapSent: boolean = false;

/**
 * @description 画素の元の画像 1 枚の描画データを積み、次の位置を返します。
 *              Shape.setBitmapBuffer で画像を持たせた Shape と同じ形にする (描き方 1・キャッシュの鍵 0)。
 *              描画側に画像が無いときだけ画素を送り、$bitmapSent を立てる。
 *              Pushes the render data of one image of a pixel source and returns the next offset.
 *              It has the same shape as a Shape given an image with Shape.setBitmapBuffer
 *              (drawing mode 1, cache key 0). Pixels are sent only when the renderer has no image,
 *              and $bitmapSent is set then.
 *
 * @param  {IShapeBatchSource} source
 * @param  {Uint8Array} bitmap
 * @param  {Float32Array} buffer
 * @param  {number} offset
 * @param  {number} remaining  この画像を含む、残りの画像の数 / the images left, including this one
 * @param  {number} a
 * @param  {number} b
 * @param  {number} c
 * @param  {number} d
 * @param  {number} tx
 * @param  {number} ty
 * @param  {Float32Array} color_transform
 * @param  {number} x_min
 * @param  {number} y_min
 * @param  {number} x_max
 * @param  {number} y_max
 * @param  {number} blend_number
 * @param  {number} tick
 * @return {number}
 * @method
 * @private
 */
const pushBitmap = (
    source: IShapeBatchSource,
    bitmap: Uint8Array,
    buffer: Float32Array,
    offset: number,
    remaining: number,
    a: number, b: number, c: number, d: number,
    tx: number, ty: number,
    color_transform: Float32Array,
    x_min: number, y_min: number, x_max: number, y_max: number,
    blend_number: number,
    tick: number
): number => {

    const renderXScale = Math.sqrt(a * a + b * b);
    const renderYScale = Math.sqrt(c * c + d * d);
    if (!renderXScale || !renderYScale) {
        buffer[offset++] = 0;
        return offset;
    }

    const graphics = source.graphics;
    if (!source.uniqueKey) {
        source.uniqueKey = $cacheIdRegistry.acquireBitmap(
            source.owner, bitmap, graphics.xMax, graphics.yMax
        );
        source.$cache = null;
    }

    buffer[offset++] = 1;
    buffer[offset++] = $RENDERER_SHAPE_TYPE;
    buffer[offset++] = a;
    buffer[offset++] = b;
    buffer[offset++] = c;
    buffer[offset++] = d;
    buffer[offset++] = tx;
    buffer[offset++] = ty;
    buffer[offset++] = color_transform[0];
    buffer[offset++] = color_transform[1];
    buffer[offset++] = color_transform[2];
    buffer[offset++] = color_transform[3];
    buffer[offset++] = color_transform[4];
    buffer[offset++] = color_transform[5];
    buffer[offset++] = color_transform[6];
    buffer[offset++] = color_transform[7];
    buffer[offset++] = x_min;
    buffer[offset++] = y_min;
    buffer[offset++] = x_max;
    buffer[offset++] = y_max;
    buffer[offset++] = graphics.xMin;
    buffer[offset++] = graphics.yMin;
    buffer[offset++] = graphics.xMax;
    buffer[offset++] = graphics.yMax;
    // 9 分割なし・描画命令なし・画像の描き方
    // no scale9Grid, no drawing commands, drawn as an image
    buffer[offset++] = 0;
    buffer[offset++] = 0;
    buffer[offset++] = 1;
    buffer[offset++] = +source.uniqueKey;
    buffer[offset++] = 0;
    buffer[offset++] = renderXScale;
    buffer[offset++] = renderYScale;
    buffer[offset++] = source.owner.instanceId;

    if (source.$cache && !source.$cache.has(source.uniqueKey)) {
        source.$cache = null;
    }
    const cache = source.$cache
        ? source.$cache.get(source.$cacheKeyString)
        : $cacheStore.get(source.uniqueKey, source.$cacheKeyString);
    if (cache) {
        if (!source.$cache) {
            source.$cache = $cacheStore.getById(source.uniqueKey);
            source.$cache.set(source.uniqueKey, true);
        }
        buffer[offset++] = 1;
        if (source.usedTick !== tick) {
            source.usedTick = tick;
            $renderRecordState.hitShapes.push(source);
        }
    } else {
        // RenderQueue.setUint8 と同じく、1 要素 (4 バイト) に 4 バイトずつ詰める
        // As RenderQueue.setUint8 does, pack 4 bytes into each element (4 bytes)
        const words = Math.ceil(bitmap.length / 4);
        buffer[offset++] = 0;
        buffer[offset++] = bitmap.length;
        renderQueue.offset = offset;
        const rest = words + 2 + remaining * IMAGE_RECORD_LENGTH;
        if (buffer.length < offset + rest) {
            renderQueue.resize(rest);
            buffer = renderQueue.buffer;
        }
        new Uint8Array(buffer.buffer, buffer.byteOffset + offset * 4, bitmap.length).set(bitmap);
        offset += words;
        $cacheStore.set(source.uniqueKey, source.$cacheKeyString, true);
        source.$cache = null;
        $bitmapSent = true;
    }

    buffer[offset++] = blend_number;
    buffer[offset++] = 0;
    return offset;
};

/**
 * @description renderer worker に渡す ShapeBatch の描画データを生成します。
 *              描画側から見ると、ブレンド・レイヤー・マスクの無い入れ物に、画像の数だけ Shape
 *              (cacheAsBitmap と同じ描き方) が並んだものと同じ形にするので、描画側には手を入れない。
 *              画面の外の画像は、隠れた子と同じく 0 だけを積む。
 *              Generates the render data of a ShapeBatch for the renderer worker. It has the same shape as
 *              a container without blend, layer or mask, holding one Shape per image (drawn the same way as
 *              cacheAsBitmap), so the renderer is unchanged. Images outside the viewport push only 0, like
 *              hidden children.
 *
 * @param  {ShapeBatch} shape_batch
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    shape_batch: ShapeBatch,
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number
): void => {

    if (!shape_batch.visible) {
        renderQueue.push1(0);
        return ;
    }

    // 変わっておらず、入力も同じで、キャッシュも残っていれば、前の回の描画データを写す
    // If nothing changed, the inputs are the same and the caches remain, copy the previous render data
    const rendererScale = stage.rendererScale;
    const input = shape_batch.$renderRecordInput;
    const changed = shape_batch.changed;
    if (!changed && shape_batch.$renderRecordValid
        && isSameInput(input, matrix, color_transform, renderer_width, renderer_height, rendererScale)
        && isSameOwnTransform(input, shape_batch)
        && isCacheAlive(shape_batch.$renderRecordSources)
    ) {
        const record = shape_batch.$renderRecord as Float32Array;
        const length = shape_batch.$renderRecordLength;
        if (renderQueue.buffer.length < renderQueue.offset + length) {
            renderQueue.resize(length);
        }
        renderQueue.buffer.set(record.subarray(0, length), renderQueue.offset);
        renderQueue.offset += length;
        const recordSources = shape_batch.$renderRecordSources;
        const hitShapes = $renderRecordState.hitShapes;
        for (let idx = 0; idx < recordSources.length; ++idx) {
            hitShapes.push(recordSources[idx]);
        }
        return ;
    }
    shape_batch.$renderRecordValid = false;
    const recordStart = renderQueue.offset;

    const rawColor = displayObjectGetRawColorTransformUseCase(shape_batch);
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

    const rawMatrix = displayObjectGetRawMatrixUseCase(shape_batch);
    const tMatrix = rawMatrix
        && (rawMatrix[0] !== 1 || rawMatrix[1] !== 0
            || rawMatrix[2] !== 0 || rawMatrix[3] !== 1
            || rawMatrix[4] !== 0 || rawMatrix[5] !== 0)
        ? Matrix.multiply(matrix, rawMatrix)
        : matrix;

    const blendMode = shape_batch.$blendMode || "normal";
    const blendNumber = blendMode === "normal" ? 11 : displayObjectBlendToNumberService(blendMode);

    const count = shape_batch.$count;
    const sources = shape_batch.$sources;
    const matrices = shape_batch.$matrices;
    const sourceIndexes = shape_batch.$sourceIndexes;
    const visibles = shape_batch.$visibles;
    const tick = ++$generateCount;
    const hitShapes = $renderRecordState.hitShapes;
    const hitShapesStart = hitShapes.length;

    const p0 = tMatrix[0], p1 = tMatrix[1], p2 = tMatrix[2];
    const p3 = tMatrix[3], p4 = tMatrix[4], p5 = tMatrix[5];

    const red   = tColorTransform[0], green = tColorTransform[1];
    const blue  = tColorTransform[2], alphaMultiplier = tColorTransform[3];
    const redOffset  = tColorTransform[4], greenOffset = tColorTransform[5];
    const blueOffset = tColorTransform[6], alphaOffset = tColorTransform[7];

    // 入れ物の見出し: 表示する・入れ物・ブレンド通常・レイヤー無し・マスク無し・子の数
    // Container header: shown, container, normal blend, no layer, no mask, number of children
    const need = 6 + count * IMAGE_RECORD_LENGTH;
    if (renderQueue.buffer.length < renderQueue.offset + need) {
        renderQueue.resize(need);
    }
    let buffer = renderQueue.buffer;
    let offset = renderQueue.offset;
    buffer[offset++] = 1;
    buffer[offset++] = $RENDERER_CONTAINER_TYPE;
    buffer[offset++] = 11;
    buffer[offset++] = 0;
    buffer[offset++] = 0;
    buffer[offset++] = count;

    let blocked = false;
    for (let index = 0; index < count; index++) {

        // depth (タイムラインに置いていない子と同じ -1), clipDepth
        // depth (-1, as for a child not placed by a timeline), clipDepth
        buffer[offset++] = -1;
        buffer[offset++] = 0;

        const source = sources[sourceIndexes[index]];
        if (!visibles[index] || !source) {
            buffer[offset++] = 0;
            continue;
        }

        const graphics = source.graphics;
        const bitmap = source.bitmap;
        if (bitmap ? !bitmap.length : !graphics.isDrawable) {
            buffer[offset++] = 0;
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

        // 画面上の範囲 (4 隅を変換した範囲)。最小・最大になる隅を係数の符号で選び、その隅だけを
        // 4 隅と同じ式で変換する (4 隅を変換して比べた結果と同じ値になる)
        // Bounds on screen (the four transformed corners). The corner giving the minimum or maximum
        // is chosen by the sign of each coefficient, and only that corner is transformed with the
        // same expression (the same values as transforming and comparing all four corners)
        // 線が図形の範囲からはみ出すときは、広げた範囲で描く
        // Use the expanded bounds when strokes extend outside the shape's own bounds
        const renderBounds = graphics.$hasStroke && !bitmap ? graphics.$renderBounds : null;
        const graphicsXMin = renderBounds ? renderBounds[0] : graphics.xMin;
        const graphicsYMin = renderBounds ? renderBounds[1] : graphics.yMin;
        const graphicsXMax = renderBounds ? renderBounds[2] : graphics.xMax;
        const graphicsYMax = renderBounds ? renderBounds[3] : graphics.yMax;
        const xMin = a * (a < 0 ? graphicsXMax : graphicsXMin) + c * (c < 0 ? graphicsYMax : graphicsYMin) + tx;
        const xMax = a * (a < 0 ? graphicsXMin : graphicsXMax) + c * (c < 0 ? graphicsYMin : graphicsYMax) + tx;
        const yMin = b * (b < 0 ? graphicsXMax : graphicsXMin) + d * (d < 0 ? graphicsYMax : graphicsYMin) + ty;
        const yMax = b * (b < 0 ? graphicsXMin : graphicsXMax) + d * (d < 0 ? graphicsYMin : graphicsYMax) + ty;

        // 面積が無いもの・数でないもの・画面の外のものは描かない (Shape と同じ判定)
        // Skip images with no area, non-numeric bounds, or outside the viewport (same as Shape)
        const width  = Math.ceil(xMax - xMin);
        const height = Math.ceil(yMax - yMin);
        if (!(width > 0) || !(height > 0)
            || width === Infinity || height === Infinity
            || 0 > xMin + width || 0 > yMin + height
            || xMin > renderer_width || yMin > renderer_height
        ) {
            buffer[offset++] = 0;
            continue;
        }

        if (bitmap) {
            offset = pushBitmap(
                source, bitmap, buffer, offset, count - index,
                a, b, c, d, tx, ty, tColorTransform,
                xMin, yMin, xMax, yMax, blendNumber, tick
            );
            buffer = renderQueue.buffer;
            if ($bitmapSent) {
                $bitmapSent = false;
                blocked = true;
            }
            continue;
        }

        const renderXScale = source.resolutionX * rendererScale;
        const renderYScale = source.resolutionY * rendererScale;
        if (!renderXScale || !renderYScale) {
            buffer[offset++] = 0;
            continue;
        }

        // 描画命令が変わっていたら、古いキャッシュの ID を手放す
        // If the drawing commands changed, release the old cache ID
        const commands = graphics.buffer;
        if (source.buffer !== commands) {
            if (source.uniqueKey) {
                $cacheIdRegistry.release(source.owner);
            }
            source.buffer    = commands;
            source.uniqueKey = $cacheIdRegistry.acquireVector(source.owner, commands);
            source.$cache    = null;
        }

        const xScaleRounded = Math.round(renderXScale * 100) / 100;
        const yScaleRounded = Math.round(renderYScale * 100) / 100;
        if (source.keyScaleX !== xScaleRounded
            || source.keyScaleY !== yScaleRounded
            || source.keyAlpha !== alphaOffset
        ) {
            source.keyScaleX = xScaleRounded;
            source.keyScaleY = yScaleRounded;
            source.keyAlpha  = alphaOffset;
            source.cacheKey  = $cacheStore.generateKeys(xScaleRounded, yScaleRounded, alphaOffset);
            source.$cacheKeyString = `${source.cacheKey}`;
            source.$cache = null;
        }

        buffer[offset++] = 1;
        buffer[offset++] = $RENDERER_SHAPE_TYPE;
        buffer[offset++] = a;
        buffer[offset++] = b;
        buffer[offset++] = c;
        buffer[offset++] = d;
        buffer[offset++] = tx;
        buffer[offset++] = ty;
        buffer[offset++] = red;
        buffer[offset++] = green;
        buffer[offset++] = blue;
        buffer[offset++] = alphaMultiplier;
        buffer[offset++] = redOffset;
        buffer[offset++] = greenOffset;
        buffer[offset++] = blueOffset;
        buffer[offset++] = alphaOffset;
        buffer[offset++] = xMin;
        buffer[offset++] = yMin;
        buffer[offset++] = xMax;
        buffer[offset++] = yMax;
        buffer[offset++] = graphicsXMin;
        buffer[offset++] = graphicsYMin;
        buffer[offset++] = graphicsXMax;
        buffer[offset++] = graphicsYMax;
        // 9 分割なし・描画命令あり・cacheAsBitmap と同じ描き方
        // no scale9Grid, drawable, drawn the same way as cacheAsBitmap
        buffer[offset++] = 0;
        buffer[offset++] = 1;
        buffer[offset++] = 2;
        buffer[offset++] = +source.uniqueKey;
        buffer[offset++] = source.cacheKey;
        buffer[offset++] = renderXScale;
        buffer[offset++] = renderYScale;
        buffer[offset++] = source.owner.instanceId;

        // Shape と同じく、キャッシュが無いときだけ描画命令を送る
        // As with Shape, send the drawing commands only when there is no cache
        if (source.$cache && !source.$cache.has(source.uniqueKey)) {
            source.$cache = null;
        }
        const cache = source.$cache
            ? source.$cache.get(source.$cacheKeyString)
            : $cacheStore.get(source.uniqueKey, source.$cacheKeyString);
        if (cache) {
            if (!source.$cache) {
                source.$cache = $cacheStore.getById(source.uniqueKey);
                source.$cache.set(source.uniqueKey, true);
            }
            buffer[offset++] = 1;
            if (source.usedTick !== tick) {
                source.usedTick = tick;
                hitShapes.push(source);
            }
        } else {
            blocked = true;
            buffer[offset++] = 0;
            buffer[offset++] = commands.length;
            renderQueue.offset = offset;
            const rest = commands.length + 2 + (count - index) * IMAGE_RECORD_LENGTH;
            if (buffer.length < offset + rest) {
                renderQueue.resize(rest);
                buffer = renderQueue.buffer;
            }
            buffer.set(commands, offset);
            offset += commands.length;
            $cacheStore.set(source.uniqueKey, source.$cacheKeyString, true);
            source.$cache = null;
        }

        // blend, filter
        buffer[offset++] = blendNumber;
        buffer[offset++] = 0;
    }
    renderQueue.offset = offset;

    // 描画命令を送ったときは、親の入れ物に描画データを覚えさせない (Shape と同じ)。
    // キャッシュを使った画像は、使い回すときにキャッシュが残っているか調べるために覚えさせる
    // After sending drawing commands, keep parent containers from storing their records (same as Shape).
    // Images drawn from a cache are kept so that reuse can check the cache still remains
    if (blocked) {
        $renderRecordState.block++;
        for (let idx = hitShapesStart; idx < hitShapes.length; ++idx) {
            const source = hitShapes[idx] as IShapeBatchSource;
            source.usedTick = -1;
        }
        hitShapes.length = hitShapesStart;
    } else if (!changed) {
        // 止まっているあいだは、次の回にこの描画データを写す
        // While nothing moves, the next pass copies this render data
        const length = offset - recordStart;
        let record = shape_batch.$renderRecord;
        if (!record || record.length < length) {
            record = shape_batch.$renderRecord = new Float32Array(length);
        }
        record.set(renderQueue.buffer.subarray(recordStart, offset));
        shape_batch.$renderRecordLength = length;
        storeInput(input, matrix, color_transform, renderer_width, renderer_height, rendererScale);
        storeOwnTransform(input, shape_batch);
        const recordSources = shape_batch.$renderRecordSources;
        recordSources.length = 0;
        for (let idx = hitShapesStart; idx < hitShapes.length; ++idx) {
            recordSources.push(hitShapes[idx] as IShapeBatchSource);
        }
        shape_batch.$renderRecordValid = true;
    }

    if (tColorTransform !== color_transform) {
        ColorTransform.release(tColorTransform);
    }
    if (tMatrix !== matrix) {
        Matrix.release(tMatrix);
    }
};
