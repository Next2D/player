import type { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { stage } from "../../Stage";

/**
 * @description 覚える入力の数（DisplayObjectContainerRenderRecordIsSameInputService と同じ並び）
 *              The number of stored input values (in the order DisplayObjectContainerRenderRecordIsSameInputService reads them)
 *
 * @type {number}
 * @const
 */
const RECORD_INPUT_LENGTH: number = 32;

/**
 * @description 入れ物の描画データを作ったときの入力を覚えます。
 *              次に作るときに DisplayObjectContainerRenderRecordIsSameInputService で比べます。
 *
 *              Stores the inputs the container's render record is made with,
 *              to be compared by DisplayObjectContainerRenderRecordIsSameInputService next time.
 *
 * @param  {DisplayObjectContainer} display_object_container
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @param  {boolean} in_filter_layer
 * @return {void}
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
): void => {

    const input = display_object_container.$renderRecordInput
        || (display_object_container.$renderRecordInput = new Float64Array(RECORD_INPUT_LENGTH));
    const refs = display_object_container.$renderRecordRefs
        || (display_object_container.$renderRecordRefs = []);

    const ownMatrix = display_object_container.$matrix;
    const ownColor  = display_object_container.$colorTransform;

    refs[0] = ownMatrix;
    refs[1] = ownColor;

    for (let idx = 0; idx < 6; ++idx) {
        input[idx] = matrix[idx];
    }
    for (let idx = 0; idx < 8; ++idx) {
        input[6 + idx] = color_transform[idx];
    }

    if (ownMatrix) {
        const rawData = ownMatrix.rawData;
        for (let idx = 0; idx < 6; ++idx) {
            input[14 + idx] = rawData[idx];
        }
    }

    if (ownColor) {
        const rawData = ownColor.rawData;
        for (let idx = 0; idx < 8; ++idx) {
            input[20 + idx] = rawData[idx];
        }
    }

    input[28] = renderer_width;
    input[29] = renderer_height;
    input[30] = stage.rendererScale;
    input[31] = +in_filter_layer;
};
