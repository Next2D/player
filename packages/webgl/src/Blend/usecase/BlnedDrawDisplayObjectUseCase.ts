import type { Node } from "@next2d/texture-packer";
import { execute as variantsBlendInstanceShaderService } from "../../Shader/Variants/Blend/service/VariantsBlendInstanceShaderService";
import { execute as blendSwitchInstanceBatchService } from "../service/BlendSwitchInstanceBatchService";
import { execute as blendFlushBatchService } from "../service/BlendFlushBatchService";
import {
    $COMPLEX_BLEND_QUEUE_LIMIT,
    $complexBlendQueue,
    $overlapsComplexBlendQueue,
    $pushComplexBlendQueue
} from "../ComplexBlendQueue";
import {
    $context,
    $RENDER_MAX_SIZE,
    $viewportHeight,
    $viewportWidth
} from "../../WebGLUtil";
import {
    renderQueue,
    $breakInstanceRecording
} from "@next2d/render-queue";

/**
 * @description DisplayObject単体の描画を実行
 *              Execute drawing of a single DisplayObject
 *
 * @param  {Node} node
 * @param  {number} x_min
 * @param  {number} y_min
 * @param  {number} x_max
 * @param  {number} y_max
 * @param  {Float32Array} color_transform
 * @param  {number} color_transform_offset - 要素単位の開始位置 / Start offset in elements
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    node: Node,
    x_min: number,
    y_min: number,
    x_max: number,
    y_max: number,
    color_transform: Float32Array,
    color_transform_offset: number = 0
): void => {

    const ct0 = color_transform[color_transform_offset];
    const ct1 = color_transform[color_transform_offset + 1];
    const ct2 = color_transform[color_transform_offset + 2];
    const ct3 = $context.globalAlpha;
    const ct4 = color_transform[color_transform_offset + 4] / 255;
    const ct5 = color_transform[color_transform_offset + 5] / 255;
    const ct6 = color_transform[color_transform_offset + 6] / 255;

    const matrix = $context.$matrix;
    switch ($context.globalCompositeOperation) {

        case "normal":
        case "layer":
        case "add":
        case "screen":
        case "alpha":
        case "erase":
        case "copy":
            {
                // インスタンスは、たまっているブレンドより先に描かれる。重なるときは順番が変わらないように描き出す
                // Instances are drawn before the queued blends, so flush first when they overlap
                if ($complexBlendQueue.length) {
                    const widthX  = matrix[0] * node.w;
                    const widthY  = matrix[1] * node.w;
                    const heightX = matrix[3] * node.h;
                    const heightY = matrix[4] * node.h;
                    const left = matrix[6] + Math.min(0, widthX) + Math.min(0, heightX);
                    const top  = matrix[7] + Math.min(0, widthY) + Math.min(0, heightY);
                    if ($overlapsComplexBlendQueue(
                        Math.floor(left) - 1, Math.floor(top) - 1,
                        Math.ceil(left + Math.abs(widthX) + Math.abs(heightX)) + 1,
                        Math.ceil(top + Math.abs(widthY) + Math.abs(heightY)) + 1
                    )) {
                        blendFlushBatchService();
                    }
                }

                blendSwitchInstanceBatchService($context.globalCompositeOperation, node.index);

                // 描画するまで配列に変数を保持
                const shaderInstancedManager = variantsBlendInstanceShaderService();

                // a_add.w(旧ct7、常に0)をアトラスのレイヤー番号として使用する。
                // シェーダー側はカラー加算のw成分を0として扱うため出力は不変。
                renderQueue.pushDisplayObjectBuffer(
                    (node.x + 0.5) / $RENDER_MAX_SIZE, (node.y + 0.5) / $RENDER_MAX_SIZE,
                    (node.w - 1.0) / $RENDER_MAX_SIZE, (node.h - 1.0) / $RENDER_MAX_SIZE,
                    node.w, node.h, $viewportWidth, $viewportHeight,
                    matrix[6], matrix[7],
                    matrix[0], matrix[1], matrix[3], matrix[4],
                    ct0, ct1, ct2, ct3,
                    ct4, ct5, ct6, node.index
                );
                shaderInstancedManager.count++;
            }
            break;

        default:
            {
                const width  = Math.ceil(Math.abs(x_max - x_min));
                const height = Math.ceil(Math.abs(y_max - y_min));

                // 伸縮や回転があるときは、範囲の中央に合わせて描く
                // With scaling or rotation, the content is centered in the area
                let x = matrix[6];
                let y = matrix[7];
                if (matrix[0] !== 1 || matrix[1] !== 0 || matrix[3] !== 0 || matrix[4] !== 1) {
                    x -= width  / 2 - (matrix[0] * node.w + matrix[3] * node.h) / 2;
                    y -= height / 2 - (matrix[1] * node.w + matrix[4] * node.h) / 2;
                }

                const rect = new Float32Array([
                    Math.floor(x) - 1, Math.floor(y) - 1,
                    Math.ceil(x + width) + 1, Math.ceil(y + height) + 1
                ]);

                // 互いに重ならないものは、背景をまとめて読み、まとめて書き戻せる。重なるときだけ先に描き出す
                // Items that do not overlap can read the backdrop and be written back together.
                // Draw the pending ones first only when they overlap
                if ($complexBlendQueue.length && ($complexBlendQueue.length >= $COMPLEX_BLEND_QUEUE_LIMIT
                    || $overlapsComplexBlendQueue(rect[0], rect[1], rect[2], rect[3]))
                ) {
                    blendFlushBatchService();
                }

                // インスタンスだけでは同じ絵にならないので、写し取りを止める
                // Instances alone no longer give the same result, so stop recording
                $breakInstanceRecording();

                $pushComplexBlendQueue({
                    node,
                    "blendMode": $context.globalCompositeOperation,
                    "matrix": new Float32Array(matrix),
                    "color": new Float32Array([ct0, ct1, ct2, ct3, ct4, ct5, ct6]),
                    x,
                    y,
                    width,
                    height,
                    rect
                });
            }
            break;

    }
};
