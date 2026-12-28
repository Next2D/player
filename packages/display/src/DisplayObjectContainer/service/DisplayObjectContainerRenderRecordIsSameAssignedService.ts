import type { DisplayObjectContainer } from "../../DisplayObjectContainer";

/**
 * @description 中身に外から渡された Matrix / ColorTransform の値が、描画データを覚えたときと同じかを返します。
 *              渡した側が値を直接書き換えても変更の通知は無いので、値を比べて確かめます。
 *              Returns whether the values of the matrices and color transforms given from outside to the objects
 *              inside are the same as when the render record was stored. Writing to them directly sends no
 *              notice, so the values are compared.
 *
 * @param  {DisplayObjectContainer} display_object_container
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = <P extends DisplayObjectContainer>(display_object_container: P): boolean =>
{
    const objects = display_object_container.$renderRecordAssigned;
    const values  = display_object_container.$renderRecordAssignedInput;
    if (!objects || !values) {
        return true;
    }

    for (let idx = 0; idx < objects.length; ++idx) {

        const offset = idx * 14;
        const matrix = objects[idx].$matrix;
        if (matrix) {
            const rawData = matrix.rawData;
            for (let i = 0; i < 6; ++i) {
                if (rawData[i] !== values[offset + i]) {
                    return false;
                }
            }
        }

        const colorTransform = objects[idx].$colorTransform;
        if (colorTransform) {
            const rawData = colorTransform.rawData;
            for (let i = 0; i < 8; ++i) {
                if (rawData[i] !== values[offset + 6 + i]) {
                    return false;
                }
            }
        }
    }

    return true;
};
