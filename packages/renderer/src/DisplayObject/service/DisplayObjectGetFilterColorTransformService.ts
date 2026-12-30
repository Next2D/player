/**
 * @description フィルターやレイヤーの合成に渡す色変換を返します。加算値は 0〜255 で届くので 0〜1 に直し、
 *              透明度の加算は通常の描画と同じく倍率にまとめます。加算値が無ければ渡された配列をそのまま返します。
 *              Returns the color transform used to composite filters and layers. Offsets arrive as 0-255 and are
 *              converted to 0-1; the alpha offset is folded into the alpha multiplier, as in ordinary drawing.
 *              Without offsets, the given array is returned as is.
 *
 * @param  {Float32Array} color_transform
 * @return {Float32Array}
 * @method
 * @protected
 */
export const execute = (color_transform: Float32Array): Float32Array =>
{
    if (!color_transform[4] && !color_transform[5] && !color_transform[6] && !color_transform[7]) {
        return color_transform;
    }

    return new Float32Array([
        color_transform[0], color_transform[1], color_transform[2],
        Math.min(Math.max(0, color_transform[3] + color_transform[7] / 255), 1),
        color_transform[4] / 255, color_transform[5] / 255, color_transform[6] / 255, 0
    ]);
};
