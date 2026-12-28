import type { IPath } from "../../interface/IPath";
import { execute as strokeOutlineArcSegmentService } from "./StrokeOutlineArcSegmentService";

/**
 * @description つなぎ目の形を付けない隙間の大きさ (画面上のピクセル)。
 *              滑らかにつながる曲線や、曲線を分割した所のごくわずかな折れは、細い帯でふさぐだけにする
 *              Gaps smaller than this (in screen pixels) get no join: smooth connections
 *              and the tiny bends where a curve was split are only covered with a thin strip
 *
 * @type {number}
 * @const
 */
const MIN_GAP: number = 0.5;

/**
 * @description 帯の幅の半分 (画面上のピクセル)。計算の丸めで空く、目に見えない隙間より広ければよい
 *              Half the width of the strip (in screen pixels), just wider than what rounding can open
 *
 * @type {number}
 * @const
 */
const STRIP: number = 0.05;

/**
 * @description 頂点の並ぶ向きを、線の外周と揃えます。
 *              Makes the winding match the outline of the line.
 *
 * @param  {IPath} path
 * @param  {number} cross - 折れる向き
 * @return {IPath}
 * @method
 * @private
 */
const $orient = (path: IPath, cross: number): IPath =>
{
    if (cross < 0) {
        return path;
    }

    const reversed: IPath = [path[0], path[1], false];
    for (let idx = path.length - 3; idx > 0; idx -= 3) {
        reversed.push(path[idx], path[idx + 1], false);
    }
    return reversed;
};

/**
 * @description つなぎ目の形を、つなぎ目に入る向きと出る向きから直接求めます。向きが決まらなければ null を返します。
 *              頂点の並ぶ向きは線の外周と揃えます (逆だと、重なった所が打ち消し合って穴になる)。
 *              Computes a join directly from the directions entering and leaving it, or null when
 *              a direction is unknown. The winding matches the outline, or overlapping parts would cancel out into a hole.
 *
 * @param  {number} x - つなぎ目の座標
 * @param  {number} y
 * @param  {number} in_x - つなぎ目に入る向き
 * @param  {number} in_y
 * @param  {number} out_x - つなぎ目から出る向き
 * @param  {number} out_y
 * @param  {number} r - 線の太さの半分
 * @param  {number} pixel_scale - 座標 1 単位が画面上で何ピクセルになるか
 * @param  {number} joints - 0: bevel, 1: miter, 2: round
 * @param  {number} miter_limit
 * @return {IPath | null}
 * @method
 * @protected
 */
export const execute = (
    x: number, y: number,
    in_x: number, in_y: number,
    out_x: number, out_y: number,
    r: number,
    pixel_scale: number,
    joints: number,
    miter_limit: number
): IPath | null => {

    const inLength  = Math.sqrt(in_x * in_x + in_y * in_y);
    const outLength = Math.sqrt(out_x * out_x + out_y * out_y);
    if (!inLength || !outLength) {
        return null;
    }

    const ax = in_x / inLength;
    const ay = in_y / inLength;
    const bx = out_x / outLength;
    const by = out_y / outLength;

    const cross = ax * by - ay * bx;
    const dot   = ax * bx + ay * by;

    // 折れた角の外側。法線 (-y, x) の側へ曲がるなら、外側はその反対
    const side = cross < 0 ? r : -r;
    const px = -ay * side;
    const py =  ax * side;
    const qx = -by * side;
    const qy =  bx * side;

    const gapX = qx - px;
    const gapY = qy - py;
    if (Math.sqrt(gapX * gapX + gapY * gapY) * pixel_scale < MIN_GAP) {

        if (!(pixel_scale > 0)) {
            return null;
        }

        // 線の幅いっぱいの細い帯。並ぶ線の縁が丸めでずれても、隙間が見えないようにする
        const h = STRIP / pixel_scale;
        const nx = (px + qx) / 2;
        const ny = (py + qy) / 2;
        const tx = (ax + bx) / 2 * h;
        const ty = (ay + by) / 2 * h;
        return $orient([
            x + px - ax * h, y + py - ay * h, false,
            x + qx + bx * h, y + qy + by * h, false,
            x - nx + tx, y - ny + ty, false,
            x - nx - tx, y - ny - ty, false
        ], cross);
    }

    const path: IPath = [x, y, false, x + px, y + py, false];

    if (joints === 2) {

        const angle   = Math.atan2(cross, dot);
        const segment = strokeOutlineArcSegmentService(r, angle, pixel_scale);
        const step    = angle / segment;
        for (let idx = 1; idx < segment; ++idx) {
            const cos = Math.cos(step * idx);
            const sin = Math.sin(step * idx);
            path.push(x + px * cos - py * sin, y + px * sin + py * cos, false);
        }

    } else if (joints === 1 && dot > -1) {

        // 先端までの長さと線の太さの比 (1 / cos(角度の半分)) が上限を超えたら、bevel にする
        const scale = 1 / (1 + dot);
        if (2 * scale <= miter_limit * miter_limit) {
            path.push(x + (px + qx) * scale, y + (py + qy) * scale, false);
        }
    }

    path.push(x + qx, y + qy, false);

    return $orient(path, cross);
};
