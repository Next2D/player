import type { Node } from "@next2d/texture-packer";
import type { IComplexBlendItem } from "../interface/IComplexBlendItem";
import { ShaderInstancedManager } from "../Shader/ShaderInstancedManager";
import { $currentBlendMode, $setCurrentBlendMode } from "../Blend";
import { $getCurrentAtlasIndex, $setCurrentAtlasIndex, $setActiveAtlasIndex } from "../AtlasManager";
import {
    renderQueue,
    $canRestartInstanceRecording,
    $beginInstanceRecording
} from "@next2d/render-queue";
import { $context } from "../WebGPUUtil";

/**
 * @description シンプルなブレンドモード（インスタンス描画可能）
 *              Simple blend modes that support instanced rendering
 * @type {ReadonlySet<string>}
 */
const $SIMPLE_BLEND_MODES: ReadonlySet<string> = new Set([
    "normal", "layer", "add", "screen", "alpha", "erase", "copy"
]);

/**
 * @description 複雑なブレンドモード描画キュー
 *              Queue for complex blend mode draw items
 * @type {IComplexBlendItem[]}
 */
const $complexBlendQueue: IComplexBlendItem[] = [];

/**
 * @description Float32Array(8) プール（color_transform 用）
 *              Object pool for Float32Array(8) used by color transforms
 * @type {Float32Array[]}
 */
const $ct8Pool: Float32Array[] = [];

/**
 * @description Float32Array(9) プール（matrix 用）
 *              Object pool for Float32Array(9) used by matrices
 * @type {Float32Array[]}
 */
const $m9Pool: Float32Array[] = [];

/**
 * @description 複雑なブレンドモードの描画キューを取得
 *              Returns the queue of complex blend mode draw items
 * @return {IComplexBlendItem[]}
 */
export const getComplexBlendQueue = (): IComplexBlendItem[] =>
{
    return $complexBlendQueue;
};

/**
 * @description 複雑なブレンドモードの描画キューをクリアし、プールへ返却する
 *              Clears the complex blend queue and returns arrays to their pools
 * @return {void}
 */
export const clearComplexBlendQueue = (): void =>
{
    // プールに返却してから配列をクリア
    for (let i = 0; i < $complexBlendQueue.length; i++) {
        const item = $complexBlendQueue[i];
        $ct8Pool.push(item.color_transform as Float32Array);
        $m9Pool.push(item.matrix as Float32Array);
    }
    $complexBlendQueue.length = 0;
};

/**
 * @description インスタンスシェーダーマネージャーのキャッシュ
 *              Shared instanced shader manager
 * @type {ShaderInstancedManager | null}
 */
let $shaderManager: ShaderInstancedManager | null = null;

/**
 * @description インスタンスシェーダーマネージャーを取得（なければ生成）
 *              Gets or creates the instanced shader manager
 * @return {ShaderInstancedManager}
 */
export const getInstancedShaderManager = (): ShaderInstancedManager =>
{
    if (!$shaderManager) {
        $shaderManager = new ShaderInstancedManager();
    }
    return $shaderManager;
};

/**
 * @description インスタンスを追加する前に、ブレンドモードとアトラスのページを切り替える。
 *              どちらかが変わるときは、それまでのバッチを描き出す
 *              Switches the blend mode and the atlas page before adding an instance,
 *              drawing the pending batch when either changes
 * @param {string} blend_mode - ブレンドモード名 / Blend mode name
 * @param {number} atlas_index - アトラスのページ番号 / Atlas page index
 * @return {void}
 */
export const switchInstanceBatch = (blend_mode: string, atlas_index: number): void =>
{
    if ($currentBlendMode === blend_mode && $getCurrentAtlasIndex() === atlas_index) {
        return ;
    }

    if ($context) {
        const canRestart = $canRestartInstanceRecording();
        $setActiveAtlasIndex($getCurrentAtlasIndex());
        $context.drawArraysInstanced();
        if (canRestart) {
            $beginInstanceRecording();
        }
    }

    // 新しいブレンドモードとアトラスインデックスをセット
    $setCurrentBlendMode(blend_mode as any);
    $setCurrentAtlasIndex(atlas_index);
    $setActiveAtlasIndex(atlas_index);
};

/**
 * @description DisplayObject単体の描画をインスタンス配列に追加する
 *              Adds a single DisplayObject's draw data to the instanced array
 * @param {Node} node - テクスチャアトラスノード / Texture atlas node
 * @param {number} x_min - バウンディングボックス左端 / Bounding box left edge
 * @param {number} y_min - バウンディングボックス上端 / Bounding box top edge
 * @param {number} x_max - バウンディングボックス右端 / Bounding box right edge
 * @param {number} y_max - バウンディングボックス下端 / Bounding box bottom edge
 * @param {Float32Array} color_transform - カラートランスフォーム配列 / Color transform array
 * @param {Float32Array} matrix - 変換行列配列 / Transformation matrix array
 * @param {string} blend_mode - ブレンドモード名 / Blend mode name
 * @param {number} viewport_width - ビューポート幅 / Viewport width
 * @param {number} viewport_height - ビューポート高さ / Viewport height
 * @param {number} render_max_size - レンダーテクスチャ最大サイズ / Render texture max size
 * @param {number} global_alpha - グローバルアルファ値 / Global alpha value
 * @param {number} color_transform_offset - 要素単位の開始位置 / Start offset in elements
 * @return {void}
 */
export const addDisplayObjectToInstanceArray = (
    node: Node,
    x_min: number,
    y_min: number,
    x_max: number,
    y_max: number,
    color_transform: Float32Array,
    matrix: Float32Array,
    blend_mode: string,
    viewport_width: number,
    viewport_height: number,
    render_max_size: number,
    global_alpha: number,
    color_transform_offset: number = 0
): void => {

    // WebGL版と同じ: mulColor.a には globalAlpha を使用
    const ct0 = color_transform[color_transform_offset];
    const ct1 = color_transform[color_transform_offset + 1];
    const ct2 = color_transform[color_transform_offset + 2];
    const ct3 = global_alpha; // WebGL: $context.globalAlpha
    const ct4 = color_transform[color_transform_offset + 4] / 255;
    const ct5 = color_transform[color_transform_offset + 5] / 255;
    const ct6 = color_transform[color_transform_offset + 6] / 255;
    const ct7 = 0;

    if ($SIMPLE_BLEND_MODES.has(blend_mode)) {
        switchInstanceBatch(blend_mode, node.index);

        // インスタンスデータを配列に追加
        const shaderManager = getInstancedShaderManager();

        renderQueue.pushInstanceBuffer(
            // texture rectangle (vec4) - normalized coordinates (half-pixel inset)
            (node.x + 0.5) / render_max_size, (node.y + 0.5) / render_max_size,
            (node.w - 1.0) / render_max_size, (node.h - 1.0) / render_max_size,
            // texture width, height and viewport width, height (vec4)
            node.w, node.h, viewport_width, viewport_height,
            // matrix tx, ty (vec2) + padding (vec2)
            matrix[6], matrix[7], 0, 0,
            // matrix scale0, rotate0, scale1, rotate1 (vec4)
            matrix[0], matrix[1], matrix[3], matrix[4],
            // mulColor (vec4)
            ct0, ct1, ct2, ct3,
            // addColor (vec4)
            ct4, ct5, ct6, ct7
        );

        shaderManager.count++;
    } else {
        // 複雑なブレンドモード（個別描画が必要）
        // 先に現在のインスタンス配列を描画
        if ($context) {
            $setActiveAtlasIndex($getCurrentAtlasIndex());
            $context.drawArraysInstanced();
        }

        // キューに追加して後で処理（プールからFloat32Arrayを再利用）
        const ct = $ct8Pool.length > 0 ? $ct8Pool.pop()! : new Float32Array(8);
        // 遅延描画は元キューを保持せず、8要素だけを専用配列へコピーする。
        ct.set(color_transform_offset === 0 && color_transform.length === 8
            ? color_transform
            : color_transform.subarray(color_transform_offset, color_transform_offset + 8));
        const m = $m9Pool.length > 0 ? $m9Pool.pop()! : new Float32Array(9);
        m.set(matrix);
        $complexBlendQueue.push({
            node,
            x_min,
            y_min,
            x_max,
            y_max,
            "color_transform": ct,
            "matrix": m,
            blend_mode,
            viewport_width,
            viewport_height,
            render_max_size,
            global_alpha
        });

        // ブレンドモードをセット
        $setCurrentBlendMode(blend_mode as any);
        $setCurrentAtlasIndex(node.index);
        $setActiveAtlasIndex(node.index);
    }
};
