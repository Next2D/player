import type { Graphics } from "../Graphics";
import type { IRenderCacheHolder } from "./IRenderCacheHolder";

/**
 * @description ShapeBatch の画像の元 (描画命令と、ラスタライズする倍率)。
 *              The source of a ShapeBatch image (drawing commands and the rasterization scale).
 */
export interface IShapeBatchSource extends IRenderCacheHolder {
    "graphics": Graphics;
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
