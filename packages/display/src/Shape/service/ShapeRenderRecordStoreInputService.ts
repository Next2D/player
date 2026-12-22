import type { Shape } from "../../Shape";
import type { Graphics } from "../../Graphics";
import { stage } from "../../Stage";

/**
 * @description 覚える入力の数（ShapeRenderRecordIsSameInputService と同じ並び）
 *              The number of stored input values (in the order ShapeRenderRecordIsSameInputService reads them)
 *
 * @type {number}
 * @const
 */
const RECORD_INPUT_LENGTH: number = 40;

/**
 * @description 描画データを作ったときの入力を覚えます。
 *              次に作るときに ShapeRenderRecordIsSameInputService で比べます。
 *
 *              Stores the inputs the render record is made with,
 *              to be compared by ShapeRenderRecordIsSameInputService next time.
 *
 * @param  {Shape} shape
 * @param  {Graphics} graphics
 * @param  {Float32Array} matrix
 * @param  {Float32Array} color_transform
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    shape: Shape,
    graphics: Graphics,
    matrix: Float32Array,
    color_transform: Float32Array,
    renderer_width: number,
    renderer_height: number
): void => {

    const input = shape.$renderRecordInput
        || (shape.$renderRecordInput = new Float64Array(RECORD_INPUT_LENGTH));
    const refs = shape.$renderRecordRefs
        || (shape.$renderRecordRefs = []);

    const ownMatrix   = shape.$matrix;
    const ownColor    = shape.$colorTransform;
    const cacheMatrix = shape.cacheAsBitmap;

    refs[0] = graphics;
    refs[1] = shape.$bitmapBuffer;
    refs[2] = ownMatrix;
    refs[3] = ownColor;
    refs[4] = cacheMatrix;
    refs[5] = shape.uniqueKey;
    refs[6] = shape.cacheKey;
    refs[7] = shape.$blendMode;
    refs[8] = shape.scale9Grid;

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

    input[28] = graphics.xMin;
    input[29] = graphics.yMin;
    input[30] = graphics.xMax;
    input[31] = graphics.yMax;
    input[32] = +graphics.isDrawable;
    input[33] = renderer_width;
    input[34] = renderer_height;
    input[35] = stage.rendererScale;

    if (cacheMatrix) {
        const rawData = cacheMatrix.rawData;
        for (let idx = 0; idx < 4; ++idx) {
            input[36 + idx] = rawData[idx];
        }
    }
};
