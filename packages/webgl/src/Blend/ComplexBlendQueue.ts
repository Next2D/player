import type { IComplexBlendItem } from "../interface/IComplexBlendItem";

/**
 * @description ためておく上限。重なりを 1 つずつ調べるので、増えすぎないようにする
 *              Limit of the pending items, as each one is checked for overlap
 *
 * @type {number}
 * @const
 */
export const $COMPLEX_BLEND_QUEUE_LIMIT: number = 64;

/**
 * @description 背景を読むブレンドのうち、まだ描いていないもの。互いに重ならないものだけが入る
 *              Backdrop-reading blends that are not drawn yet. They never overlap each other
 *
 * @type {IComplexBlendItem[]}
 * @protected
 */
export const $complexBlendQueue: IComplexBlendItem[] = [];

/**
 * @description キューにあるもの全体を囲む範囲 [左, 上, 右, 下]
 *              Bounds of all queued items, as [left, top, right, bottom]
 *
 * @type {Float32Array}
 * @protected
 */
export const $complexBlendQueueRect: Float32Array = new Float32Array(4);

/**
 * @description キューにあるものを空にする
 *              Empties the queue
 *
 * @return {void}
 * @method
 * @protected
 */
export const $clearComplexBlendQueue = (): void =>
{
    $complexBlendQueue.length = 0;
};

/**
 * @description キューの最後に追加する
 *              Adds an item to the end of the queue
 *
 * @param  {IComplexBlendItem} item
 * @return {void}
 * @method
 * @protected
 */
export const $pushComplexBlendQueue = (item: IComplexBlendItem): void =>
{
    const rect = item.rect;
    if ($complexBlendQueue.length) {
        $complexBlendQueueRect[0] = Math.min($complexBlendQueueRect[0], rect[0]);
        $complexBlendQueueRect[1] = Math.min($complexBlendQueueRect[1], rect[1]);
        $complexBlendQueueRect[2] = Math.max($complexBlendQueueRect[2], rect[2]);
        $complexBlendQueueRect[3] = Math.max($complexBlendQueueRect[3], rect[3]);
    } else {
        $complexBlendQueueRect.set(rect);
    }
    $complexBlendQueue.push(item);
};

/**
 * @description キューにあるもののどれかと、範囲が重なるかどうかを返す
 *              Returns whether an area overlaps any queued item
 *
 * @param  {number} left
 * @param  {number} top
 * @param  {number} right
 * @param  {number} bottom
 * @return {boolean}
 * @method
 * @protected
 */
export const $overlapsComplexBlendQueue = (left: number, top: number, right: number, bottom: number): boolean =>
{
    if (left >= $complexBlendQueueRect[2] || right <= $complexBlendQueueRect[0]
        || top >= $complexBlendQueueRect[3] || bottom <= $complexBlendQueueRect[1]
    ) {
        return false;
    }
    for (let idx = 0; idx < $complexBlendQueue.length; ++idx) {
        const rect = $complexBlendQueue[idx].rect;
        // 数値でない値が混ざったときも、重なるものとして順番どおりに描く
        // Treat it as overlapping when a value is not a number, to keep the original order
        if (!(left >= rect[2] || right <= rect[0] || top >= rect[3] || bottom <= rect[1])) {
            return true;
        }
    }
    return false;
};
