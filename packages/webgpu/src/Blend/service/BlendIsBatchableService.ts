import type { IComplexBlendItem } from "../../interface/IComplexBlendItem";

/**
 * @description 共有テクスチャでまとめて合成できるかを返す。画面からはみ出すものは、画面内の部分だけを
 *              描けばよい。ただし拡大・回転のあるものは、上下が逆の変換結果を読むので、すべて収まる必要がある
 *              Returns whether the item can be blended through the shared texture. An item crossing the edge only
 *              needs its visible part, but a scaled or rotated one reads a flipped copy and must fit entirely
 *
 * @param  {IComplexBlendItem} item - 合成待ちのもの / Queued item
 * @param  {number} width - 描画先の幅 / Target width
 * @param  {number} height - 描画先の高さ / Target height
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = (item: IComplexBlendItem, width: number, height: number): boolean =>
{
    const { rect, matrix } = item;
    if (item.x_max === item.x_min || item.y_max === item.y_min
        || rect[2] <= rect[0] || rect[3] <= rect[1]
    ) {
        return false;
    }

    if (matrix[0] !== 1 || matrix[1] !== 0 || matrix[3] !== 0 || matrix[4] !== 1) {
        return rect[0] >= 0 && rect[1] >= 0 && rect[2] <= width && rect[3] <= height;
    }

    return rect[0] < width && rect[1] < height && rect[2] > 0 && rect[3] > 0;
};
