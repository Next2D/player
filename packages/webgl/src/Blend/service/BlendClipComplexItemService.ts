import type { IComplexBlendItem } from "../../interface/IComplexBlendItem";

/**
 * @description 描画先より大きいものは、描画先に見える範囲だけに切り詰めて返します。
 *              大きさそのままでは、テクスチャの上限を超えて作れないことがあり、見えない所まで合成することにもなります。
 *              位置の端数が変わらないように、整数の分だけ切り詰めます。
 *              Clips an item larger than the destination to the part that is visible there. At its full size the
 *              texture may exceed the limit, and areas nobody sees would be blended as well. Only whole pixels
 *              are cut so that the fractional part of the position stays the same.
 *
 * @param  {IComplexBlendItem} item
 * @param  {number} width - 描画先の幅 / Width of the destination
 * @param  {number} height - 描画先の高さ / Height of the destination
 * @return {IComplexBlendItem}
 * @method
 * @protected
 */
export const execute = (item: IComplexBlendItem, width: number, height: number): IComplexBlendItem =>
{
    if (item.width <= width && item.height <= height) {
        return item;
    }

    const cutX = Math.max(0, Math.floor(-item.x));
    const cutY = Math.max(0, Math.floor(-item.y));
    const x = item.x + cutX;
    const y = item.y + cutY;
    return {
        ...item,
        x,
        y,
        "width": Math.max(0, Math.min(item.width - cutX, Math.ceil(width - x))),
        "height": Math.max(0, Math.min(item.height - cutY, Math.ceil(height - y)))
    };
};
