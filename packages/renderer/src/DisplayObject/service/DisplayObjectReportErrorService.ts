/**
 * @description 最後に知らせた例外の内容。毎フレーム同じ例外が出ても、コンソールを埋めないようにする
 *              The last reported message, so that the same error on every frame does not flood the console
 *
 * @type {string}
 * @private
 */
let $lastMessage: string = "";

/**
 * @description 描画中の例外をコンソールに知らせます。続けて同じ内容のときは 1 回だけ知らせます。
 *              Reports an error raised while drawing to the console. The same message in a row is reported once.
 *
 * @param  {unknown} error
 * @return {void}
 * @method
 * @protected
 */
export const execute = (error: unknown): void =>
{
    const message = error instanceof Error ? error.message : String(error);
    if (message === $lastMessage) {
        return ;
    }
    $lastMessage = message;
    console.error("[Next2D] rendering failed:", error);
};
