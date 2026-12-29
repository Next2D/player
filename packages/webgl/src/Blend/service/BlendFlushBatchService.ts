import { $context } from "../../WebGLUtil";
import { $currentBlendMode } from "../../Blend";
import {
    $canRestartInstanceRecording,
    $beginInstanceRecording
} from "@next2d/render-queue";

/**
 * @description たまっているインスタンスとブレンドを描き出します。これから描くものの設定は変えません。
 *              Draws the pending instances and blends without changing the settings of the next drawing.
 *
 * @return {void}
 * @method
 * @protected
 */
export const execute = (): void =>
{
    const canRestart = $canRestartInstanceRecording();

    const currentOperation = $context.globalCompositeOperation;
    $context.globalCompositeOperation = $currentBlendMode;
    $context.drawArraysInstanced();
    $context.globalCompositeOperation = currentOperation;

    if (canRestart) {
        $beginInstanceRecording();
    }
};
