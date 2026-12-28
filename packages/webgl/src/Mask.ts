/**
 * @description マスク描画中かどうか
 *              Whether the mask is being drawn
 *
 * @type {boolean}
 * @default false
 * @private
 */
let $maskDrawingState: boolean = false;

/**
 * @description マスク描画の状態をセット
 *              Set the state of mask drawing
 *
 * @param  {boolean} state
 * @return {void}
 * @method
 * @public
 */
export const $setMaskDrawing = (state: boolean): void =>
{
    $maskDrawingState = state;
};

/**
 * @description マスク描画中かどうかを返却
 *              Returns whether the mask is being drawn
 *
 * @return {boolean}
 * @method
 * @public
 */
export const $isMaskDrawing = (): boolean =>
{
    return $maskDrawingState;
};

/**
 * @type {Map<number, Float32Array>}
 * @private
 */
export const $clipBounds: Map<number, Float32Array> = new Map();

/**
 * @type {Map<number, number>}
 * @private
 */
export const $clipLevels: Map<number, number> = new Map();

/**
 * @description レイヤーの中にいる間、外側のマスクの範囲とレベルを預かる
 *              Keeps the bounds and levels of the outer masks while inside a layer
 *
 * @type {array}
 * @private
 */
const $maskStack: { "bounds": Map<number, Float32Array>, "levels": Map<number, number> }[] = [];

/**
 * @description レイヤーは専用の描画先で、マスクのレベルも 1 から数え直す。外側と同じ表を使うと
 *              外側の値を上書きして消してしまうので、レイヤーに入る前に預ける。
 *              A layer has its own target and counts mask levels from 1 again. Sharing the tables would overwrite
 *              and clear the outer values, so they are put aside before entering the layer.
 *
 * @return {void}
 * @method
 * @protected
 */
export const $pushMaskState = (): void =>
{
    $maskStack.push({
        "bounds": new Map($clipBounds),
        "levels": new Map($clipLevels)
    });
    $clipBounds.clear();
    $clipLevels.clear();
};

/**
 * @description レイヤーから出たあと、預けた外側のマスクの範囲とレベルを戻す
 *              Puts the outer bounds and levels back after leaving the layer
 *
 * @return {void}
 * @method
 * @protected
 */
export const $popMaskState = (): void =>
{
    $clipBounds.clear();
    $clipLevels.clear();

    const state = $maskStack.pop();
    if (!state) {
        return ;
    }
    for (const [level, bounds] of state.bounds) {
        $clipBounds.set(level, bounds);
    }
    for (const [level, value] of state.levels) {
        $clipLevels.set(level, value);
    }
};

/**
 * @description マスクの状態をすべて初期化する
 *              Resets every mask state
 *
 * @return {void}
 * @method
 * @protected
 */
export const $resetMaskState = (): void =>
{
    $maskStack.length = 0;
    $clipBounds.clear();
    $clipLevels.clear();
    $maskDrawingState = false;
};
