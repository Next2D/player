import type { IPath } from "../../interface/IPath";
import type { IPoint } from "../../interface/IPoint";

/**
 * @description 直線の矩形を計算
 *              Calculate the rectangle of a line
 *
 * @param  {IPoint} start_point
 * @param  {IPoint} end_point
 * @param  {number} thickness
 * @return {IPath}
 * @method
 * @protected
 */
export const execute = (
    start_point: IPoint,
    end_point: IPoint,
    thickness: number
): IPath => {

    const x = end_point.x - start_point.x;
    const y = end_point.y - start_point.y;

    // 進む向きを 90 度回した法線
    const length  = Math.sqrt(x * x + y * y);
    const normalX = length === 0 ? 0 : -(y / length) * thickness;
    const normalY = length === 0 ? 0 : x / length * thickness;

    return [
        start_point.x + normalX, start_point.y + normalY, false,
        end_point.x + normalX, end_point.y + normalY, false,
        end_point.x - normalX, end_point.y - normalY, false,
        start_point.x - normalX, start_point.y - normalY, false,
        start_point.x + normalX, start_point.y + normalY, false
    ];
};
