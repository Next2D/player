import type { Node } from "@next2d/texture-packer";
import type { IBlendMode } from "./IBlendMode";

/**
 * @description まとめて描くためにためておく、背景を読むブレンドの 1 つ分
 *              One backdrop-reading blend waiting to be drawn together with others
 */
export interface IComplexBlendItem {
    "node": Node;
    "blendMode": IBlendMode;
    "matrix": Float32Array;
    /** 色の乗算 4 要素と加算 3 要素 / Four multipliers and three offsets */
    "color": Float32Array;
    /** 描く位置と大きさ / Position and size on the destination */
    "x": number;
    "y": number;
    "width": number;
    "height": number;
    /** 読み書きする範囲 [左, 上, 右, 下] / Area it reads and writes */
    "rect": Float32Array;
}
