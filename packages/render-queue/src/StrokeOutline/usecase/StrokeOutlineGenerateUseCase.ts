import type { IPath } from "../../interface/IPath";
import type { IPoint } from "../../interface/IPoint";
import { execute as strokeOutlineLineService } from "../service/StrokeOutlineLineService";
import { execute as strokeOutlineCurveService } from "../service/StrokeOutlineCurveService";
import { execute as strokeOutlineJoinService } from "../service/StrokeOutlineJoinService";
import { execute as strokeOutlineRoundCapService } from "../service/StrokeOutlineRoundCapService";
import { execute as strokeOutlineSquareCapService } from "../service/StrokeOutlineSquareCapService";

/**
 * @description 再利用可能なPointオブジェクト（GC回避）
 *              Reusable Point objects (avoid GC)
 *
 * @type {IPoint}
 * @private
 */
const $startPoint: IPoint = { "x": 0, "y": 0 };
const $controlPoint: IPoint = { "x": 0, "y": 0 };
const $endPoint: IPoint = { "x": 0, "y": 0 };

/**
 * @description つなぎ目の形を、つなぎ目に入る向きと出る向きから求めて外周に加えます。
 *              Adds a join, computed from the directions entering and leaving it, to the outline.
 *
 * @param  {IPath} vertices
 * @param  {number} prev - つなぎ目へ入る線分の、最後から 2 番目の点 (曲線なら制御点) の位置
 * @param  {number} index - つなぎ目の点の位置
 * @param  {number} next - つなぎ目から出る線分の、2 番目の点 (曲線なら制御点) の位置
 * @param  {number} r
 * @param  {number} pixel_scale
 * @param  {number} joints
 * @param  {number} miter_limit
 * @param  {IPath[]} rectangles
 * @return {void}
 * @method
 * @private
 */
const $addJoin = (
    vertices: IPath,
    prev: number,
    index: number,
    next: number,
    r: number,
    pixel_scale: number,
    joints: number,
    miter_limit: number,
    rectangles: IPath[]
): void => {

    const x = vertices[index] as number;
    const y = vertices[index + 1] as number;

    // 同じ点が続いていれば、違う点まで戻って向きを決める (曲線の制御点が端と重なる場合も同じ)
    let from = prev;
    while (from >= 3 && vertices[from] === x && vertices[from + 1] === y) {
        from -= 3;
    }
    let to = next;
    if (vertices[next + 2] as boolean && vertices[to] === x && vertices[to + 1] === y) {
        to += 3;
    }

    const join = strokeOutlineJoinService(
        x, y,
        x - (vertices[from] as number), y - (vertices[from + 1] as number),
        (vertices[to] as number) - x, (vertices[to + 1] as number) - y,
        r, pixel_scale, joints, miter_limit
    );
    if (join) {
        rectangles.splice(-1, 0, join);
    }
};

/**
 * @description 線の外周を算出して塗りのフォーマットで返却。WebGL と WebGPU の両方が使う。
 *              Calculate the outer circumference of the line and return it in the format of the fill.
 *              Used by both WebGL and WebGPU.
 *
 * @param  {IPath} vertices
 * @param  {number} thickness - 線の太さの半分
 * @param  {number} pixel_scale - 座標 1 単位が画面上で何ピクセルになるか (曲線や丸みの分割数を決めるのに使う)
 * @param  {number} joints - 0: bevel, 1: miter, 2: round
 * @param  {number} caps - 0: none, 1: round, 2: square
 * @param  {number} miter_limit
 * @return {IPath[]}
 * @method
 * @protected
 */
export const execute = (
    vertices: IPath,
    thickness: number,
    pixel_scale: number,
    joints: number,
    caps: number,
    miter_limit: number
): IPath[] => {

    const rectangles: IPath[] = [];
    const length = vertices.length;
    if (length < 6) {
        return rectangles;
    }

    const startPoint = $startPoint;
    startPoint.x = vertices[0] as number;
    startPoint.y = vertices[1] as number;

    const controlPoint = $controlPoint;
    const endPoint = $endPoint;

    for (let idx = 3; idx < length; idx += 3) {

        const x = vertices[idx    ] as number;
        const y = vertices[idx + 1] as number;

        if (vertices[idx + 2] as boolean) {
            controlPoint.x = x;
            controlPoint.y = y;
            continue;
        }

        endPoint.x = x;
        endPoint.y = y;

        const isCurve = vertices[idx - 1] as boolean;
        rectangles.push(isCurve
            ? strokeOutlineCurveService(startPoint, controlPoint, endPoint, thickness, pixel_scale)
            : strokeOutlineLineService(startPoint, endPoint, thickness)
        );

        if (rectangles.length > 1) {
            // この線分の始点 (曲線なら、間に制御点がある)
            const start = isCurve ? idx - 6 : idx - 3;
            $addJoin(
                vertices, start - 3, start, start + 3,
                thickness, pixel_scale, joints, miter_limit, rectangles
            );
        }

        startPoint.x = endPoint.x;
        startPoint.y = endPoint.y;
    }

    // 始点と終点が繋がっているかどうかをチェック（浮動小数点誤差を考慮）
    const epsilon = 0.0001;
    if (rectangles.length > 1
        && Math.abs((vertices[0] as number) - (vertices[length - 3] as number)) < epsilon
        && Math.abs((vertices[1] as number) - (vertices[length - 2] as number)) < epsilon
    ) {

        $addJoin(
            vertices, length - 6, 0, 3,
            thickness, pixel_scale, joints, miter_limit, rectangles
        );

    } else if (rectangles.length > 0) {

        // 始点と終点が繋がってない時はcapsの設定を適用
        switch (caps) {

            case 1: // round
                strokeOutlineRoundCapService(vertices, thickness, rectangles, pixel_scale);
                break;

            case 2: // square
                strokeOutlineSquareCapService(vertices, thickness, rectangles);
                break;

            default:
                break;

        }
    }

    return rectangles;
};
