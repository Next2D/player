import type { IPoint } from "../../interface/IPoint";

/**
 * @description 直線の法線ベクトルを計算
 *              Calculate the normal vector of a line
 *
 * @param  {number} x
 * @param  {number} y
 * @param  {number} thickness
 * @return {IPoint}
 * @method
 * @protected
 */
export const execute = (x: number, y: number, thickness: number): IPoint =>
{
    const magnitude = Math.sqrt(x * x + y * y);
    if (magnitude === 0) {
        // 同じ点が続く線には向きが無い。0 で割ると頂点が NaN になる
        return { "x": 0, "y": 0 };
    }
    return {
        "x": -(y / magnitude) * thickness,
        "y": x  / magnitude * thickness
    };
};