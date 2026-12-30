/**
 * @description 座標 1 単位が画面上で何ピクセルになるかを返します (描画行列の x 軸 / y 軸方向の拡大率の大きい方)。
 *              Returns how many on-screen pixels one unit covers (the larger of the matrix's x and y scales).
 *
 * @param  {Float32Array} matrix - 3x3 の描画行列
 * @return {number}
 * @method
 * @protected
 */
export const execute = (matrix: Float32Array): number =>
{
    const scaleX = Math.sqrt(matrix[0] * matrix[0] + matrix[1] * matrix[1]);
    const scaleY = Math.sqrt(matrix[3] * matrix[3] + matrix[4] * matrix[4]);
    return scaleX > scaleY ? scaleX : scaleY;
};
