import { $player } from "../../Player";
import { stage } from "@next2d/display";
import { $devicePixelRatio } from "../../CoreUtil";

/**
 * @description 現在のマウスの位置を取得します。
 *              Get the current mouse position.
 *
 * @param  {PointerEvent} event
 * @return {void}
 * @method
 * @protected
 */
export const execute = (event: PointerEvent): void =>
{
    let x = window.scrollX;
    let y = window.scrollY;

    // canvas の位置は画面の左上からの距離なので、親要素の位置を足すと二重になる
    // The canvas rect is already relative to the viewport; adding the parent offset would count it twice
    const canvas = event.target as HTMLCanvasElement;
    if (canvas) {
        const rect = canvas.getBoundingClientRect();
        x += rect.left;
        y += rect.top;
    }

    const tx = ($player.rendererWidth - stage.stageWidth * $player.rendererScale) / 2;
    const ty = ($player.rendererHeight - stage.stageHeight * $player.rendererScale) / 2;

    const scale = $player.rendererScale / $devicePixelRatio;
    stage.pointer.x = (event.pageX - x) / scale - tx / $player.rendererScale;
    stage.pointer.y = (event.pageY - y) / scale - ty / $player.rendererScale;
};