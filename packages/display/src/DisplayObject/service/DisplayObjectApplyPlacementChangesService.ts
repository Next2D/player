import type { DisplayObject } from "../../DisplayObject";
import { execute as displayObjectApplyChangesService } from "./DisplayObjectApplyChangesService";

/**
 * @description 位置・透明度・ブレンドのように、自身の中身の絵を変えない変更の印を付ける。
 *              親から見ると中身が変わるので、親にはふつうの変更と同じ印を付ける
 *              Mark a change that leaves the object's own picture as is, such as its position, alpha or blend mode.
 *              For the parents their content does change, so they get the same mark as any other change
 *
 * @param  {DisplayObject} display_object
 * @return {void}
 * @method
 * @protected
 */
export const execute = <D extends DisplayObject>(display_object: D): void =>
{
    const contentChanged = display_object.$contentChanged;
    displayObjectApplyChangesService(display_object);
    display_object.$contentChanged = contentChanged;
};
