import type { DisplayObject } from "../../DisplayObject";
import type { DisplayObjectContainer } from "../../DisplayObjectContainer";
import type { Shape } from "../../Shape";
import type { ShapeBatch } from "../../ShapeBatch";
import type { IRenderCacheHolder } from "../../interface/IRenderCacheHolder";
import type { TextField } from "@next2d/text";
import type { Video } from "@next2d/media";
import { execute as displayObjectGetRawColorTransformUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawColorTransformUseCase";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { execute as shapeGenerateRenderQueueUseCase } from "../../Shape/usecase/ShapeGenerateRenderQueueUseCase";
import { execute as shapeGenerateClipQueueUseCase } from "../../Shape/usecase/ShapeGenerateClipQueueUseCase";
import { execute as textFieldGenerateRenderQueueUseCase } from "../../TextField/usecase/TextFieldGenerateRenderQueueUseCase";
import { execute as videoGenerateRenderQueueUseCase } from "../../Video/usecase/VideoGenerateRenderQueueUseCase";
import { execute as shapeBatchGenerateRenderQueueUseCase } from "../../ShapeBatch/usecase/ShapeBatchGenerateRenderQueueUseCase";
import { execute as displayObjectIsMaskReflectedInDisplayUseCase } from "../../DisplayObject/usecase/DisplayObjectIsMaskReflectedInDisplayUseCase";
import { execute as displayObjectContainerGenerateClipQueueUseCase } from "../../DisplayObjectContainer/usecase/DisplayObjectContainerGenerateClipQueueUseCase";
import { execute as displayObjectBlendToNumberService } from "../../DisplayObject/service/DisplayObjectBlendToNumberService";
import { execute as displayObjectContainerGetLayerBoundsUseCase } from "./DisplayObjectContainerGetLayerBoundsUseCase";
import { execute as displayObjectContainerClipLayerBoundsService } from "../service/DisplayObjectContainerClipLayerBoundsService";
import { execute as displayObjectContainerFitLayerScaleService } from "../service/DisplayObjectContainerFitLayerScaleService";
import { execute as displayObjectContainerGetLayerScaleUseCase } from "./DisplayObjectContainerGetLayerScaleUseCase";
import { execute as displayObjectContainerCalcBoundsMatrixUseCase } from "../../DisplayObjectContainer/usecase/DisplayObjectContainerCalcBoundsMatrixUseCase";
import { execute as displayObjectContainerRenderRecordIsSameAssignedService } from "../service/DisplayObjectContainerRenderRecordIsSameAssignedService";
import { execute as displayObjectContainerRenderRecordIsSameInputService } from "../service/DisplayObjectContainerRenderRecordIsSameInputService";
import { execute as displayObjectContainerRenderRecordStoreService } from "../service/DisplayObjectContainerRenderRecordStoreService";
import { execute as displayObjectContainerIsRenderCacheAliveService } from "../service/DisplayObjectContainerIsRenderCacheAliveService";
import { stage } from "../../Stage";
import { renderQueue } from "@next2d/render-queue";
import { $cacheStore } from "@next2d/cache";
import {
    $getBoundsArray,
    $poolBoundsArray,
    $RENDERER_CONTAINER_TYPE,
    $RENDERER_RECORD_TYPE,
    $RENDER_RECORD_ID_MIN_LENGTH,
    $getFloat32Array8,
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
 * @description filterレイヤーのスケール取得用の再利用バッファ
 *              Reusable buffer for filter layer scale retrieval
 *
 * @type {Float32Array}
 * @private
 */
const $layerScale: Float32Array = new Float32Array(2);

/**
 * @description レイヤーの中の子に、画面の大きさの代わりに渡す値。子の座標はレイヤーの左上が基準になるので、
 *              画面の大きさで画面外と判定すると、左や上にはみ出したレイヤーの右端・下端の子が消える。
 *              レイヤーは中身をすべて含む大きさなので、右と下の判定は要らない。レイヤーの大きさを渡すと、
 *              中身が動くたびに値が変わり、動いていない子の描画データまで作り直しになる
 *              Passed to children inside a layer in place of the screen size. Their coordinates are relative to the
 *              layer's top-left corner, so culling against the screen drops children near the right and bottom of a
 *              layer crossing the left or top edge. A layer covers all of its content, so no right or bottom culling
 *              is needed. Passing the layer size would change as the content moves and rebuild unchanged children
 * @type {number}
 * @private
 */
const $LAYER_VIEW_SIZE: number = Infinity;

/**
 * @description レイヤーに描く中身が無いか。子がすべて非表示か空のとき、範囲は大きさ 0 か、裏返ったままになる。
 *              そのまま送ると、WebGPU では大きさ 0 の一時テクスチャが検証エラーになり、
 *              同じコマンドバッファの描画 (新しく作ったキャッシュを含む) がすべて捨てられる。
 *              Whether the layer has nothing to draw. When every child is hidden or empty, the bounds are zero-sized
 *              or stay inverted. If sent as is, WebGPU rejects the zero-sized temporary texture and drops
 *              everything in the same command buffer, including newly created caches.
 *
 * @param  {Float32Array} bounds
 * @return {boolean}
 * @method
 * @private
 */
const $isEmptyLayer = (bounds: Float32Array): boolean =>
{
    return !(bounds[2] > bounds[0] && bounds[3] > bounds[1]);
};

/**
 * @description renderer workerに渡すコンテナの描画データを生成
 *              Generate rendering data of the container to be passed to the renderer worker
 *
 * @param  {DisplayObjectContainer} display_object_container
 * @param  {ImageBitmap[]} image_bitmaps
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @return {void}
 * @method
 * @private
 */
export const execute = <P extends DisplayObjectContainer>(
    display_object_container: P,
    image_bitmaps: ImageBitmap[],
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number,
    in_filter_layer: boolean = false
): void => {

    // 中身が変わらず、入力も前と同じで、中のキャッシュも残っていれば、覚えた描画データを中身ごと写す
    // If nothing inside changed, the inputs are the same and the caches inside remain,
    // copy the stored render record of the whole subtree
    if (display_object_container.$changed) {
        // 変わった入れ物の記録は古い。ここで捨てないと、captureToCanvas のように単独で描いて
        // changed が下りたあと、次の描画で古い記録を写してしまう
        // The record of a changed container is out of date. Unless it is dropped here, generating the
        // container alone (captureToCanvas) clears changed and the next pass copies the old record
        display_object_container.$renderRecordValid = false;
    } else if (display_object_container.$renderRecordValid) {
        if (displayObjectContainerRenderRecordIsSameInputService(
            display_object_container, matrix, color_transform,
            renderer_width, renderer_height, in_filter_layer
        ) && displayObjectContainerIsRenderCacheAliveService(display_object_container)
            && displayObjectContainerRenderRecordIsSameAssignedService(display_object_container)
        ) {
            const length = display_object_container.$renderRecordLength;
            if (length >= $RENDER_RECORD_ID_MIN_LENGTH) {
                // 番号を付けて、Worker でも前の結果を使い回せるようにする
                // Attach the id so that the worker can reuse its previous result too
                renderQueue.push4(1, $RENDERER_RECORD_TYPE, display_object_container.$renderRecordId, length);
            }
            const offset = renderQueue.offset;
            if (renderQueue.buffer.length < offset + length) {
                renderQueue.resize(length);
            }
            renderQueue.buffer.set((display_object_container.$renderRecord as Float32Array).subarray(0, length), offset);
            renderQueue.offset = offset + length;
            $renderRecordState.reused = true;

            // 親の入れ物も、中の Shape のキャッシュを調べられるように一覧へ加える
            // Add the Shapes inside to the list so that the parent container can check their caches too
            const shapes = display_object_container.$renderRecordShapes as IRenderCacheHolder[];
            const hitShapes = $renderRecordState.hitShapes;
            for (let idx = 0; idx < shapes.length; ++idx) {
                hitShapes.push(shapes[idx]);
            }
            const assigned = display_object_container.$renderRecordAssigned;
            if (assigned) {
                for (let idx = 0; idx < assigned.length; ++idx) {
                    $renderRecordState.assigned.push(assigned[idx]);
                }
            }
            return ;
        }
        // 入力が変わったか、中のキャッシュが消えたので、作り終えたときにすぐには覚え直さない
        // The inputs changed or a cache inside was removed, so the record is not stored again right after this generation
        display_object_container.$renderRecordValid = false;
        display_object_container.$renderRecordStale = true;
    }

    if (!display_object_container.visible) {
        renderQueue.push1(0);
        return ;
    }

    // transformed ColorTransform(tColorTransform)
    // タイムライン上に置かれていないもの(placeObject が無く placeId が -1)は、getter と同じ値を直接読む。
    // 毎フレーム全ノードで呼ぶため、関数呼び出しを省く(JIT の無い環境で効く)
    // Read the same value the getter returns directly for objects not placed on a timeline.
    const timelinePlaced = display_object_container.placeObject !== null
        || display_object_container.placeId !== -1;
    const rawColor = display_object_container.$colorTransform
        ? display_object_container.$colorTransform.rawData
        : timelinePlaced
            ? displayObjectGetRawColorTransformUseCase(display_object_container)
            : null;
    let tColorTransform = rawColor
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

    const children = display_object_container.children;
    if (!children.length) {
        if (tColorTransform !== color_transform) {
            ColorTransform.release(tColorTransform);
        }
        renderQueue.push1(0);
        return ;
    }

    // transformed matrix(tMatrix)
    const rawMatrix = display_object_container.$matrix
        ? display_object_container.$matrix.rawData
        : timelinePlaced
            ? displayObjectGetRawMatrixUseCase(display_object_container)
            : null;
    let tMatrix = rawMatrix
        && (rawMatrix[0] !== 1 || rawMatrix[1] !== 0
        || rawMatrix[2] !== 0 || rawMatrix[3] !== 1
        || rawMatrix[4] !== 0 || rawMatrix[5] !== 0)
        ? Matrix.multiply(matrix, rawMatrix)
        : matrix;

    // size zero
    if (!tMatrix[0] && !tMatrix[1]
        || !tMatrix[2] && !tMatrix[3]
    ) {
        if (tColorTransform !== color_transform) {
            ColorTransform.release(tColorTransform);
        }
        if (tMatrix !== matrix) {
            Matrix.release(tMatrix);
        }
        renderQueue.push1(0);
        return ;
    }

    const startOffset = renderQueue.offset;
    renderQueue.push2(1, $RENDERER_CONTAINER_TYPE);

    // blendMode
    const blendMode = display_object_container.$blendMode
        || (timelinePlaced ? display_object_container.blendMode : "normal");
    renderQueue.push1(blendMode === "normal" ? 11 : displayObjectBlendToNumberService(blendMode));

    // filters (getter と同じ値)
    // filters (same value as the getter)
    const containerFilters = display_object_container.$filters
        || (timelinePlaced ? display_object_container.filters : null);

    // cacheAsBitmap: フィルターキャッシュ形式でコンテナ全体をビットマップキャッシュ
    // キャッシュには自身の位置・回転を含めず、スケールだけを解像度として反映する。
    // 位置・回転・反転は毎フレームの行列でかかるので、動かしてもキャッシュヒットのまま表示に反映される
    // The cache holds no position or rotation of its own, only the scale as its resolution. They are applied
    // by the matrix every frame, so moving the container shows up while the cache stays valid
    // 親がfilter等の中間レイヤー内にいる場合、filter layer 側で layerScale倍の
    // 解像度を確保してから最終compose時に 1/layerScale で縮小合成する仕組みによって
    // cacheAsBitmap子のテクスチャが親layerに収まる (issue #274 根本対応)。
    const cacheMatrix = display_object_container.cacheAsBitmap;
    if (cacheMatrix) {

        // cacheStoreキー用のinstanceId文字列(遅延メモ化)。uniqueKeyは流用不可
        const idString = display_object_container.$instanceIdString
            || (display_object_container.$instanceIdString = `${display_object_container.instanceId}`);

        const m = cacheMatrix.rawData;
        const cacheScaleX = Math.sqrt(m[0] * m[0] + m[1] * m[1]);
        const cacheScaleY = Math.sqrt(m[2] * m[2] + m[3] * m[3]);

        const ownScaleX = rawMatrix
            ? Math.sqrt(rawMatrix[0] * rawMatrix[0] + rawMatrix[1] * rawMatrix[1])
            : 1;
        const ownScaleY = rawMatrix
            ? Math.sqrt(rawMatrix[2] * rawMatrix[2] + rawMatrix[3] * rawMatrix[3])
            : 1;

        // Shape/TextFieldと同様にstage.rendererScaleを使用
        // matrixから抽出すると親のアニメーション（スケール変動）でキーが揺れて
        // 毎フレームcache MISSが発生する原因になる
        const rendererScale = stage.rendererScale;

        // コンポジットスケール = cacheScale × ownScale × rendererScale
        const renderScaleX = cacheScaleX * ownScaleX * rendererScale;
        const renderScaleY = cacheScaleY * ownScaleY * rendererScale;
        const xRounded = Math.round(renderScaleX * 100) / 100;
        const yRounded = Math.round(renderScaleY * 100) / 100;

        const bitmapCacheKey = $cacheStore.generateKeys(
            xRounded, yRounded, tColorTransform[7]
        );

        // 固定プロパティ名で最新のキーのみ保存（古いキーが蓄積されないようにする）
        // レンダラーも最新のfKeyのみ保持するため、キーの一致を保証
        const bitmapCache = $cacheStore.get(
            idString,
            "bitmapKey"
        ) === bitmapCacheKey;

        // コンテナ自身のフィルター境界を収集
        const cacheFilters = containerFilters;
        const cacheFilterBounds = $getBoundsArray(0, 0, 0, 0);
        if (cacheFilters) {
            for (let idx = 0; idx < cacheFilters.length; idx++) {
                const filter = cacheFilters[idx];
                if (!filter || !filter.canApplyFilter()) {
                    continue;
                }
                filter.getBounds(cacheFilterBounds);
            }
        }

        if (bitmapCache) {

            // cacheAsBitmap cache hit: 子要素走査をスキップして高速パス
            // Shapeと同様に親matrixをレンダラーに渡し、描画時にcacheScaleで補正
            const cachedLocalBounds = $cacheStore.get(
                idString, "bLocalBounds"
            ) as Float32Array | null;

            if (cachedLocalBounds) {
                // キャッシュを作った時の描画スケール。キーは丸めた値なので、今の値とはわずかに違うことがある
                // The scale the cache was drawn at. The key is rounded, so it may differ slightly from the current one
                const cachedScaleX = cachedLocalBounds[4];
                const cachedScaleY = cachedLocalBounds[5];

                // 通常: matrixにcacheScaleを乗算。レンダラで matrix/renderScale → cacheScale成分が反映される。
                // issue #274: 親がfilter layer を持ち、layer を cacheScale 倍解像度で確保している場合は、
                // 親のtMatrix に既に layerScale (=cacheScale) が掛かっているため、cacheScale 乗算を省略して
                // 合成 scale=1 で layer にちょうど収まるようにする。
                const hitMatrixScaleX = in_filter_layer ? 1 : cacheScaleX;
                const hitMatrixScaleY = in_filter_layer ? 1 : cacheScaleY;
                const hitA = tMatrix[0] * hitMatrixScaleX;
                const hitB = tMatrix[1] * hitMatrixScaleX;
                const hitC = tMatrix[2] * hitMatrixScaleY;
                const hitD = tMatrix[3] * hitMatrixScaleY;

                // キャッシュ左上のスクリーン座標を計算（Shapeと同じ方式）
                const localOriginX = cachedLocalBounds[0] / cachedScaleX;
                const localOriginY = cachedLocalBounds[1] / cachedScaleY;
                renderQueue.push27(1,
                    0, 0, // layerWidth/Height: HIT時は未使用
                    2, 1, display_object_container.instanceId, bitmapCacheKey,
                    cacheFilterBounds[0], cacheFilterBounds[1], cacheFilterBounds[2], cacheFilterBounds[3],
                    cachedScaleX, cachedScaleY,
                    hitA, hitB, hitC, hitD,
                    hitA * localOriginX + hitC * localOriginY + tMatrix[4],
                    hitB * localOriginX + hitD * localOriginY + tMatrix[5],
                    tColorTransform[0], tColorTransform[1], tColorTransform[2], tColorTransform[3],
                    tColorTransform[4], tColorTransform[5], tColorTransform[6], tColorTransform[7]
                );

                $poolBoundsArray(cacheFilterBounds);

                if (tColorTransform !== color_transform) {
                    ColorTransform.release(tColorTransform);
                }
                if (tMatrix !== matrix) {
                    Matrix.release(tMatrix);
                }
                return ;
            }
            // cachedLocalBoundsがない場合はMISSにフォールスルー
        }

        // cacheAsBitmap cache miss: 初回描画
        // 描画スケールだけをかけたローカル空間でキャッシュを生成する（親と自身の位置・回転は含まない）

        // フィルターパラメータを収集
        // このパスは $updated を消費しないため、フラグは維持したまま $buffer のみ最新化する
        let cacheFilterParamsLength = 0;
        if (cacheFilters) {
            for (let idx = 0; idx < cacheFilters.length; idx++) {
                const filter = cacheFilters[idx];
                if (!filter || !filter.canApplyFilter()) {
                    continue;
                }
                if (filter.$updated || !filter.$buffer) {
                    filter.$buffer = filter.toNumberArray();
                }
                cacheFilterParamsLength += filter.$buffer.length;
            }
        }

        // キャッシュ描画用のmatrix: cacheScale × ownScale × rendererScale（対角行列）
        const localMatrix = $getFloat32Array6(
            renderScaleX, 0,
            0, renderScaleY,
            0, 0
        );
        const localLayerBounds = displayObjectContainerGetLayerBoundsUseCase(
            display_object_container, localMatrix, false
        );

        // 表示している子が 1 つも無いと、範囲は裏返ったまま、空の入れ物だけなら大きさ 0 で返る。
        // 無限大や大きさ 0 のキャッシュを作らせない
        // With no visible child the bounds stay inverted, and with only empty containers they are zero-sized.
        // Do not create a cache of infinite or zero size
        if ($isEmptyLayer(localLayerBounds)) {
            $poolFloat32Array6(localMatrix);
            renderQueue.offset = startOffset;
            renderQueue.push1(0);
            $poolBoundsArray(localLayerBounds);
            $poolBoundsArray(cacheFilterBounds);
            if (tColorTransform !== color_transform) {
                ColorTransform.release(tColorTransform);
            }
            if (tMatrix !== matrix) {
                Matrix.release(tMatrix);
            }
            return ;
        }

        const localLayerWidth = Math.ceil(Math.abs(localLayerBounds[2] - localLayerBounds[0]));
        const localLayerHeight = Math.ceil(Math.abs(localLayerBounds[3] - localLayerBounds[1]));

        // HITパスと同じ規則: filter layer 内では cacheScale 乗算を省略
        const missMatrixScaleX = in_filter_layer ? 1 : cacheScaleX;
        const missMatrixScaleY = in_filter_layer ? 1 : cacheScaleY;
        const missA = tMatrix[0] * missMatrixScaleX;
        const missB = tMatrix[1] * missMatrixScaleX;
        const missC = tMatrix[2] * missMatrixScaleY;
        const missD = tMatrix[3] * missMatrixScaleY;

        // Shapeと同じ方式でスクリーン座標を計算
        const localOriginX = localLayerBounds[0] / renderScaleX;
        const localOriginY = localLayerBounds[1] / renderScaleY;
        renderQueue.push28(
            1,
            localLayerWidth, localLayerHeight,
            2, 0, display_object_container.instanceId, bitmapCacheKey,
            cacheFilterBounds[0], cacheFilterBounds[1], cacheFilterBounds[2], cacheFilterBounds[3],
            renderScaleX, renderScaleY,
            missA, missB, missC, missD,
            missA * localOriginX + missC * localOriginY + tMatrix[4],
            missB * localOriginX + missD * localOriginY + tMatrix[5],
            tColorTransform[0], tColorTransform[1], tColorTransform[2], tColorTransform[3],
            tColorTransform[4], tColorTransform[5], tColorTransform[6], tColorTransform[7],
            cacheFilterParamsLength
        );
        if (cacheFilterParamsLength > 0 && cacheFilters) {
            $pushFilterBuffers(cacheFilters);
        }

        // 子要素の描画マトリクスをローカル空間に切り替え、layerBoundsオフセットで原点を調整
        if (tMatrix !== matrix) {
            Matrix.release(tMatrix);
        }
        tMatrix = localMatrix;
        tMatrix[4] = -localLayerBounds[0];
        tMatrix[5] = -localLayerBounds[1];
        renderer_width = renderer_height = $LAYER_VIEW_SIZE;

        if (tColorTransform !== color_transform) {
            ColorTransform.release(tColorTransform);
        }
        tColorTransform = $getFloat32Array8(1, 1, 1, 1, 0, 0, 0, 0);

        // HIT時の高速パス用にローカルバウンズと描画スケールをキャッシュ（poolする前に保存）
        $cacheStore.set(
            idString,
            "bLocalBounds",
            new Float32Array([
                localLayerBounds[0], localLayerBounds[1], localLayerBounds[2], localLayerBounds[3],
                renderScaleX, renderScaleY
            ])
        );

        $poolBoundsArray(localLayerBounds);
        $poolBoundsArray(cacheFilterBounds);

        $cacheStore.set(
            idString,
            "bitmapKey", bitmapCacheKey
        );

    } else {

        // filters
        const filters = containerFilters;
        if (filters) {

            // cacheStoreキー用のinstanceId文字列(遅延メモ化)。uniqueKeyは流用不可
            const idString = display_object_container.$instanceIdString
                || (display_object_container.$instanceIdString = `${display_object_container.instanceId}`);

            const filterKey = $cacheStore.generateFilterKeys(
                tMatrix[0], tMatrix[1], tMatrix[2], tMatrix[3]
            );
            const cachedFilterKey = $cacheStore.get(
                idString,
                "filterKey"
            );
            const filterCache = cachedFilterKey === filterKey;

            const bounds = $getBoundsArray(0, 0, 0, 0);
            const paramsLength = $prepareFilterBuffers(filters, bounds, display_object_container);
            let updated = $getFilterUpdated();

            const useFilfer = paramsLength > 0;
            if (useFilfer) {

                // 中身が変わったときだけ作り直す。位置・透明度・ブレンドは、結果を重ねるときにかかる。
                // マスクは別の入れ物に置かれていることがあり、その変更はこの入れ物に伝わらない
                // Redraw only when the picture inside changed. The position, alpha and blend mode apply when the result
                // is composited. A mask may live in another container, whose changes do not reach this one
                if (!updated) {
                    updated = display_object_container.$contentChanged
                        || Boolean(display_object_container.mask && display_object_container.mask.$changed);
                }

                const layerBounds = displayObjectContainerGetLayerBoundsUseCase(
                    display_object_container, matrix
                );

                if ($isEmptyLayer(layerBounds)) {
                    renderQueue.offset = startOffset;
                    renderQueue.push1(0);
                    $poolBoundsArray(layerBounds);
                    $poolBoundsArray(bounds);
                    if (tColorTransform !== color_transform) {
                        ColorTransform.release(tColorTransform);
                    }
                    if (tMatrix !== matrix) {
                        Matrix.release(tMatrix);
                    }
                    return ;
                }

                // 子孫にcacheAsBitmapを持つ要素があれば、そのスケールに合わせて
                // filterレイヤーの解像度を引き上げる。これにより親レイヤー内で
                // 子のcacheScale倍テクスチャが端まで収まる (issue #274 発展対応)。
                // サブツリーのscale/構造変化は必ずchangedを立てる(=updatedになる)ため、
                // 未更新時は前フレームのキャッシュ値を使い全サブツリー再帰をスキップする。
                let layerScaleX = display_object_container.$layerScaleX;
                let layerScaleY = display_object_container.$layerScaleY;
                if (updated || layerScaleX === -1) {
                    $layerScale[0] = 1;
                    $layerScale[1] = 1;
                    displayObjectContainerGetLayerScaleUseCase(
                        display_object_container, $layerScale
                    );
                    layerScaleX = $layerScale[0];
                    layerScaleY = $layerScale[1];
                    display_object_container.$layerScaleX = layerScaleX;
                    display_object_container.$layerScaleY = layerScaleY;
                }

                const fullWidth  = Math.abs(layerBounds[2] - layerBounds[0]) * layerScaleX;
                const fullHeight = Math.abs(layerBounds[3] - layerBounds[1]) * layerScaleY;

                // テクスチャの上限を超える大きさは、縮めて描いてフィルターをかけ、重ねるときに引き伸ばす。
                // 使い回すときは、結果を作ったときの縮小率を使う
                // Beyond the texture limit, draw and filter at a reduced size and stretch the result when compositing.
                // A reused result keeps the ratio it was made with
                const useCache = filterCache && !updated;
                if (!useCache) {
                    display_object_container.$layerRatio = displayObjectContainerFitLayerScaleService(
                        fullWidth, fullHeight, bounds, tMatrix, stage.$maxTextureSize
                    );
                }
                const ratio = display_object_container.$layerRatio;
                const layerWidth  = Math.ceil(fullWidth  * ratio);
                const layerHeight = Math.ceil(fullHeight * ratio);

                if (useCache) {

                    // キャッシュがあって、変更がなければキャッシュを使用
                    renderQueue.push26(1,
                        layerWidth, layerHeight,
                        1, 1, display_object_container.instanceId, filterKey,
                        bounds[0], bounds[1], bounds[2], bounds[3],
                        tMatrix[0] * ratio, tMatrix[1] * ratio, tMatrix[2] * ratio, tMatrix[3] * ratio,
                        layerBounds[0], layerBounds[1],
                        1 / ratio,
                        tColorTransform[0], tColorTransform[1], tColorTransform[2], tColorTransform[3],
                        tColorTransform[4], tColorTransform[5], tColorTransform[6], tColorTransform[7]
                    );

                    $poolBoundsArray(layerBounds);
                    $poolBoundsArray(bounds);

                    if (tColorTransform !== color_transform) {
                        ColorTransform.release(tColorTransform);
                    }
                    if (tMatrix !== matrix) {
                        Matrix.release(tMatrix);
                    }
                    return ;
                }

                // filterCache && updated の場合は MISS パスへフォールスルー。
                // Main は直後の set("filterKey", ...) で上書きされ、Worker 側は
                // ContextContainerEndLayerUseCase 内で旧 fTexture を解放してから
                // 新しいテクスチャを保存するため、ここでの removeById/$removeIds.push は
                // 不要。push してしまうと、Worker が同フレームで作成した新キャッシュを
                // 次フレーム冒頭で wipe してしまい、その次の HIT で無描画になる。

                renderQueue.push27(
                    1,
                    layerWidth, layerHeight,
                    1, 0, display_object_container.instanceId, filterKey,
                    bounds[0], bounds[1], bounds[2], bounds[3],
                    tMatrix[0] * ratio, tMatrix[1] * ratio, tMatrix[2] * ratio, tMatrix[3] * ratio,
                    layerBounds[0], layerBounds[1],
                    1 / ratio,
                    tColorTransform[0], tColorTransform[1], tColorTransform[2], tColorTransform[3],
                    tColorTransform[4], tColorTransform[5], tColorTransform[6], tColorTransform[7],
                    paramsLength
                );
                $pushFilterBuffers(filters, display_object_container);

                // 子は、レイヤーの解像度 (layerScale と縮小率) に合わせた座標で描く
                // Children are drawn in the coordinates of the layer resolution (layerScale and the ratio)
                const childScaleX = layerScaleX * ratio;
                const childScaleY = layerScaleY * ratio;
                const fa0 = tMatrix[0] * childScaleX;
                const fa1 = tMatrix[1] * childScaleX;
                const fa2 = tMatrix[2] * childScaleY;
                const fa3 = tMatrix[3] * childScaleY;
                const faTx = (tMatrix[4] - layerBounds[0]) * childScaleX;
                const faTy = (tMatrix[5] - layerBounds[1]) * childScaleY;

                if (tMatrix !== matrix) {
                    Matrix.release(tMatrix);
                }
                tMatrix = $getFloat32Array6(fa0, fa1, fa2, fa3, faTx, faTy);
                display_object_container.$contentChanged = false;
                renderer_width = renderer_height = $LAYER_VIEW_SIZE;

                if (tColorTransform !== color_transform) {
                    ColorTransform.release(tColorTransform);
                }

                tColorTransform = $getFloat32Array8(1, 1, 1, 1, 0, 0, 0, 0);

                $poolBoundsArray(layerBounds);

                $cacheStore.set(
                    idString,
                    "filterKey", filterKey
                );

            } else {
                if (blendMode === "normal") {
                    renderQueue.push1(0);
                } else {

                    // ブレンドモードのみのLayerモード
                    const layerBounds = displayObjectContainerCalcBoundsMatrixUseCase(
                        display_object_container,
                        matrix, true
                    );

                    // 描画先より大きいときは、見える範囲だけのレイヤーにする
                    // When larger than the destination, make a layer of the visible part only
                    const isClipped = displayObjectContainerClipLayerBoundsService(
                        layerBounds, renderer_width, renderer_height
                    );
                    if ($isEmptyLayer(layerBounds)) {
                        renderQueue.offset = startOffset;
                        renderQueue.push1(0);
                        $poolBoundsArray(layerBounds);
                        $poolBoundsArray(bounds);
                        if (tColorTransform !== color_transform) {
                            ColorTransform.release(tColorTransform);
                        }
                        if (tMatrix !== matrix) {
                            Matrix.release(tMatrix);
                        }
                        return ;
                    }

                    const layerXMin = layerBounds[0];
                    const layerYMin = layerBounds[1];

                    renderQueue.push18(
                        1,
                        Math.ceil(Math.abs(layerBounds[2] - layerXMin)),
                        Math.ceil(Math.abs(layerBounds[3] - layerYMin)),
                        0, // not use filter,
                        tMatrix[0], tMatrix[1], tMatrix[2], tMatrix[3], layerXMin, layerYMin,
                        tColorTransform[0], tColorTransform[1], tColorTransform[2], tColorTransform[3],
                        tColorTransform[4], tColorTransform[5], tColorTransform[6], tColorTransform[7]
                    );

                    const a0 = tMatrix[0];
                    const a1 = tMatrix[1];
                    const a2 = tMatrix[2];
                    const a3 = tMatrix[3];
                    const adjustedTx1 = tMatrix[4] - layerXMin;
                    const adjustedTy1 = tMatrix[5] - layerYMin;

                    if (tMatrix !== matrix) {
                        Matrix.release(tMatrix);
                    }
                    tMatrix = $getFloat32Array6(a0, a1, a2, a3, adjustedTx1, adjustedTy1);
                    renderer_width  = isClipped ? Math.ceil(layerBounds[2] - layerXMin) : $LAYER_VIEW_SIZE;
                    renderer_height = isClipped ? Math.ceil(layerBounds[3] - layerYMin) : $LAYER_VIEW_SIZE;
                    $poolBoundsArray(layerBounds);

                    if (tColorTransform !== color_transform) {
                        ColorTransform.release(tColorTransform);
                    }
                    tColorTransform = $getFloat32Array8(1, 1, 1, 1, 0, 0, 0, 0);
                }
            }

            $poolBoundsArray(bounds);
        } else {
            if (blendMode === "normal") {
                renderQueue.push1(0);
            } else {
                const layerBounds = displayObjectContainerCalcBoundsMatrixUseCase(
                    display_object_container,
                    matrix, true
                );

                // 描画先より大きいときは、見える範囲だけのレイヤーにする
                // When larger than the destination, make a layer of the visible part only
                const isClipped = displayObjectContainerClipLayerBoundsService(
                    layerBounds, renderer_width, renderer_height
                );
                if ($isEmptyLayer(layerBounds)) {
                    renderQueue.offset = startOffset;
                    renderQueue.push1(0);
                    $poolBoundsArray(layerBounds);
                    if (tColorTransform !== color_transform) {
                        ColorTransform.release(tColorTransform);
                    }
                    if (tMatrix !== matrix) {
                        Matrix.release(tMatrix);
                    }
                    return ;
                }

                const layerXMin2 = layerBounds[0];
                const layerYMin2 = layerBounds[1];

                renderQueue.push18(
                    1,
                    Math.ceil(Math.abs(layerBounds[2] - layerXMin2)),
                    Math.ceil(Math.abs(layerBounds[3] - layerYMin2)),
                    0, // not use filter,
                    tMatrix[0], tMatrix[1], tMatrix[2], tMatrix[3], layerXMin2, layerYMin2,
                    tColorTransform[0], tColorTransform[1], tColorTransform[2], tColorTransform[3],
                    tColorTransform[4], tColorTransform[5], tColorTransform[6], tColorTransform[7]
                );

                const b0 = tMatrix[0];
                const b1 = tMatrix[1];
                const b2 = tMatrix[2];
                const b3 = tMatrix[3];
                const adjustedTx2 = tMatrix[4] - layerXMin2;
                const adjustedTy2 = tMatrix[5] - layerYMin2;

                if (tMatrix !== matrix) {
                    Matrix.release(tMatrix);
                }
                tMatrix = $getFloat32Array6(b0, b1, b2, b3, adjustedTx2, adjustedTy2);
                renderer_width  = isClipped ? Math.ceil(layerBounds[2] - layerXMin2) : $LAYER_VIEW_SIZE;
                renderer_height = isClipped ? Math.ceil(layerBounds[3] - layerYMin2) : $LAYER_VIEW_SIZE;
                $poolBoundsArray(layerBounds);

                if (tColorTransform !== color_transform) {
                    ColorTransform.release(tColorTransform);
                }
                tColorTransform = $getFloat32Array8(1, 1, 1, 1, 0, 0, 0, 0);
            }
        }

    } // end cacheAsBitmap else

    // mask
    // マスクが画面内に無いときは、描ける範囲が無いので子を 1 つも描かない。
    // マスク無し(0)として送るだけだと、マスクが効かずに子が全部描かれてしまう
    let maskOutsideViewport = false;
    // TextField と Video はマスクの形を持たないので、マスク無しとして描く。範囲だけを送ると、
    // 受け手が次の値を種別として読み、後ろの描画データがすべてずれる
    // TextField and Video have no mask shape, so draw without a mask. Sending only their bounds makes the
    // receiver read the next value as a type and shifts all of the following data
    const maskDisplayObject = display_object_container.mask;
    if (maskDisplayObject && !maskDisplayObject.isText && !maskDisplayObject.isVideo) {

        const bounds = displayObjectIsMaskReflectedInDisplayUseCase(
            maskDisplayObject,
            tMatrix,
            renderer_width,
            renderer_height
        );

        if (!bounds) {
            maskOutsideViewport = true;
            renderQueue.push1(0);
        } else {

            // マスクの描画範囲
            renderQueue.push5(1, bounds[0], bounds[1], bounds[2], bounds[3]);

            switch (true) {

                case maskDisplayObject.isContainerEnabled: // 0x00
                    displayObjectContainerGenerateClipQueueUseCase(
                        maskDisplayObject as DisplayObjectContainer,
                        tMatrix
                    );
                    break;

                case maskDisplayObject.isShape: // 0x01
                    shapeGenerateClipQueueUseCase(
                        maskDisplayObject as Shape,
                        tMatrix
                    );
                    break;

                default:
                    break;
            }
        }

        maskDisplayObject.$changed = false;
    } else {
        renderQueue.push1(0);
    }

    // children
    renderQueue.push1(children.length);

    // 自身が filter を発動した、または既に filter layer 内にいる場合は、
    // 子コンテナに伝播して cacheAsBitmap 合成scaleの二重適用を防ぐ
    const childInFilterLayer = in_filter_layer
        || Boolean(containerFilters && containerFilters.length);

    let clipDepth = 0;
    let canRenderMask = true;
    for (let idx = 0; idx < children.length; ++idx) {

        const child = children[idx] as DisplayObject;

        // 他のマスクになっているものと、マスクの形を持たない TextField / Video は、
        // タイムラインのマスクとしては送らない
        // Objects masking something else, and TextField / Video that have no mask shape,
        // are not sent as timeline masks
        const childClipDepth = child.isMask || child.isText || child.isVideo
            ? 0
            : child.clipDepth;
        renderQueue.push2(child.placeId, childClipDepth);

        // コンテナのマスクが画面外: 子もタイムラインのマスクも描かない（どちらも先頭の 0 で読み飛ばされる）
        // 変更は描いていないので changed は下ろさない（下ろすと、マスクが戻ったときに古い記録で描く）
        // The change was not drawn, so keep changed set; clearing it would reuse an old record when the mask returns
        if (maskOutsideViewport) {
            renderQueue.push1(0);
            continue;
        }

        // マスクオブジェクトは描画しない（hidden=0）
        if (child.isMask) {
            renderQueue.push1(0);
            child.$changed = false;
            continue;
        }

        if (clipDepth && child.placeId > clipDepth) {
            clipDepth = 0;
            canRenderMask = true;
        }

        // 上と同じ理由で changed は下ろさない
        // Keep changed set for the same reason as above
        if (!canRenderMask) {
            renderQueue.push1(0);
            continue;
        }

        if (child.clipDepth && !childClipDepth) {
            renderQueue.push1(0);
            child.$changed = false;
            continue;
        }

        if (childClipDepth) {
            clipDepth = childClipDepth;

            // マスクの描画開始判定
            const bounds = displayObjectIsMaskReflectedInDisplayUseCase(
                child,
                tMatrix,
                renderer_width,
                renderer_height
            );

            canRenderMask = bounds ? true : false;
            renderQueue.push1(+canRenderMask);

            if (!bounds) {
                child.$changed = false;
                continue;
            }

            renderQueue.push4(bounds[0], bounds[1], bounds[2], bounds[3]);
            switch (true) {

                case child.isContainerEnabled: // 0x00
                    displayObjectContainerGenerateClipQueueUseCase(
                        child as DisplayObjectContainer,
                        tMatrix
                    );
                    break;

                case child.isShape: // 0x01
                    shapeGenerateClipQueueUseCase(
                        child as Shape,
                        tMatrix
                    );
                    break;

                default:
                    break;
            }

            child.$changed = false;
            continue;
        }

        // 非表示の子は、各生成関数の先頭と同じく 0 だけを積む(関数を呼ばない)
        // A hidden child pushes only 0, exactly as each generator does first (without calling it)
        if (!child.visible
            && (child.isContainerEnabled || child.isShape || child.isText || child.isVideo || child.isShapeBatch)
        ) {
            renderQueue.push1(0);
            child.$changed = false;
            continue;
        }

        if (child.$transformAssigned) {
            $renderRecordState.assigned.push(child);
        }

        switch (true) {

            case child.isContainerEnabled: // 0x00
                if (child.$changed) {
                    // 変わった入れ物は覚えない。祖先も変わっているので、使い回すための記録も要らない。
                    // 次に作るときは、すぐに覚えられるか調べ直す
                    // A changed container is not stored, and its ancestors changed too, so no bookkeeping is needed.
                    // Next time, check right away whether it can be stored
                    // 前に描かれなかった変更が残っていて、祖先だけが変わっていないこともある。
                    // その祖先には覚えさせない（中のキャッシュの一覧がそろわないため）
                    // An ancestor may be unchanged when a change was left undrawn earlier.
                    // Keep it from being stored, because its list of caches inside would be incomplete
                    $renderRecordState.block++;
                    const hitShapesLength = $renderRecordState.hitShapes.length;
                    const assignedLength  = $renderRecordState.assigned.length;
                    (child as DisplayObjectContainer).$renderRecordValid = false;
                    (child as DisplayObjectContainer).$renderRecordSkip  = 0;
                    execute(
                        child as DisplayObjectContainer,
                        image_bitmaps,
                        tMatrix,
                        tColorTransform,
                        renderer_width,
                        renderer_height,
                        childInFilterLayer
                    );
                    $renderRecordState.hitShapes.length = hitShapesLength;
                    $renderRecordState.assigned.length  = assignedLength;
                } else {
                    const recordStart    = renderQueue.offset;
                    const blockBefore    = $renderRecordState.block;
                    const hitShapesStart = $renderRecordState.hitShapes.length;
                    const assignedStart  = $renderRecordState.assigned.length;
                    $renderRecordState.reused = false;
                    execute(
                        child as DisplayObjectContainer,
                        image_bitmaps,
                        tMatrix,
                        tColorTransform,
                        renderer_width,
                        renderer_height,
                        childInFilterLayer
                    );
                    if (!$renderRecordState.reused) {
                        if ((child as DisplayObjectContainer).$renderRecordSkip > 0) {
                            // 入力が変わったあとしばらくは、数を減らすだけにする。
                            // 前に使い回せないと分かった入れ物は、親にも使い回させない
                            // For a while after the inputs changed, only count down.
                            // A container found not reusable before keeps its parent from being reused
                            (child as DisplayObjectContainer).$renderRecordSkip--;
                            if ((child as DisplayObjectContainer).$renderRecordBlocked) {
                                $renderRecordState.block++;
                            }
                        } else {
                            displayObjectContainerRenderRecordStoreService(
                                child as DisplayObjectContainer,
                                recordStart,
                                blockBefore,
                                hitShapesStart,
                                tMatrix,
                                tColorTransform,
                                renderer_width,
                                renderer_height,
                                childInFilterLayer,
                                assignedStart
                            );
                        }
                    }
                    $renderRecordState.reused = false;
                }
                break;

            case child.isShape: // 0x01
                shapeGenerateRenderQueueUseCase(
                    child as Shape,
                    tMatrix,
                    tColorTransform,
                    renderer_width,
                    renderer_height
                );
                break;

            case child.isText: // 0x02
                textFieldGenerateRenderQueueUseCase(
                    child as TextField,
                    tMatrix,
                    tColorTransform,
                    renderer_width,
                    renderer_height
                );
                break;

            case child.isVideo: // 0x03
                videoGenerateRenderQueueUseCase(
                    child as Video,
                    image_bitmaps,
                    tMatrix,
                    tColorTransform,
                    renderer_width,
                    renderer_height
                );
                break;

            case child.isShapeBatch: // 0x00 (入れ物と同じ形 / same layout as a container)
                shapeBatchGenerateRenderQueueUseCase(
                    child as ShapeBatch,
                    tMatrix,
                    tColorTransform,
                    renderer_width,
                    renderer_height
                );
                break;

            default:
                break;

        }

        child.$changed = false;
    }

    if (tColorTransform !== color_transform) {
        ColorTransform.release(tColorTransform);
    }
    if (tMatrix !== matrix) {
        Matrix.release(tMatrix);
    }
};
