import type { IPath } from "../../interface/IPath";

/**
 * @description 塗りのメッシュを生成する（Loop-Blinn方式対応）
 *              Generate a fill mesh with Loop-Blinn method support
 *
 * 頂点フォーマット（4 floats per vertex）:
 * - position: x, y (2 floats)
 * - bezier: u, v (2 floats) - Loop-Blinn用の暗黙的関数座標。三角形の全体を塗る所は (0.5, 0.5)
 *
 * color/matrixはuniform bufferで供給される
 *
 * @param  {IPath} vertex - 頂点パスデータ / Vertex path data
 * @param  {Float32Array} buffer - 出力先バッファ / Output buffer
 * @param  {number} index - 現在の頂点インデックス / Current vertex index
 * @param  {boolean} [flat=false] - 曲線の所も三角形の全体を塗る (グラデーションと画像の線)
 *                                  / Fill whole triangles for curves too (gradient and bitmap strokes)
 * @return {number} 新しい頂点インデックス / New vertex index
 * @method
 * @protected
 */
export const execute = (
    vertex: IPath,
    buffer: Float32Array,
    index: number,
    flat: boolean = false
): number => {

    const length = vertex.length - 5;
    let position = index * 4;

    for (let idx = 3; idx < length; idx += 3) {

        const isCurve = vertex[idx + 2] as boolean;

        // 曲線は 始点・制御点・終点、それ以外は 経路の先頭・いまの点・次の点 (次が制御点なら、その先の点)
        const a = isCurve ? idx - 3 : 0;
        const c = !isCurve && vertex[idx + 5] as boolean ? idx + 6 : idx + 3;
        const isLoop = isCurve && !flat;

        buffer[position++] = vertex[a] as number;
        buffer[position++] = vertex[a + 1] as number;
        buffer[position++] = isLoop ? 0 : 0.5;
        buffer[position++] = isLoop ? 0 : 0.5;

        buffer[position++] = vertex[idx] as number;
        buffer[position++] = vertex[idx + 1] as number;
        buffer[position++] = 0.5;
        buffer[position++] = isLoop ? 0 : 0.5;

        buffer[position++] = vertex[c] as number;
        buffer[position++] = vertex[c + 1] as number;
        buffer[position++] = isLoop ? 1 : 0.5;
        buffer[position++] = isLoop ? 1 : 0.5;

        index += 3;
    }

    return index;
};
