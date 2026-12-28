import type { IPath } from "../../interface/IPath";
import type { IPoint } from "../../interface/IPoint";
import { execute as meshCalculateLineRectangleUseCase } from "./MeshCalculateLineRectangleUseCase";
import { execute as meshCalculateCurveRectangleUseCase } from "./MeshCalculateCurveRectangleUseCase";
import { execute as meshGenerateCalculateRoundJoinUseCase } from "./MeshGenerateCalculateRoundJoinUseCase";
import { execute as meshGenerateCalculateBevelJoinUseCase } from "./MeshGenerateCalculateBevelJoinUseCase";
import { execute as meshGenerateCalculateRoundCapService } from "../service/MeshGenerateCalculateRoundCapService";
import { execute as meshGenerateCalculateSquareCapService } from "../service/MeshGenerateCalculateSquareCapService";
import { execute as meshGenerateCalculateJoinService } from "../service/MeshGenerateCalculateJoinService";
import { $context } from "../../WebGLUtil";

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
 * @description miter と、曲線どうしのつなぎ目なら、その形を外周に加えて true を返します。
 *              Adds the join to the outline and returns true for miter joins and joins between curves.
 *
 * @param  {IPath} vertices
 * @param  {number} prev - つなぎ目へ入る線分の、最後から 2 番目の点 (曲線なら制御点) の位置
 * @param  {number} index - つなぎ目の点の位置
 * @param  {number} next - つなぎ目から出る線分の、2 番目の点 (曲線なら制御点) の位置
 * @param  {number} r
 * @param  {number} pixel_scale
 * @param  {IPath[]} rectangles
 * @return {boolean}
 * @method
 * @private
 */
const $addDirectJoin = (
    vertices: IPath,
    prev: number,
    index: number,
    next: number,
    r: number,
    pixel_scale: number,
    rectangles: IPath[]
): boolean => {

    const isPrevCurve = vertices[prev + 2] as boolean;
    const isNextCurve = vertices[next + 2] as boolean;

    // 直線を含む bevel / round は、並ぶ矩形の頂点から求める
    if ($context.joints !== 1 && !(isPrevCurve && isNextCurve)) {
        return false;
    }

    const x = vertices[index] as number;
    const y = vertices[index + 1] as number;

    // 同じ点が続いていれば、違う点まで戻って向きを決める (曲線の制御点が端と重なる場合も同じ)
    let from = prev;
    while (from >= 3 && vertices[from] === x && vertices[from + 1] === y) {
        from -= 3;
    }
    let to = next;
    if (isNextCurve && vertices[to] === x && vertices[to + 1] === y) {
        to += 3;
    }

    const join = meshGenerateCalculateJoinService(
        x, y,
        x - (vertices[from] as number), y - (vertices[from + 1] as number),
        (vertices[to] as number) - x, (vertices[to + 1] as number) - y,
        r, pixel_scale, $context.joints, $context.miterLimit
    );
    if (join) {
        rectangles.splice(-1, 0, join);
    }
    return true;
};

/**
 * @description 線の外周を算出して塗りのフォーマットで返却
 *              Calculate the outer circumference of the line and return it in the format of the fill
 *
 * @param  {IPath} vertices
 * @param  {number} thickness
 * @return {IPath[]}
 * @method
 * @protected
 */
export const execute = (vertices: IPath, thickness: number): IPath[] =>
{
    // 再利用可能なオブジェクトを使用
    const startPoint = $startPoint;
    startPoint.x = vertices[0] as number;
    startPoint.y = vertices[1] as number;

    const controlPoint = $controlPoint;
    controlPoint.x = 0;
    controlPoint.y = 0;

    const endPoint = $endPoint;
    endPoint.x = 0;
    endPoint.y = 0;

    // 曲線の座標 1 単位が画面上で何ピクセルになるか (曲線の分割数を決めるのに使う)。
    // 描画行列の x 軸 / y 軸方向の拡大率の大きい方。
    const matrix = $context.$matrix;
    const scaleX = Math.sqrt(matrix[0] * matrix[0] + matrix[1] * matrix[1]);
    const scaleY = Math.sqrt(matrix[3] * matrix[3] + matrix[4] * matrix[4]);
    const pixelScale = scaleX > scaleY ? scaleX : scaleY;

    const rectangles: IPath[] = [];
    for (let idx = 3; idx < vertices.length; idx += 3) {

        const x = vertices[idx    ] as number;
        const y = vertices[idx + 1] as number;

        if (vertices[idx + 2] as boolean) {
            controlPoint.x = x;
            controlPoint.y = y;
            continue;
        }

        endPoint.x = x;
        endPoint.y = y;
        if (vertices[idx - 1] as boolean) {
            rectangles.push(
                meshCalculateCurveRectangleUseCase(startPoint, controlPoint, endPoint, thickness, pixelScale)
            );
        } else {
            rectangles.push(
                meshCalculateLineRectangleUseCase(startPoint, endPoint, thickness)
            );
        }

        // この線分の始点 (曲線なら、間に制御点がある)
        const start = vertices[idx - 1] as boolean ? idx - 6 : idx - 3;
        if (rectangles.length > 1 && !$addDirectJoin(
            vertices, start - 3, start, start + 3, thickness, pixelScale, rectangles
        )) {
            switch ($context.joints) {

                case 0: // bevel
                    meshGenerateCalculateBevelJoinUseCase(
                        startPoint.x, startPoint.y, thickness, rectangles
                    );
                    break;

                case 2: // round
                    meshGenerateCalculateRoundJoinUseCase(
                        startPoint.x, startPoint.y, thickness, rectangles
                    );
                    break;

            }
        }

        startPoint.x = endPoint.x;
        startPoint.y = endPoint.y;
    }

    // 始点と終点が繋がっているかどうかをチェック（浮動小数点誤差を考慮）
    const closedStartX = vertices[0] as number;
    const closedStartY = vertices[1] as number;
    const closedEndX = vertices[vertices.length - 3] as number;
    const closedEndY = vertices[vertices.length - 2] as number;
    const closedEpsilon = 0.0001;
    const isClosed = Math.abs(closedStartX - closedEndX) < closedEpsilon
        && Math.abs(closedStartY - closedEndY) < closedEpsilon
        && rectangles.length > 1;

    if (isClosed && $addDirectJoin(
        vertices, vertices.length - 6, 0, 3, thickness, pixelScale, rectangles
    )) {

        // つなぎ目は、加え終わっている

    } else if (isClosed) {

        // 始点と終点が繋がっている時はjointsの設定を適用
        switch ($context.joints) {

            case 0: // bevel
                meshGenerateCalculateBevelJoinUseCase(
                    closedStartX, closedStartY, thickness, rectangles, true
                );
                break;

            case 2: // round
                meshGenerateCalculateRoundJoinUseCase(
                    closedStartX, closedStartY, thickness, rectangles, true
                );
                break;

            default:
                break;

        }
    } else {

        // 始点と終点が繋がってない時はcapsの設定を適用
        switch ($context.caps) {

            case 1: // round
                meshGenerateCalculateRoundCapService(
                    vertices, thickness, rectangles
                );
                break;

            case 2: // square
                meshGenerateCalculateSquareCapService(
                    vertices, thickness, rectangles
                );
                break;

            default:
                break;

        }
    }

    return rectangles;
};