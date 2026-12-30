import type { Node } from "@next2d/texture-packer";
import { $cacheStore } from "@next2d/cache";
import { execute as displayObjectApplyFilterUseCase } from "../../DisplayObject/usecase/DisplayObjectApplyFilterUseCase";
import { execute as displayObjectCreateNodeService } from "../../DisplayObject/service/DisplayObjectCreateNodeService";
import { execute as displayObjectSkipBlendAndFilterService } from "../../DisplayObject/service/DisplayObjectSkipBlendAndFilterService";
import { $context } from "../../RendererUtil";
import { execute as displayObjectGetBlendModeService } from "../../DisplayObject/service/DisplayObjectGetBlendModeService";
import { execute as displayObjectGetFilterColorTransformService } from "../../DisplayObject/service/DisplayObjectGetFilterColorTransformService";

/**
 * @description Videoの描画を実行します。
 *              Execute the drawing of Video.
 *
 * @param  {Float32Array} render_queue
 * @param  {number} index
 * @param  {ImageBitmap[]} image_bitmaps
 * @return {number}
 * @method
 * @protected
 */
export const execute = (
    render_queue: Float32Array,
    index: number,
    image_bitmaps: ImageBitmap[] | null
): number => {

    const matrix = render_queue.subarray(index, index + 6);
    index += 6;

    const colorTransform = render_queue.subarray(index, index + 8);
    index += 8;

    const bounds = render_queue.subarray(index, index + 4);
    index += 4;

    // baseBounds
    const xMin = render_queue[index++];
    const yMin = render_queue[index++];
    const xMax = render_queue[index++];
    const yMax = render_queue[index++];

    // cache uniqueKey
    const uniqueKey = `${render_queue[index++]}`;
    const cacheKey  = "0";

    // video state
    const changed = Boolean(render_queue[index++]);

    // フィルターキャッシュ用のユニークキー（instanceId）
    const filterKey = `${render_queue[index++]}`;

    let node: Node | null;
    const hasCache = render_queue[index++];
    if (!hasCache) {

        const width  = Math.abs(xMax - xMin);
        const height = Math.abs(yMax - yMin);

        const hasNode = Boolean(render_queue[index++]);

        // Worker にノードが無いこともあるので、有無は実物で決める
        // The worker may have no node, so check the node itself
        const cachedNode = hasNode ? $cacheStore.get(uniqueKey, cacheKey) as Node | null : null;
        if (cachedNode) {
            node = cachedNode;
        } else {
            // Main 側のみ wipe された race を考慮し、新規作成前に旧 Node を解放
            // （Shape/TextField MISS パスと同じ防御策。通常は no-op）
            const oldNode = $cacheStore.get(uniqueKey, `${cacheKey}`) as Node | null;
            if (oldNode) {
                $context.removeNode(oldNode);
            }
            node = displayObjectCreateNodeService(width, height);
            $cacheStore.set(uniqueKey, `${cacheKey}`, node);
        }

        if (!node) {
            // 後ろの Video が別の画像を使わないように、自分の分は取り除く
            // Take out its own image so that a later Video does not use it
            if (image_bitmaps && image_bitmaps.length) {
                image_bitmaps.shift();
            }
            return displayObjectSkipBlendAndFilterService(render_queue, index);
        }

        if (image_bitmaps && image_bitmaps.length) {

            // fixed logic
            const currentAttachment = $context.currentAttachmentObject;
            const atlasAttachment = $context.atlasAttachmentObject;
            if (atlasAttachment) {
                $context.bind(atlasAttachment as any);
            }

            $context.reset();
            $context.beginNodeRendering(node);

            const offsetY = atlasAttachment ? atlasAttachment.height - node.y - height : 0;
            $context.setTransform(1, 0, 0, 1,
                node.x,
                offsetY
            );

            const imageBitmap = image_bitmaps.shift() as ImageBitmap;
            // Video用にflipY: trueを指定（WebGPUでは画像の座標系変換が必要）
            $context.drawElement(node, imageBitmap, true);

            $context.endNodeRendering();

            if (currentAttachment) {
                // 元の描画先へ戻す。GL の切り替えは、次に GL で描く時点まで保留される
                // (未キャッシュの描画が続く間は、アトラスに切り替えたままになる)
                $context.deferBind(currentAttachment as any);
            }
        }
    } else {
        node = $cacheStore.get(uniqueKey, `${cacheKey}`) as Node;
        if (!node) {
            return displayObjectSkipBlendAndFilterService(render_queue, index);
        }
    }

    const blendMode = render_queue[index++];

    // フィルター設定があればフィルターを実行
    const useFilfer = Boolean(render_queue[index++]);
    if (useFilfer) {
        const updated = Boolean(render_queue[index++]);
        const filterBounds = render_queue.subarray(index, index + 4);
        index += 4;

        const length = render_queue[index++];
        const params = render_queue.subarray(index, index + length);

        displayObjectApplyFilterUseCase(
            node, filterKey, Boolean(Math.max(+changed, +updated)),
            Math.abs(bounds[2] - bounds[0]), Math.abs(bounds[3] - bounds[1]),
            0, 0, true,
            matrix, displayObjectGetFilterColorTransformService(colorTransform), blendMode,
            filterBounds, params
        );

        index += length;

        return index;
    }

    $context.globalAlpha = Math.min(Math.max(0, colorTransform[3] + colorTransform[7] / 255), 1);
    $context.imageSmoothingEnabled = true;
    $context.globalCompositeOperation = displayObjectGetBlendModeService(blendMode);

    $context.setTransform(
        matrix[0], matrix[1],
        matrix[2], matrix[3],
        matrix[4], matrix[5]
    );

    // 描画範囲をinstanced arrayに設定
    $context.drawDisplayObject(
        node,
        bounds[0], bounds[1], bounds[2], bounds[3],
        colorTransform
    );

    return index;
};