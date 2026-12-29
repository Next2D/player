/**
 * @description 描画先から確実に外れているかを、行列や配列を作らずに位置だけで調べます。
 *              境目に近いものは false を返すので、呼び出し元は従来の判定に進みます。
 *              Checks by position alone, without creating matrices or arrays, whether the bounds are surely
 *              outside the destination. Returns false near the edge, leaving it to the regular check.
 *
 * @param  {number} x_min
 * @param  {number} y_min
 * @param  {number} x_max
 * @param  {number} y_max
 * @param  {Float32Array} matrix - 親の行列 / Matrix of the parent
 * @param  {Float32Array | null} raw_matrix - 自身の行列 / Its own matrix
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = (
    x_min: number,
    y_min: number,
    x_max: number,
    y_max: number,
    matrix: Float32Array,
    raw_matrix: Float32Array | null,
    renderer_width: number,
    renderer_height: number
): boolean => {

    // 自身の座標での中心と、半分の大きさ (範囲が裏返っていても同じ結果にする)
    // The center and half size in its own coordinates (reversed bounds give the same result)
    let x = (x_min + x_max) / 2;
    let y = (y_min + y_max) / 2;
    const halfWidth  = Math.abs(x_max - x_min) / 2;
    const halfHeight = Math.abs(y_max - y_min) / 2;

    let a = matrix[0];
    let b = matrix[1];
    let c = matrix[2];
    let d = matrix[3];
    if (raw_matrix) {
        const r0 = raw_matrix[0];
        const r1 = raw_matrix[1];
        const r2 = raw_matrix[2];
        const r3 = raw_matrix[3];
        const px = x * r0 + y * r2 + raw_matrix[4];
        y = x * r1 + y * r3 + raw_matrix[5];
        x = px;

        const m0 = a;
        const m1 = b;
        a = m0 * r0 + c * r1;
        b = m1 * r0 + d * r1;
        c = m0 * r2 + c * r3;
        d = m1 * r2 + d * r3;
    }

    // 従来の判定は大きさを切り上げ、行列を 32bit で計算するので、その差より広い余裕を取る
    // The regular check rounds the size up and uses 32-bit matrices, so leave a margin wider than the difference
    const centerX = x * matrix[0] + y * matrix[2] + matrix[4];
    const extentX = Math.abs(a) * halfWidth + Math.abs(c) * halfHeight;
    if (centerX + extentX < -2 || centerX - extentX > renderer_width + 2) {
        return true;
    }

    const centerY = x * matrix[1] + y * matrix[3] + matrix[5];
    const extentY = Math.abs(b) * halfWidth + Math.abs(d) * halfHeight;
    return centerY + extentY < -2 || centerY - extentY > renderer_height + 2;
};
