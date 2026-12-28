import { $gl } from "../../WebGLUtil";

/**
 * @description 消去する色 (使い回して確保を避ける)
 *              Color to clear with (reused to avoid allocations)
 *
 * @type {Float32Array}
 * @const
 */
const $color: Float32Array = new Float32Array(4);

/**
 * @description 背景色を更新
 *              Update background color
 *
 * @param  {number} red
 * @param  {number} green
 * @param  {number} blue
 * @param  {number} alpha
 * @return {void}
 * @method
 * @protected
 */
export const execute = (red: number, green: number, blue: number, alpha: number): void =>
{
    // clearColor と clear では、背景のほかに何も描かないフレームで、色が入らず透明になる環境がある (macOS の Chrome)
    // With clearColor and clear, some environments (Chrome on macOS) end up transparent when a frame draws nothing else
    if (typeof $gl.clearBufferfv === "function") {
        $color[0] = red;
        $color[1] = green;
        $color[2] = blue;
        $color[3] = alpha;
        $gl.clearBufferfv($gl.COLOR, 0, $color);
        $gl.clear($gl.STENCIL_BUFFER_BIT);
        return ;
    }

    // clearBufferfv を持たない実行環境
    $gl.clearColor(red, green, blue, alpha);
    $gl.clear($gl.COLOR_BUFFER_BIT | $gl.STENCIL_BUFFER_BIT);
    $gl.clearColor(0, 0, 0, 0);
};
