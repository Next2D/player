/**
 * @description 描けないオブジェクトの、末尾のブレンドとフィルターのデータを読み飛ばし、次の位置を返します。
 *              Skips the blend and filter data at the end of an object that cannot be drawn,
 *              and returns the next position.
 *
 * @param  {Float32Array} render_queue
 * @param  {number} index
 * @return {number}
 * @method
 * @protected
 */
export const execute = (render_queue: Float32Array, index: number): number =>
{
    // blend mode
    index++;

    // use filter
    if (!render_queue[index++]) {
        return index;
    }

    // updated(1) + bounds(4)
    index += 5;

    const length = render_queue[index++];
    return index + length;
};
