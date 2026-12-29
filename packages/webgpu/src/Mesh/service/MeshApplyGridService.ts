/**
 * @description 塗りのメッシュの頂点を、9 分割 (scale9Grid) の引き伸ばしに合わせて動かします。式は WebGL 版の
 *              頂点シェーダー (FUNCTION_GRID_ON) と同じです。シェーダーは後で context_matrix を掛けるので、
 *              描く位置を求めてから、その逆行列で図形の座標に戻して書きます。
 *              Moves the vertices of a fill mesh to follow the scale9Grid stretch, with the same formula as
 *              the WebGL vertex shader (FUNCTION_GRID_ON). The shader multiplies by context_matrix later, so
 *              the target position is converted back to shape coordinates with the inverse matrix.
 *              模様 (グラデーション・画像) の位置は動かす前の頂点で決まるので、pattern を渡すと、曲線の係数の
 *              代わりに動かす前の位置を入れたメッシュも書きます。
 *              Patterns (gradients and bitmaps) are positioned by the vertices before the stretch, so when
 *              pattern is given, a mesh carrying those positions in place of the curve coefficients is written too.
 *
 * @param  {Float32Array} buffer - 頂点あたり 4 要素 (x, y, 曲線の係数 2 つ) / 4 elements per vertex
 * @param  {number} vertex_count
 * @param  {Float32Array} grid_data - 行列 2 つ、範囲、分割の位置、描く位置のずれ 2 つ (28 要素)
 * @param  {Float32Array} context_matrix
 * @param  {Float32Array} [pattern=null]
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    buffer: Float32Array,
    vertex_count: number,
    grid_data: Float32Array,
    context_matrix: Float32Array,
    pattern: Float32Array | null = null
): void => {

    const a = context_matrix[0];
    const b = context_matrix[1];
    const c = context_matrix[3];
    const d = context_matrix[4];
    const determinant = a * d - b * c;
    if (!determinant) {
        return ;
    }

    const boundsX = grid_data[12];
    const boundsY = grid_data[13];
    const width   = grid_data[14];
    const height  = grid_data[15];

    // 等倍での分割の位置 (0〜1) と、いまの大きさでの分割の位置
    const minX = grid_data[16];
    const minY = grid_data[17];
    const maxX = grid_data[20];
    const maxY = grid_data[21];
    const toMinX = grid_data[18];
    const toMinY = grid_data[19];
    const toMaxX = grid_data[22];
    const toMaxY = grid_data[23];

    const scaleX0 = toMinX / minX;
    const scaleX1 = (toMaxX - toMinX) / (maxX - minX);
    const scaleX2 = (1 - toMaxX) / (1 - maxX);
    const scaleY0 = toMinY / minY;
    const scaleY1 = (toMaxY - toMinY) / (maxY - minY);
    const scaleY2 = (1 - toMaxY) / (1 - maxY);

    const moveX = grid_data[10] + grid_data[24] + grid_data[26] - context_matrix[6];
    const moveY = grid_data[11] + grid_data[25] + grid_data[27] - context_matrix[7];

    const length = vertex_count * 4;
    for (let idx = 0; idx < length; idx += 4) {

        const x = buffer[idx];
        const y = buffer[idx + 1];

        const u = (grid_data[0] * x + grid_data[2] * y + grid_data[4] - boundsX) / width;
        const v = (grid_data[1] * x + grid_data[3] * y + grid_data[5] - boundsY) / height;

        const gridX = (scaleX0 * Math.min(u, minX)
            + scaleX1 * Math.min(Math.max(u - minX, 0), maxX - minX)
            + scaleX2 * Math.max(u - maxX, 0)) * width + boundsX;
        const gridY = (scaleY0 * Math.min(v, minY)
            + scaleY1 * Math.min(Math.max(v - minY, 0), maxY - minY)
            + scaleY2 * Math.max(v - maxY, 0)) * height + boundsY;

        const targetX = grid_data[6] * gridX + grid_data[8] * gridY + moveX;
        const targetY = grid_data[7] * gridX + grid_data[9] * gridY + moveY;

        buffer[idx]     = (d * targetX - c * targetY) / determinant;
        buffer[idx + 1] = (a * targetY - b * targetX) / determinant;

        if (pattern) {
            pattern[idx]     = buffer[idx];
            pattern[idx + 1] = buffer[idx + 1];
            pattern[idx + 2] = x;
            pattern[idx + 3] = y;
        }
    }
};
