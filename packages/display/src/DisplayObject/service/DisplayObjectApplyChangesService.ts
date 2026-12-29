import type { DisplayObject } from "../../DisplayObject";
import { $changeFrame } from "../../DisplayObjectUtil";

/**
 * @description DisplayObjectの更新フラグを立てる
 *              Set the update flag of DisplayObject
 *
 * @param  {DisplayObject} display_object
 * @return {void}
 * @method
 * @protected
 */
export const execute = <D extends DisplayObject>(display_object: D): void =>
{
    const frame = $changeFrame.value;
    display_object.$contentChanged = true;
    display_object.$changed       = true;
    display_object.$changedFrame = frame;

    // この回に印を付けた親より上は、すでに印が付いている。
    // 前の回の印が残っているだけの親（描画で読み飛ばされた中身）では止めない
    // Ancestors above a parent marked in this pass are already marked.
    // Do not stop at a parent that only keeps a mark from an earlier pass (a skipped subtree)
    // 中身の印 ($contentChanged) が無い親でも止めない。親が自分で動いただけのときは、中身の印が付いていない
    // Do not stop at a parent without the content mark either: a parent that only moved has not got it
    let parent = display_object.parent as D | null;
    while (parent && (!parent.$changed || !parent.$contentChanged || parent.$changedFrame !== frame)) {
        parent.$contentChanged = true;
        parent.$changed       = true;
        parent.$changedFrame = frame;
        parent = parent.parent as D | null;
    }
};