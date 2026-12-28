import type { Shape } from "../../Shape";

/**
 * @description 図形の範囲が、線のはみ出しのぶん描画に足りないときに、描画に使う範囲を返します。
 *              足りていれば null を返すので、graphics の xMin などをそのまま使います。
 *              9 分割で描く図形は、範囲が分割の位置を決めるので広げません。
 *              Returns the bounds to render with when the shape's own bounds cut off part of a stroke.
 *              null means its xMin and the others can be used as they are. Shapes drawn with
 *              scale9Grid are not expanded, because the bounds decide where they are divided.
 *
 * @param  {Shape} shape
 * @param  {boolean} is_grid_enabled
 * @return {Float64Array | null}
 * @method
 * @protected
 */
export const execute = (shape: Shape, is_grid_enabled: boolean): Float64Array | null =>
{
    const graphics = shape.graphics;
    return graphics.$hasStroke && !is_grid_enabled && !shape.isBitmap
        ? graphics.$renderBounds
        : null;
};
