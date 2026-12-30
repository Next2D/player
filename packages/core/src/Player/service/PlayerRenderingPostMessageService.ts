
import type { IRenderMessage } from "../../interface/IRenderMessage";
import { $rendererWorker } from "../../RendererWorker";
import { $cacheStore } from "@next2d/cache";
import { stage } from "@next2d/display";
import { renderQueue } from "@next2d/render-queue";
import { $renderMatrix } from "../../CoreUtil";

/**
 * @type {Float32Array}
 * @private
 */
export const $COLOR_ARRAY_IDENTITY: Float32Array = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

/**
 * @type {ImageBitmap[]}
 * @private
 */
const $imageBitmaps: ImageBitmap[] = [];

/**
 * @description レンダリングメッセージ
 *              Rendering message
 *
 * @type {object}
 * @private
 */
const $message: IRenderMessage = {
    "command": "render",
    "buffer": null,
    "length": 0,
    "imageBitmaps": null
};

/**
 * @description Transferableオブジェクト
 *              Transferable object
 *
 * @type {Transferable[]}
 * @private
 */
const $options: Transferable[] = [];

let $limitRenderQueue: boolean = false;
let $pendingRenders: number = 0;

/**
 * @description レンダラーに処理中のまま預けておける描画の数の上限。
 *              1 にすると、返事が届くまで次の描画を送れず、メインとレンダラーが順番待ちになる:
 *              メインが描画を送るまでの時間とレンダラーの 1 回の処理時間の合計が画面の更新 1 回分を
 *              超えると、どちらも単独では間に合っていても 1 コマ抜ける。2 なら、レンダラーが前の描画を
 *              処理している間にメインが次の描画を作って送れる。溜まり続けることはない (上限で止まる)。
 *              The maximum number of renders left with the renderer at a time. With 1, the next
 *              render cannot be sent until the reply arrives, which serializes the two threads: a
 *              frame is dropped whenever the main thread's time before sending plus the renderer's
 *              time for one render exceeds one display refresh, even though each fits on its own.
 *              With 2, the main thread can build and send the next render while the renderer works
 *              on the previous one. The backlog stays bounded by this limit.
 *
 * @type {number}
 * @const
 */
const $MAX_PENDING_RENDERS: number = 2;

/**
 * @description 描画側の準備が終わったことを伝える関数（伝えた後は null）
 *              The function that reports the renderer is ready (null after it was called)
 *
 * @type {Function | null}
 * @private
 */
let $resolveRendererReady: (() => void) | null = null;

/**
 * @description 描画側の準備に失敗したことを伝える関数（伝えた後は null）
 *              The function that reports the renderer failed to start (null after it was called)
 *
 * @type {Function | null}
 * @private
 */
let $rejectRendererReady: ((error: Error) => void) | null = null;

/**
 * @description 描画側 (レンダラーのワーカー) の準備が終わったら解決する Promise。
 *              ワーカーは初期化の最後に renderFlowControl を送るので、それを合図にする。
 *              準備 (描画コンテキストの作成、シェーダーのコンパイルなど) の間は何も描けない。
 *              A promise resolved when the renderer worker has finished its initialization.
 *              The worker posts renderFlowControl at the end of its initialization, which is
 *              used as the signal. Nothing can be drawn during the setup
 *              (creating the context, compiling shaders, ...).
 *
 * @type {Promise<void>}
 * @protected
 */
export const $rendererReady: Promise<void> = new Promise<void>((resolve, reject): void =>
{
    $resolveRendererReady = resolve;
    $rejectRendererReady  = reject;
});

// 待っている側には失敗が伝わる。まだ誰も待っていないときに、未処理の拒否として報告されないようにする
// Awaiting callers still see the failure; this only avoids an unhandled-rejection report before anyone awaits
$rendererReady.catch((): undefined => undefined);

// 受け取りイベントを登録
$rendererWorker.addEventListener("message", (event: MessageEvent): void =>
{
    if (event.data.message === "renderFlowControl") {
        $limitRenderQueue = Boolean(event.data.enabled);
        if (event.data.maxTextureSize > 0) {
            stage.$maxTextureSize = event.data.maxTextureSize;
        }
        if ($resolveRendererReady) {
            $resolveRendererReady();
        }
        $resolveRendererReady = null;
        $rejectRendererReady  = null;
        return;
    }
    // どの描画方式も使えなかった。createRootMovieClip が待ち続けないように、失敗として伝える
    if (event.data.message === "rendererFailure" && event.data.reason === "initialize") {
        if ($rejectRendererReady) {
            $rejectRendererReady(new Error(`Renderer initialization failed: ${event.data.detail}`));
        }
        $resolveRendererReady = null;
        $rejectRendererReady  = null;
        return;
    }
    // 描画に失敗し、送った画像などが Worker に残っていない。送信済みの記録を消して、送り直す
    // Rendering failed and what was sent is not kept in the worker. Forget what was sent and send it again
    if (event.data.message === "rendererFailure" && event.data.reason === "render") {
        $cacheStore.reset();
        stage.changed = true;
        return;
    }
    if (event.data.message !== "render") {
        return ;
    }

    $pendingRenders = Math.max(0, $pendingRenders - 1);

    const buffer = event.data.buffer;
    if (renderQueue.buffer.length > buffer.length) {
        return ;
    }

    renderQueue.buffer = buffer;
});

/**
 * @description レンダリングデータを生成してworkerに送る
 *              Generate rendering data and send it to the worker
 *
 * @return {void}
 * @method
 * @protected
 */
export const execute = (): void =>
{
    // Do not generate/consume cache changes while the renderer has a backlog.
    // stage.changed remains set, so the next tick sends the latest display state.
    if ($limitRenderQueue && $pendingRenders >= $MAX_PENDING_RENDERS) {
        return;
    }

    renderQueue.offset   = 0;
    $options.length      = 0;
    $imageBitmaps.length = 0;
    stage.$generateRenderQueue(
        stage, $imageBitmaps, $renderMatrix, $COLOR_ARRAY_IDENTITY
    );

    if (!renderQueue.offset) {
        return ;
    }

    // update buffer
    renderQueue.trim();
    $message.buffer = renderQueue.buffer;
    $message.length = renderQueue.offset;
    $options.push(renderQueue.buffer.buffer);

    // postMessage
    $message.imageBitmaps = null;
    if ($imageBitmaps.length) {
        $message.imageBitmaps = $imageBitmaps;
        $options.push(...$imageBitmaps);
    }

    $rendererWorker.postMessage($message, $options);
    $pendingRenders++;
};
