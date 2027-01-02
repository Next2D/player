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
    // フォーカスを持っていたものだけを切り替えの相手にする
    // Only a field that had focus counts as the other side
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
                // 選択中の登録は、入力欄だったときに focus の処理が行う。
                // ここで登録すると、ただの文字までキー入力を受け取り、stage に届かなくなる
                // The focus setter registers the selection, and only for input fields.
                // Registering it here would let plain text swallow the keys meant for the stage
                $setRelatedTextField(focusedTextField);
                (displayObject as unknown as TextField).focus = true;
                $setRelatedTextField(null);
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