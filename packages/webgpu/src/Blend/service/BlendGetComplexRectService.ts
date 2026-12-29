import type { Node } from "@next2d/texture-packer";

/**
 * @description 背景を読むブレンドが読み書きする範囲を求める。
 *              変換後の 4 隅を囲む範囲で、回転や反転があると、移動量は左上の位置ではない
 *              Returns the area a backdrop-reading blend reads and writes.
 *              It covers the transformed corners; with rotation or flipping,
 *              the translation is not the top-left corner
 *
 * @param  {Node} node - 描く絵のノード / Node to draw
 * @param  {Float32Array} matrix - 変換行列 (3x3) / Transformation matrix (3x3)
 * @param  {Float32Array} rect - 結果 [左, 上, 右, 下] / Result as [left, top, right, bottom]
 * @return {void}
 * @method
 * @protected
 */
export const execute = (node: Node, matrix: Float32Array, rect: Float32Array): void =>
{
    const widthX  = matrix[0] * node.w;
    const widthY  = matrix[1] * node.w;
    const heightX = matrix[3] * node.h;
    const heightY = matrix[4] * node.h;

    const hasScale = matrix[0] !== 1 || matrix[1] !== 0 || matrix[3] !== 0 || matrix[4] !== 1;

    rect[0] = Math.floor(matrix[6] + Math.min(0, widthX) + Math.min(0, heightX));
    rect[1] = Math.floor(matrix[7] + Math.min(0, widthY) + Math.min(0, heightY));

    // 端数の位置でも右端・下端が切れないように 1 画素広げる
    // One extra pixel keeps the right and bottom edges at fractional positions
    rect[2] = rect[0] + (hasScale ? Math.ceil(Math.abs(widthX) + Math.abs(heightX)) + 1 : node.w);
    rect[3] = rect[1] + (hasScale ? Math.ceil(Math.abs(widthY) + Math.abs(heightY)) + 1 : node.h);
};
