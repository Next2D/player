import type { Graphics } from "../Graphics";
import type { IRenderCacheHolder } from "./IRenderCacheHolder";

/**
 * @description ShapeBatch の画像の元 (描画命令と、ラスタライズする倍率。または RGBA の画素)。
 *              The source of a ShapeBatch image (drawing commands and the rasterization scale, or RGBA pixels).
 */
export interface IShapeBatchSource extends IRenderCacheHolder {
    /** 描画命令。画素の元では、範囲 (0, 0)-(幅, 高さ) だけを持つ / drawing commands; for a pixel source, only the bounds (0, 0)-(width, height) */
    "graphics": Graphics;
    /** 画素の元の RGBA (描画命令の元なら null) / the RGBA of a pixel source (null for a drawing-command source) */
    "bitmap": Uint8Array | null;
    "resolutionX": number;
    "resolutionY": number;
    /** キャッシュの ID を割り当てる相手 / the object the cache ID is assigned to */
    "owner": { "instanceId": number };
    /** uniqueKey を取ったときの描画命令 / the drawing commands when uniqueKey was taken */
    "buffer": Float32Array | null;
    "cacheKey": number;
    "keyScaleX": number;
    "keyScaleY": number;
    "keyAlpha": number;
    /** 最後に描画データに使った呼び出しの番号 / the number of the call that last used it */
    "usedTick": number;
}
