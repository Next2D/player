import type { ITextureObject } from "../../interface/ITextureObject";
import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { IComplexBlendItem } from "../../interface/IComplexBlendItem";
import { execute as variantsBlendDrawShaderService } from "../../Shader/Variants/Blend/service/VariantsBlendDrawShaderService";
import { execute as variantsBlendMatrixTextureShaderService } from "../../Shader/Variants/Blend/service/VariantsBlendMatrixTextureShaderService";
import { execute as shaderManagerSetMatrixTextureUniformService } from "../../Shader/ShaderManager/service/ShaderManagerSetMatrixTextureUniformService";
import { execute as shaderManagerSetBlendWithColorTransformUniformService } from "../../Shader/ShaderManager/service/ShaderManagerSetBlendWithColorTransformUniformService";
import { execute as shaderManagerDrawTextureUseCase } from "../../Shader/ShaderManager/usecase/ShaderManagerDrawTextureUseCase";
import { execute as frameBufferManagerGetTextureFromNodeUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerGetTextureFromNodeUseCase";
import { execute as frameBufferManagerCopyTextureRegionUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerCopyTextureRegionUseCase";
import { execute as frameBufferManagerGetAttachmentObjectUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerGetAttachmentObjectUseCase";
import { execute as frameBufferManagerReleaseAttachmentObjectUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerReleaseAttachmentObjectUseCase";
import { execute as frameBufferManagerTransferTextureFromRectUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerTransferTextureFromRectUseCase";
import { execute as textureManagerGetMainTextureFromBoundsUseCase } from "../../TextureManager/usecase/TextureManagerGetMainTextureFromBoundsUseCase";
import { execute as textureManagerReleaseTextureObjectUseCase } from "../../TextureManager/usecase/TextureManagerReleaseTextureObjectUseCase";
import { execute as textureManagerBind0UseCase } from "../../TextureManager/usecase/TextureManagerBind0UseCase";
import { execute as textureManagerBind01UseCase } from "../../TextureManager/usecase/TextureManagerBind01UseCase";
import { execute as blendResetService } from "../service/BlendResetService";
import { $context } from "../../WebGLUtil";
import {
    $complexBlendQueue,
    $complexBlendQueueRect,
    $clearComplexBlendQueue
} from "../ComplexBlendQueue";

/**
 * @description アトラスから絵を取り出し、伸縮や回転があれば、描く大きさのテクスチャに描き直す
 *              Takes the image out of the atlas, redrawing it at the displayed size when transformed
 *
 * @param  {IComplexBlendItem} item
 * @return {ITextureObject}
 * @method
 * @private
 */
const $createSource = (item: IComplexBlendItem): ITextureObject =>
{
    const { node, matrix, width, height } = item;

    const textureObject = frameBufferManagerGetTextureFromNodeUseCase(node);
    if (matrix[0] === 1 && matrix[1] === 0 && matrix[3] === 0 && matrix[4] === 1) {
        return textureObject;
    }

    const attachmentObject = frameBufferManagerGetAttachmentObjectUseCase(width, height, false);
    $context.bind(attachmentObject);
    $context.setTransform(
        matrix[0], matrix[1], matrix[3], matrix[4],
        width  / 2 - (matrix[0] * node.w + matrix[3] * node.h) / 2,
        height / 2 - (matrix[1] * node.w + matrix[4] * node.h) / 2
    );

    const shaderManager = variantsBlendMatrixTextureShaderService();
    shaderManagerSetMatrixTextureUniformService(
        shaderManager, textureObject.width, textureObject.height
    );
    textureManagerBind0UseCase(textureObject, true);
    shaderManagerDrawTextureUseCase(shaderManager);
    textureManagerReleaseTextureObjectUseCase(textureObject);

    const scaledTextureObject = attachmentObject.texture as ITextureObject;
    frameBufferManagerReleaseAttachmentObjectUseCase(attachmentObject, false);
    return scaledTextureObject;
};

/**
 * @description ためておいた、背景を読むブレンドを描きます。互いに重ならないので、背景は 1 回だけ読み、
 *              すべての合成を終えてから、描画先を 1 回だけ切り替えて書き戻します。
 *              Draws the queued backdrop-reading blends. As they never overlap, the backdrop is read once,
 *              and all results are written back after a single switch of the destination.
 *
 * @return {void}
 * @method
 * @protected
 */
export const execute = (): void =>
{
    if (!$complexBlendQueue.length) {
        return ;
    }

    // 途中で呼ばれる処理から、もう一度ここへ来ないように、先に取り出しておく
    // Take the items out first so that nothing called below can enter here again
    const items = $complexBlendQueue.slice();
    $clearComplexBlendQueue();

    const currentAttachmentObject = $context.currentAttachmentObject;
    $context.save();

    // 描画先の外は読み書きされないので、範囲から除く
    // Nothing is read or written outside the destination, so leave it out
    const mainAttachmentObject = $context.$mainAttachmentObject as IAttachmentObject;
    const left   = Math.max(0, $complexBlendQueueRect[0]);
    const top    = Math.max(0, $complexBlendQueueRect[1]);
    const right  = Math.min(mainAttachmentObject.width, $complexBlendQueueRect[2]);
    const bottom = Math.min(mainAttachmentObject.height, $complexBlendQueueRect[3]);
    if (right > left && bottom > top) {

        const mainTextureObject = textureManagerGetMainTextureFromBoundsUseCase(
            left, top, right - left, bottom - top
        );

        blendResetService();

        const results: IAttachmentObject[] = [];
        for (let idx = 0; idx < items.length; ++idx) {

            const item = items[idx];
            const { color, width, height } = item;

            const srcTextureObject = $createSource(item);
            const dstTextureObject = frameBufferManagerCopyTextureRegionUseCase(
                mainTextureObject, item.x, item.y, width, height
            );

            const attachmentObject = frameBufferManagerGetAttachmentObjectUseCase(width, height, false);
            $context.bind(attachmentObject);

            textureManagerBind01UseCase(dstTextureObject, srcTextureObject);
            const shaderManager = variantsBlendDrawShaderService(item.blendMode, true);
            shaderManagerSetBlendWithColorTransformUniformService(
                shaderManager,
                color[0], color[1], color[2], color[3], color[4], color[5], color[6], 0
            );
            shaderManagerDrawTextureUseCase(shaderManager);
            results.push(attachmentObject);

            textureManagerReleaseTextureObjectUseCase(srcTextureObject);
            textureManagerReleaseTextureObjectUseCase(dstTextureObject);
        }

        $context.bind(mainAttachmentObject);
        for (let idx = 0; idx < results.length; ++idx) {
            $context.setTransform(1, 0, 0, 1, items[idx].x, items[idx].y);
            frameBufferManagerTransferTextureFromRectUseCase(
                results[idx].texture as ITextureObject
            );
            frameBufferManagerReleaseAttachmentObjectUseCase(results[idx]);
        }
    }

    $context.restore();
    if (currentAttachmentObject) {
        $context.bind(currentAttachmentObject);
    }
};
