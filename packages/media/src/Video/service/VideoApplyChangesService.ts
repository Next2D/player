import type { DisplayObject } from "@next2d/display";
import { stage } from "@next2d/display";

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
    display_object.changed = true;

    // この回に印を付けた親より上は、すでに印が付いている。
    // 前の回の印が残っているだけの親（描画で読み飛ばされた中身）では止めない
    // Ancestors above a parent marked in this pass are already marked.
    // Do not stop at a parent that only keeps a mark from an earlier pass (a skipped subtree)
    const frame = stage.$changeFrame;
    display_object.$changedFrame = frame;

    let parent = display_object.parent as unknown as D | null;
    while (parent && (!parent.changed || parent.$changedFrame !== frame)) {
        parent.changed       = true;
        parent.$changedFrame = frame;
        parent = parent.parent as unknown as D | null;
    }
};