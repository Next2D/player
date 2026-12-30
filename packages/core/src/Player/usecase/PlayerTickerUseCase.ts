import { $player } from "../../Player";
import { stage } from "@next2d/display";
import { Event } from "@next2d/events";
import { $cacheStore } from "@next2d/cache";
import { execute as playerRenderingPostMessageService } from "../service/PlayerRenderingPostMessageService";
import { execute as playerRemoveCachePostMessageService } from "../service/PlayerRemoveCachePostMessageService";
import { execute as playerGamepadTickerService } from "../service/PlayerGamepadTickerService";

/**
 * @private
 * @constant
 * @type {Event}
 */
const enterFrameEvent: Event = new Event(Event.ENTER_FRAME);

/**
 * @private
 * @constant
 * @type {Event}
 */
const exitFrameEvent: Event = new Event(Event.EXIT_FRAME);

/**
 * @description 60fps のとき、1コマの長さに少し足りなくても処理する幅 (ms)。画面の更新の間隔は、前後に 1〜2ms ゆれる
 *              How early (ms) a frame may arrive at 60fps and still be processed. Display intervals jitter by 1-2ms
 *
 * @private
 * @constant
 * @type {number}
 */
const $EARLY_TOLERANCE: number = 2;

/**
 * @description 60fps のときの1コマの長さ (ms)。画面の更新ごとに進めるのは、この長さのときだけ
 *              Frame length (ms) at 60fps, the only rate that advances on every 60Hz display update
 *
 * @private
 * @constant
 * @type {number}
 */
const $SHORTEST_FRAME: number = 16;

/**
 * @description Playerの定期処理
 *              Regular processing of Player
 *
 * @param  {number} timestamp
 * @return {void}
 * @method
 * @protected
 */
export const execute = (timestamp: number): void =>
{
    if ($player.stopFlag) {
        return ;
    }

    // キャッシュ削除
    if ($cacheStore.$removeIds.length) {
        playerRemoveCachePostMessageService();
    }

    const time = timestamp - $player.startTime;
    // iOS などは時刻が 1ms 単位の整数で、60Hz の間隔は 15〜18 にゆれる。少し早く届いたときも処理しないと、コマが飛ぶ
    // Some environments such as iOS give whole-millisecond timestamps, so 60Hz intervals vary from 15 to 18.
    // A slightly early frame must also be processed, or it is skipped
    const tolerance = $player.fps > $SHORTEST_FRAME ? 0 : $EARLY_TOLERANCE;
    if (time >= $player.fps - tolerance) {

        // 早かった分は次の回で差し引くので、1 秒あたりの回数は増えない
        // The early part is taken off the next interval, so the number of frames per second does not grow
        $player.startTime = time < $player.fps
            ? $player.startTime + $player.fps
            : timestamp - time % $player.fps;

        // 定期処理
        stage.$ticker();

        // gamepad polling
        playerGamepadTickerService();

        // enter frame event
        if (stage.hasEventListener(Event.ENTER_FRAME)) {
            stage.dispatchEvent(enterFrameEvent);
        }

        // 描画情報を生成してworkerに送る
        if (stage.changed) {
            playerRenderingPostMessageService();
        }

        // LRU上限を超えたキャッシュを削除する。描画情報を送ったあとに行うことで、
        // worker には必ず「描画」→「削除」の順で届く(生成の途中で削除すると、
        // 作り直したキャッシュがあとから届いた削除で消えてしまう)。
        if ($cacheStore.$overLimit) {
            $cacheStore.evictOverLimit();
            if ($cacheStore.$removeIds.length) {
                playerRemoveCachePostMessageService();
            }
        }

        // タイマーにセットされたキャッシュを削除
        if ($cacheStore.$removeCache) {
            $cacheStore.removeTimerScheduledCache();
            // キャッシュ削除
            if ($cacheStore.$removeIds.length) {
                playerRemoveCachePostMessageService();
            }
        }

        // フレーム処理終了イベント
        if (stage.hasEventListener(Event.EXIT_FRAME)) {
            stage.dispatchEvent(exitFrameEvent);
        }
    }

    // next frame
    $player.timerId = requestAnimationFrame((timestamp: number): void =>
    {
        execute(timestamp);
    });
};