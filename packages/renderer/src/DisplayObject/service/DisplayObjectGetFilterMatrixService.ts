/**
 * @description フィルターの描画位置に使う行列を返します。フィルターは描画元の左上を行列の移動量の位置に置くので、
 *              原点から離れて描かれたものは、その左上 (xMin, yMin) の画面上の位置を移動量にします。
 *              Returns the matrix used to place a filtered object. The filter puts the top-left of its source at
 *              the translation, so for content drawn away from the origin the translation becomes the screen
 *              position of that top-left corner (xMin, yMin).
 *
 * @param  {Float32Array} matrix
 * @param  {number} x_min
 * @param  {number} y_min
 * @return {Float32Array}
 * @method
 * @protected
 */
export const execute = (matrix: Float32Array, x_min: number, y_min: number): Float32Array =>
{
    if (!x_min && !y_min) {
        return matrix;
    }

    const a = matrix[0];
    const b = matrix[1];
    const c = matrix[2];
    const d = matrix[3];
    return new Float32Array([
        a, b, c, d,
        a * x_min + c * y_min + matrix[4],
        b * x_min + d * y_min + matrix[5]
    ]);
};
