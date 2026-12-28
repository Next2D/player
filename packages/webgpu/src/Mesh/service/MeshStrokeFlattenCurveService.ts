import type { IPath } from "../../interface/IPath";

/**
 * @description 曲線を直線で塗ったときに許すずれ (画面上のピクセル)
 *              Deviation allowed when a curve is painted with straight edges (in screen pixels)
 *
 * @type {number}
 * @const
 */
const TOLERANCE: number = 0.1;

/**
 * @description 1 本の曲線を分ける数の上限
 *              Upper limit of pieces for one curve
 *
 * @type {number}
 * @const
 */
const MAX_COUNT: number = 64;

/**
 * @description 線の中心の曲線を、直線で塗っても縁が丸く見える細かさに分けて返します。
 *              ビットマップとグラデーションの線は、外周の曲線も直線の三角形で塗るので、分けないと円が角ばる。
 *              Splits the curves of a center line until straight edges look round. Bitmap and gradient strokes
 *              paint curved outlines with flat triangles, so circles would look angular otherwise.
 *
 * @param  {IPath} vertices
 * @param  {number} thickness - 線の太さの半分
 * @param  {number} pixel_scale - 座標 1 単位が画面上で何ピクセルになるか
 * @return {IPath}
 * @method
 * @protected
 */
export const execute = (vertices: IPath, thickness: number, pixel_scale: number): IPath =>
{
    const path: IPath = [vertices[0], vertices[1], false];
    for (let idx = 3; idx < vertices.length; idx += 3) {

        const x1 = vertices[idx] as number;
        const y1 = vertices[idx + 1] as number;
        if (!vertices[idx + 2]) {
            path.push(x1, y1, false);
            continue;
        }

        const x0 = vertices[idx - 3] as number;
        const y0 = vertices[idx - 2] as number;
        const x2 = vertices[idx + 3] as number;
        const y2 = vertices[idx + 4] as number;
        idx += 3;

        const ax = x1 - x0;
        const ay = y1 - y0;
        const bx = x2 - x1;
        const by = y2 - y1;

        // 曲がる角度と、太さを含めた外側の縁の長さから、弦と弧のずれ (長さ × 角度 ÷ 8) を見積もる
        const angle  = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
        const length = Math.sqrt(ax * ax + ay * ay) + Math.sqrt(bx * bx + by * by) + angle * thickness;
        const error  = length * angle / 8 * pixel_scale;
        const count  = error > TOLERANCE
            ? Math.min(MAX_COUNT, Math.ceil(Math.sqrt(error / TOLERANCE)))
            : 1;

        // t から t + 1 / count までの部分も 2 次ベジェ曲線で、制御点は両端の t を 1 つずつ使って求まる
        for (let step = 1; step <= count; ++step) {
            const s = (step - 1) / count;
            const t = step / count;
            path.push(
                (1 - s) * (1 - t) * x0 + (s + t - 2 * s * t) * x1 + s * t * x2,
                (1 - s) * (1 - t) * y0 + (s + t - 2 * s * t) * y1 + s * t * y2,
                true
            );
            if (step === count) {
                path.push(x2, y2, false);
            } else {
                path.push(
                    (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * x1 + t * t * x2,
                    (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * y1 + t * t * y2,
                    false
                );
            }
        }
    }
    return path;
};
