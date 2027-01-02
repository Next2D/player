import type { DisplayObject } from "@next2d/display";
import { stage } from "@next2d/display";
import { PointerEvent } from "@next2d/events";

/**
 * @description ダブルクリックを受け取る表示オブジェクトを、自身から親へ順に探します。
 *              全体を覆う root と stage は、別のボタン同士も同じ対象になるので含めません。
 *              Find the display object that receives the double click, from itself up to its parents.
 *              The root and the stage are left out, because they cover unrelated buttons as well.
 *
 * @param  {DisplayObject | null} display_object
 * @return {DisplayObject | null}
 * @method
 * @private
 */
const findReceiver = (display_object: DisplayObject | null): DisplayObject | null =>
{
    let target = display_object;
    while (target && target.parent && target.parent !== stage as unknown) {
        if (target.hasEventListener(PointerEvent.DOUBLE_CLICK)) {
            return target;
        }
        target = target.parent as unknown as DisplayObject;
    }
    return null;
};

/**
 * @description 続けて押された2つの対象を、1つのダブルクリックとして扱うかを返します。
 *              Returns whether two presses in a row count as one double click.
 *
 * @param  {DisplayObject | null} first
 * @param  {DisplayObject | null} second
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = (first: DisplayObject | null, second: DisplayObject | null): boolean =>
{
    if (first === second) {
        return true;
    }

    // 1つのボタンの下地と文字のように、受け取る親が同じなら同じ対象とする
    // Parts of one button, such as its background and label, share the same receiver
    const receiver = findReceiver(second);
    return receiver !== null && receiver === findReceiver(first);
};
