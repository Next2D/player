import { $context } from "../../RendererUtil";
import { $cacheStore } from "@next2d/cache";
import type { Node } from "@next2d/texture-packer";
import { execute as shapeRenderUseCase } from "../../Shape/usecase/ShapeRenderUseCase";
import { execute as shapeClipRenderUseCase } from "../../Shape/usecase/ShapeClipRenderUseCase";
import { execute as textFieldRenderUseCase } from "../../TextField/usecase/TextFieldRenderUseCase";
import { execute as videoRenderUseCase } from "../../Video/usecase/VideoRenderUseCase";
import { execute as displayObjectContainerRecordRenderUseCase } from "./DisplayObjectContainerRecordRenderUseCase";
import { execute as displayObjectContainerClipRenderUseCase } from "./DisplayObjectContainerClipRenderUseCase";
import { execute as displayObjectGetBlendModeService } from "../../DisplayObject/service/DisplayObjectGetBlendModeService";
import { execute as displayObjectReportErrorService } from "../../DisplayObject/service/DisplayObjectReportErrorService";
import { execute as displayObjectGetFilterColorTransformService } from "../../DisplayObject/service/DisplayObjectGetFilterColorTransformService";

/**
 * @type {Float32Array}
 * @const
 */
const $IDENTITY_MATRIX: Float32Array = new Float32Array([1, 0, 0, 1, 0, 0]);

/**
 * @type {Float32Array}
 * @const
 */
const $TRANSPARENT_COLOR: Float32Array = new Float32Array([1, 1, 1, 0, 0, 0, 0, 0]);

/**
 * @description cacheAsBitmapのキャッシュを、Shapeと同様にmatrix/renderScaleで描画します。
 *              Draw a cacheAsBitmap cache with matrix/renderScale, the same as Shape.
 *
 * @param  {Node} node
 * @param  {string} blend_mode
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} render_scale_x
 * @param  {number} render_scale_y
 * @return {void}
 * @method
 * @private
 */
const $drawCacheNode = (
    node: Node,
    blend_mode: ReturnType<typeof displayObjectGetBlendModeService>,
    matrix: Float32Array,
    color_transform: Float32Array,
    render_scale_x: number,
    render_scale_y: number
): void => {

    const a = matrix[0] / render_scale_x;
    const b = matrix[1] / render_scale_x;
    const c = matrix[2] / render_scale_y;
    const d = matrix[3] / render_scale_y;

    $context.globalAlpha = Math.min(Math.max(0, color_transform[3] + color_transform[7] / 255), 1);
    $context.globalCompositeOperation = blend_mode;
    $context.setTransform(a, b, c, d, matrix[4], matrix[5]);

    // 背景を読むブレンドは、この大きさの範囲で合成する。変換後のキャッシュが収まる大きさを渡す
    // Blends that read the backdrop work on an area of this size, so pass one that holds the transformed cache
    $context.drawDisplayObject(
        node, 0, 0,
        Math.abs(a) * node.w + Math.abs(c) * node.h,
        Math.abs(b) * node.w + Math.abs(d) * node.h,
        color_transform
    );
};

/**
 * @description DisplayObjectContainerの描画を実行します。
 *              Execute the drawing of DisplayObjectContainer.
 *
 * @param  {Float32Array} render_queue
 * @param  {number} index
 * @param  {ImageBitmap[]} [image_bitmaps=null]
 * @return {number}
 * @method
 * @protected
 */
export const execute = (
    render_queue: Float32Array,
    index: number,
    image_bitmaps: ImageBitmap[] | null
): number => {

    let endClipDepth = 0;
    let canRenderMask = true;

    // use layer
    const blendMode = displayObjectGetBlendModeService(render_queue[index++]);
    const useLayer  = Boolean(render_queue[index++]);

    // layer size
    let layerWidth  = 0;
    let layerHeight = 0;

    let useFilter = false;
    let useCacheAsBitmap = false;
    let uniqueKey = "";
    let filterKey = "";
    let cacheRenderScaleX = 1;
    let cacheRenderScaleY = 1;
    let filterBounds: Float32Array | null = null;
    let filterParams: Float32Array | null = null;
    let matrix: Float32Array | null = null;
    let colorTransform: Float32Array | null = null;
    // filter layer内部スケール (子孫のcacheAsBitmap最大値)。compose時に 1/layerScaleで縮小合成する。
    let layerScaleX = 1;
    let layerScaleY = 1;
    if (useLayer) {

        layerWidth  = render_queue[index++];
        layerHeight = render_queue[index++];

        const layerType = render_queue[index++]; // 0=blend, 1=filter, 2=cacheAsBitmap
        useFilter = layerType === 1;
        useCacheAsBitmap = layerType === 2;

        if (useCacheAsBitmap) {

            // cacheAsBitmapパス
            const cacheHit = Boolean(render_queue[index++]);
            uniqueKey = `${render_queue[index++]}`;
            filterKey = `${render_queue[index++]}`;

            // フィルター境界を読み取り
            filterBounds = render_queue.subarray(index, index + 4);
            index += 4;

            // renderScale（キャッシュ描画時のスケール）
            cacheRenderScaleX = render_queue[index++];
            cacheRenderScaleY = render_queue[index++];

            // 親matrix + スクリーン座標 (a, b, c, d, screenX, screenY)
            matrix = render_queue.subarray(index, index + 6);
            index += 6;

            colorTransform = render_queue.subarray(index, index + 8);
            index += 8;

            if (cacheHit) {
                // キャッシュ済み: Shapeと同様にmatrix/renderScaleで描画
                const cachedNode = $cacheStore.get(uniqueKey, "bNode") as Node;
                if (cachedNode) {
                    $drawCacheNode(
                        cachedNode, blendMode, matrix, colorTransform,
                        cacheRenderScaleX, cacheRenderScaleY
                    );
                }
                return index;
            }

            // 初回描画: フィルターパラメータをスキップ（アトラスパスでは不使用）
            index += render_queue[index] + 1;

        } else if (useFilter) {
            // フィルターパス: filterCache/uniqueKey/filterKey を読む
            const filterCache = Boolean(render_queue[index++]);
            uniqueKey = `${render_queue[index++]}`;
            filterKey = `${render_queue[index++]}`;
            if (filterCache) {
                filterBounds = render_queue.subarray(index, index + 4);
                index += 4;

                matrix = render_queue.subarray(index, index + 6);
                index += 6;

                // layerScale (HIT時は合成時のscale補正には未使用)
                index += 2;

                colorTransform = render_queue.subarray(index, index + 8);
                index += 8;

                // キャッシュされたフィルターテクスチャを描画
                $context.containerDrawCachedFilter(
                    blendMode, matrix, displayObjectGetFilterColorTransformService(colorTransform),
                    filterBounds, uniqueKey, filterKey
                );
                return index;
            }

            filterBounds = render_queue.subarray(index, index + 4);
            index += 4;

            matrix = render_queue.subarray(index, index + 6);
            index += 6;

            layerScaleX = render_queue[index++];
            layerScaleY = render_queue[index++];

            colorTransform = render_queue.subarray(index, index + 8);
            index += 8;

            const length = render_queue[index++];
            filterParams = render_queue.subarray(index, index + length);
            index += length;

        } else {
            // ブレンドのみパス: matrix + colorTransform
            matrix = render_queue.subarray(index, index + 6);
            index += 6;

            colorTransform = render_queue.subarray(index, index + 8);
            index += 8;
        }
    }

    // コンテナのフィルター/ブレンド用にレイヤーを開始
    let cacheNode: Node | null = null;
    if (useCacheAsBitmap) {
        // cacheAsBitmap: temp FBO作成→子要素描画→アトラスノードへコピー
        try {
            cacheNode = $context.containerBeginAtlasNode(layerWidth, layerHeight);
        } catch (error) {
            // アトラスに入らない大きさなど。中身を捨てる描画先で子を描き、後ろの描画を続ける
            // Too large for the atlas, for example. Draw the children into a target that is thrown away
            // and keep drawing what follows
            displayObjectReportErrorService(error);
            const maxSize = $context.renderMaxSize;
            $context.containerBeginLayer(
                Math.max(1, Math.min(layerWidth  || 1, maxSize)),
                Math.max(1, Math.min(layerHeight || 1, maxSize))
            );
        }
    } else if (useLayer) {
        $context.containerBeginLayer(layerWidth, layerHeight);
    }

    const useMaskDisplayObject = Boolean(render_queue[index++]);
    if (useMaskDisplayObject) {

        // これまでの描画データを描画して初期化
        $context.drawArraysInstanced();

        // 設定値を保存
        $context.save();

        // マスク描画の開始準備
        $context.beginMask();

        // マスクの範囲を設定
        $context.setMaskBounds(
            render_queue[index++],
            render_queue[index++],
            render_queue[index++],
            render_queue[index++]
        );

        const type = render_queue[index++];
        switch (type) {

            case 0x00: // container
                index = displayObjectContainerClipRenderUseCase(render_queue, index);
                break;

            case 0x01: // shape
                index = shapeClipRenderUseCase(render_queue, index);
                break;

            default:
                break;

        }
        $context.endMask();
    }

    const length = render_queue[index++];
    for (let idx = 0; length > idx; idx++) {

        const depth = render_queue[index++];
        const clipDepth = render_queue[index++];

        // end mask
        if (endClipDepth && depth > endClipDepth) {
            if (canRenderMask) {
                $context.restore();
                $context.leaveMask();
            }

            // reset
            endClipDepth  = 0;
            canRenderMask = true;
        }

        // 画面外のマスクで隠れた子も、描かない印の 0 を 1 つ持つ。読まないと後ろのデータがずれる
        // A child hidden by an off-screen mask still carries one 0; skipping it would shift the following data
        if (!canRenderMask) {
            index++;
            continue;
        }

        // start mask
        if (clipDepth) {

            endClipDepth  = clipDepth;
            canRenderMask = Boolean(render_queue[index++]);
            if (!canRenderMask) {
                continue;
            }

            // これまでの描画データを描画して初期化
            $context.drawArraysInstanced();

            // 設定値を保存
            $context.save();

            // マスク描画の開始準備
            $context.beginMask();

            // マスクの範囲を設定
            $context.setMaskBounds(
                render_queue[index++],
                render_queue[index++],
                render_queue[index++],
                render_queue[index++]
            );

            const type = render_queue[index++];
            switch (type) {

                case 0x00: // container
                    index = displayObjectContainerClipRenderUseCase(render_queue, index);
                    break;

                case 0x01: // shape
                    index = shapeClipRenderUseCase(render_queue, index);
                    break;

                // text, videoはマスク対象外
                default:
                    break;

            }

            $context.endMask();
            continue;
        }

        // hidden
        const hidden = render_queue[index++];
        if (!hidden) {
            continue;
        }

        const type = render_queue[index++];
        switch (type) {

            case 0x00: // container
                index = execute(render_queue, index, image_bitmaps);
                break;

            case 0x01: // shape
                index = shapeRenderUseCase(render_queue, index);
                break;

            case 0x02: // text
                index = textFieldRenderUseCase(render_queue, index);
                break;

            case 0x03: // video
                index = videoRenderUseCase(render_queue, index, image_bitmaps);
                break;

            case 0x04: // 中身が前と同じ入れ物 / container with the same content as before
                index = displayObjectContainerRecordRenderUseCase(
                    render_queue, index, image_bitmaps, execute
                );
                break;

            default:
                break;

        }
    }

    // end mask
    // タイムラインのマスクは、始めたときだけ終える。入れ物のマスクと重なっていれば、両方を終える
    // Leave the timeline mask only if it was started, and both of them when a container mask is active too
    if (endClipDepth && canRenderMask) {
        $context.restore();
        $context.leaveMask();
    }
    if (useMaskDisplayObject) {
        $context.restore();
        $context.leaveMask();
    }

    // コンテナのフィルター/ブレンド結果をメインに合成
    if (cacheNode) {
        // cacheAsBitmap: アトラス描画終了→キャッシュ→インスタンス描画
        $context.containerEndAtlasNode();

        // 古いノードを解放
        const oldNode = $cacheStore.get(uniqueKey, "bNode") as Node;
        if (oldNode) {
            $context.removeNode(oldNode);
        }
        $cacheStore.set(uniqueKey, "bNode", cacheNode);
        $cacheStore.set(uniqueKey, "bKey", filterKey);

        // アトラスからインスタンス描画（Shapeと同様にmatrix/renderScaleで描画）
        $drawCacheNode(
            cacheNode, blendMode, matrix!, colorTransform!,
            cacheRenderScaleX, cacheRenderScaleY
        );
    } else if (useCacheAsBitmap) {
        // アトラスに確保できなかったもの: 透明にして捨てる
        // Nothing was allocated in the atlas: throw the result away by drawing it transparent
        $context.containerEndLayer(
            "normal", $IDENTITY_MATRIX, $TRANSPARENT_COLOR,
            false, null, null, uniqueKey, filterKey
        );
    } else if (useLayer) {
        $context.containerEndLayer(
            blendMode, matrix!, displayObjectGetFilterColorTransformService(colorTransform!),
            useFilter, filterBounds, filterParams,
            uniqueKey, filterKey,
            layerScaleX, layerScaleY
        );
    }

    return index;
};
