import type { DisplayObject } from "@next2d/display";
import { $setEvent } from "@next2d/events";
import { $player } from "../../Player";
import { execute as playerHitTestUseCase } from "../../Player/usecase/PlayerHitTestUseCase";
import { execute as playerSetCurrentMousePointService } from "../../Player/service/PlayerSetCurrentMousePointService";
import { execute as playerPointerDownEventService } from "../../Player/service/PlayerPointerDownEventService";
import { execute as playerDoubleClickEventService } from "../../Player/service/PlayerDoubleClickEventService";
import { execute as canvasIsDoubleClickTargetService } from "../service/CanvasIsDoubleClickTargetService";
import { $hitObject } from "../../CoreUtil";

/**
 * @type {number}
 * @private
 */
let $timerId: number;

/**
 * @type {boolean}
 * @private
 */
let $wait: boolean = false;

/**
 * @description 初回に押された表示オブジェクト（なければ null）
 *              The display object pressed first, or null if there was none
 *
 * @type {DisplayObject | null}
 * @private
 */
let $firstHit: DisplayObject | null = null;

/**
 * @description プレイヤーのポインターダウンイベントを処理します。
 *              Processes the player's pointer down event.
 *
 * @param  {PointerEvent} event
 * @return {void}
 * @method
 * @protected
 */
export const execute = (event: PointerEvent): void =>
{
    const element = event.target as HTMLCanvasElement;
    if (!element) {
        return ;
    }

    $player.mouseState = "down";
    element.setPointerCapture(event.pointerId);

    $setEvent(event);
    playerSetCurrentMousePointService(event);

    // start position
    playerHitTestUseCase();

    if ($hitObject.hit) {
        event.preventDefault();
    }

    // fixed logic
    clearTimeout($timerId);

    // 別の対象を続けて押したときは、ダブルタップにせず、新しい初回のタップとして扱う
    // Pressing a different target is a new first tap, not a double tap
    const hit = $hitObject.hit as unknown as DisplayObject | null;
    if (!$wait || !canvasIsDoubleClickTargetService($firstHit, hit)) {

        // 初回のタップであればダブルタップを待機モードに変更
        $wait = true;
        $firstHit = hit;

        // ダブルタップ有効期限をセット
        $timerId = setTimeout((): void =>
        {
            $wait = false;
            $firstHit = null;
        }, 300);

        playerPointerDownEventService();

    } else {

        // ダブルタップを終了
        $wait = false;
        $firstHit = null;

        playerDoubleClickEventService();

    }
};