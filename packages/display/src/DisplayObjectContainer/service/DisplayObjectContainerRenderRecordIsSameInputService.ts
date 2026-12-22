import type { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { stage } from "../../Stage";

/**
 * @description 覚えた描画データを作ったときと、入れ物の入力がすべて同じかを返却します。
 *              入力は、自身の行列と色の参照と値、親から渡された行列と色、描画先の大きさ、
 *              フィルターの中かどうかです。中身の変化は changed の印で調べます。
 *
 *              Returns whether every input of the container equals the one the stored render record
 *              was made with: the references and values of its own matrix and color, the matrix and
 *              color from the parent, the renderer size, and whether it is inside a filter layer.
 *              Changes in its children are detected by the changed mark instead.
 *
 * @param  {DisplayObjectContainer} display_object_container
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @param  {boolean} in_filter_layer
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = <P extends DisplayObjectContainer>(
    display_object_container: P,
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number,
    in_filter_layer: boolean
): boolean => {

    const refs  = display_object_container.$renderRecordRefs;
    const input = display_object_container.$renderRecordInput;
    if (!refs || !input) {
        return false;
    }

    const ownMatrix = display_object_container.$matrix;
    const ownColor  = display_object_container.$colorTransform;
    if (refs[0] !== ownMatrix || refs[1] !== ownColor) {
        return false;
    }

    for (let idx = 0; idx < 6; ++idx) {
        if (matrix[idx] !== input[idx]) {
            return false;
        }
    }
    for (let idx = 0; idx < 8; ++idx) {
        if (color_transform[idx] !== input[6 + idx]) {
            return false;
        }
    }

    if (ownMatrix) {
        const rawData = ownMatrix.rawData;
        for (let idx = 0; idx < 6; ++idx) {
            if (rawData[idx] !== input[14 + idx]) {
                return false;
            }
        }
    }

    if (ownColor) {
        const rawData = ownColor.rawData;
        for (let idx = 0; idx < 8; ++idx) {
            if (rawData[idx] !== input[20 + idx]) {
                return false;
            }
        }
    }

    return renderer_width === input[28]
        && renderer_height === input[29]
        && stage.rendererScale === input[30]
        && +in_filter_layer === input[31];
};
