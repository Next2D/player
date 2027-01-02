import type { DisplayObject } from "@next2d/display";
import type { TextField } from "@next2d/text";
import { stage } from "@next2d/display";
import { PointerEvent } from "@next2d/events";
import {
    $setSelectedTextField,
    $getSelectedTextField,
    $setRelatedTextField,
    $textArea
} from "@next2d/text";
import {
    $hitObject,
    $hitMatrix
} from "../../CoreUtil";

/**
 * @description ポインターダウンイベントを処理します。
 *              Processes the pointer down event.
 *
 * @return {void}
 * @method
 * @protected
 */
export const execute = <D extends DisplayObject> (): void =>
{
    const displayObject = $hitObject.hit as unknown as D;

    // 選択中のTextFieldがある場合はフォーカスを解除します。
    const selectedTextField = $getSelectedTextField();
    // 入力欄ではない文字も選択中になるので、フォーカスを持っていたものだけを切り替えの相手にする
    // Plain text can be selected too, so only a field that had focus counts as the other side
    const focusedTextField = selectedTextField && selectedTextField.focus ? selectedTextField : null;
    if (selectedTextField) {
        if (!displayObject || selectedTextField.instanceId !== displayObject.instanceId) {
            $setRelatedTextField(displayObject && displayObject.isText
                && (displayObject as unknown as TextField).type === "input"
                ? displayObject as unknown as TextField
                : null);
            selectedTextField.focus = false;
            $setRelatedTextField(null);
            $setSelectedTextField(null);
        }
    }

    if (displayObject) {

        if (displayObject.isText) {

            if (!(displayObject as unknown as TextField).focus) {
                $setRelatedTextField(focusedTextField);
                (displayObject as unknown as TextField).focus = true;
                $setRelatedTextField(null);
                $setSelectedTextField(displayObject as unknown as TextField);
            } else {
                setTimeout((): void =>
                {
                    $textArea.focus();
                }, 300);
            }

            (displayObject as unknown as TextField).setFocusIndex(
                $hitObject.x - $hitMatrix[4],
                $hitObject.y - $hitMatrix[5]
            );
        }

        // ヒットしたDisplayObjectポインターダウンイベントを発火します。
        if (displayObject.willTrigger(PointerEvent.POINTER_DOWN)) {
            displayObject.dispatchEvent(
                new PointerEvent(PointerEvent.POINTER_DOWN)
            );
        }

    } else {
        // ステージ全体のポインターダウンイベントを発火します。
        if (stage.willTrigger(PointerEvent.POINTER_DOWN)) {
            stage.dispatchEvent(
                new PointerEvent(PointerEvent.POINTER_DOWN)
            );
        }
    }
};