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
import { execute as blendClipComplexItemService } from "../service/BlendClipComplexItemService";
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
 * @param  {IComplexBlendItem} area - 描く範囲。描画先より大きいときは切り詰めてある / Area to draw, clipped when larger than the destination
 * @return {ITextureObject}
 * @method
 * @private
 */
const $createSource = (item: IComplexBlendItem, area: IComplexBlendItem): ITextureObject =>
{
    const { node, matrix } = item;

    const textureObject = frameBufferManagerGetTextureFromNodeUseCase(node);
    const isIdentity = matrix[0] === 1 && matrix[1] === 0 && matrix[3] === 0 && matrix[4] === 1;
    if (isIdentity && item === area) {
        return textureObject;
    }

    // 伸縮や回転があるときは、範囲の中央に合わせて描く
    // With scaling or rotation, the content is centered in the area
    const offsetX = isIdentity ? 0 : item.width  / 2 - (matrix[0] * node.w + matrix[3] * node.h) / 2;
    const offsetY = isIdentity ? 0 : item.height / 2 - (matrix[1] * node.w + matrix[4] * node.h) / 2;

    const attachmentObject = frameBufferManagerGetAttachmentObjectUseCase(area.width, area.height, false);
    $context.bind(attachmentObject);
    $context.setTransform(
        matrix[0], matrix[1], matrix[3], matrix[4],
        offsetX + item.x - area.x,
        offsetY + item.y - area.y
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

        const results: { "attachment": IAttachmentObject; "x": number; "y": number }[] = [];
        for (let idx = 0; idx < items.length; ++idx) {

            const item = items[idx];
            const area = blendClipComplexItemService(
                item, mainAttachmentObject.width, mainAttachmentObject.height
            );
            const { x, y, width, height } = area;
            if (!width || !height) {
                continue;
            }

            const { color } = item;
            const srcTextureObject = $createSource(item, area);
            const dstTextureObject = frameBufferManagerCopyTextureRegionUseCase(
                mainTextureObject, x, y, width, height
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
            results.push({ "attachment": attachmentObject, x, y });

            textureManagerReleaseTextureObjectUseCase(srcTextureObject);
            textureManagerReleaseTextureObjectUseCase(dstTextureObject);
        }

        $context.bind(mainAttachmentObject);
        for (let idx = 0; idx < results.length; ++idx) {
            const { attachment, x, y } = results[idx];
            $context.setTransform(1, 0, 0, 1, x, y);
            frameBufferManagerTransferTextureFromRectUseCase(
                attachment.texture as ITextureObject
            );
            frameBufferManagerReleaseAttachmentObjectUseCase(attachment);
        }
    }

    $context.restore();
    if (currentAttachmentObject) {
        $context.bind(currentAttachmentObject);
    }
};
