import type { Shape } from "../../Shape";

/**
 * @description 9 分割で描くかどうかを返します。回転や傾きがあるときは分割しません。
 *              Returns whether the shape is drawn with scale9Grid. Rotated or skewed shapes are not.
 *
 * @param  {Shape} shape
 * @param  {Float32Array | null} raw_matrix
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = (shape: Shape, raw_matrix: Float32Array | null): boolean =>
{
    return raw_matrix && shape.scale9Grid
        ? Math.abs(raw_matrix[1]) < 0.001 && Math.abs(raw_matrix[2]) < 0.0001
        : false;
};
