import type { Context } from "../../Context";
import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import { $containerLayerStack } from "./ContextContainerBeginLayerUseCase";
import { $resetMaskState } from "../../Mask";
import { $terminateGrid } from "../../Grid";
import { $gradientData } from "../../Gradient";
import { $clearFillBufferSetting } from "../../Mesh";
import { flushTextUploads, disposeTextUploads } from "../../TextUploadBatch";
import { execute as beginPath } from "../../PathCommand/service/PathCommandBeginPathService";
import { execute as stencilResetService } from "../../Stencil/service/StencilResetService";
import { execute as frameBufferManagerTransferAtlasTextureService } from "../../FrameBufferManager/service/FrameBufferManagerTransferAtlasTextureService";
import { execute as frameBufferManagerUnBindAttachmentObjectService } from "../../FrameBufferManager/service/FrameBufferManagerUnBindAttachmentObjectService";
import { execute as frameBufferManagerReleaseAttachmentObjectUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerReleaseAttachmentObjectUseCase";
import {
    $gl,
    $disableScissorTest,
    $disableStencilTest
} from "../../WebGLUtil";

/**
 * @description 描画の途中で例外が出たあと、途中のレイヤー・マスク・塗りを捨て、描画先をメインに戻す。
 *              残っていると、次のフレームの描画に混ざったり、違う描画先に描いたりする。
 *              Drops the layers, masks and fills left halfway by an error and returns the target to main.
 *              Anything left over would mix into the next frame or be drawn to the wrong target.
 *
 * @param  {Context} context
 * @return {void}
 * @method
 * @protected
 */
export const execute = (context: Context): void =>
{
    // 溜めていた描画と塗り
    context.clearArraysInstanced();
    $clearFillBufferSetting();
    $terminateGrid();
    $gradientData.length = 0;
    beginPath();
    context.$stack.length = 0;

    // GL の描画設定
    $gl.colorMask(true, true, true, true);
    $gl.stencilMask(0xff);
    $gl.disable($gl.SAMPLE_ALPHA_TO_COVERAGE);
    $disableStencilTest();
    $disableScissorTest();
    stencilResetService();

    // 描き終えていた文字と図形はキャッシュとして使われるので、アトラスへ写しておく
    // Text and shapes already drawn are used as caches, so copy them to the atlas
    try {
        flushTextUploads();
        frameBufferManagerTransferAtlasTextureService();
    } catch {
        disposeTextUploads();
    }

    // 途中のレイヤーを解放して、メインに戻す
    while ($containerLayerStack.length) {
        frameBufferManagerReleaseAttachmentObjectUseCase(context.$mainAttachmentObject as IAttachmentObject);
        context.$mainAttachmentObject = $containerLayerStack.pop() as IAttachmentObject;
    }

    // マスク
    $resetMaskState();
    const mainAttachment = context.$mainAttachmentObject;
    if (mainAttachment) {
        mainAttachment.mask      = false;
        mainAttachment.clipLevel = 0;
    }

    // 付いている描画先が分からないので、外してから付け直す
    // The bound target is unknown, so unbind it before binding main again
    frameBufferManagerUnBindAttachmentObjectService();
    if (mainAttachment) {
        context.bind(mainAttachment);
        $disableScissorTest();
        $gl.clear($gl.STENCIL_BUFFER_BIT);
    }
};
