import { renderQueue } from "./RenderQueue";

/**
 * @description 続けて追加されたインスタンスのデータを、使い回すために写し取ります。
 *              写し取る間に別の描き方 (フィルター・マスク・特殊なブレンドなど) が挟まると、
 *              インスタンスだけでは同じ絵にならないので、結果を渡しません。
 *              Copies the data of instances added in a row, to be reused. If another kind of drawing (a filter,
 *              a mask, a special blend and so on) comes in between, the instances alone do not give the same
 *              result, so nothing is returned.
 */
let $active: boolean = false;
let $broken: boolean = false;
let $start: number = 0;

/**
 * @description 写し取っている途中かどうか
 *              Whether instances are being recorded
 *
 * @return {boolean}
 */
export const $isInstanceRecording = (): boolean =>
{
    return $active;
};

/**
 * @description 写し取りを始める
 *              Starts recording
 *
 * @return {void}
 */
export const $beginInstanceRecording = (): void =>
{
    $active = true;
    $broken = false;
    $start  = renderQueue.offset;
};

/**
 * @description ためたインスタンスを描き出すときに呼ぶ。別の描き方をする処理は、必ず先にこれを通る
 *              Called when the pending instances are drawn. Any other kind of drawing always goes through this first
 *
 * @return {void}
 */
export const $breakInstanceRecording = (): void =>
{
    $broken = true;
};

/**
 * @description ブレンドなどを切り替えるために、前のインスタンスを描き出す前に呼ぶ。
 *              まだ何も写し取っていなければ、描き出したあとから写し取れる
 *              Called before drawing the previous instances to switch the blend mode and so on.
 *              While nothing has been recorded yet, the recording can start after the switch
 *
 * @return {boolean}
 */
export const $canRestartInstanceRecording = (): boolean =>
{
    return $active && !$broken && $start === renderQueue.offset;
};

/**
 * @description 写し取りをやめる
 *              Cancels recording
 *
 * @return {void}
 */
export const $cancelInstanceRecording = (): void =>
{
    $active = false;
};

/**
 * @description 写し取りを終えて、データを返す。使い回せないときは null を返す
 *              Ends recording and returns the data, or null when it cannot be reused
 *
 * @return {Float32Array | null}
 */
export const $endInstanceRecording = (): Float32Array | null =>
{
    const data = $active && !$broken
        ? renderQueue.buffer.slice($start, renderQueue.offset)
        : null;
    $active = false;
    return data;
};

/**
 * @description 写し取ったデータを、そのまま追加する
 *              Appends recorded data as is
 *
 * @param  {Float32Array} data
 * @return {void}
 */
export const $appendInstances = (data: Float32Array): void =>
{
    if (renderQueue.buffer.length < renderQueue.offset + data.length) {
        renderQueue.resize(data.length);
    }
    renderQueue.buffer.set(data, renderQueue.offset);
    renderQueue.offset += data.length;
};
