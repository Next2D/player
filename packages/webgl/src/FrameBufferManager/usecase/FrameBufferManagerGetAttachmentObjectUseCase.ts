
import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import {
    $objectPool,
    $currentAttachment,
    $setCurrentAttachment,
    $physicalAttachment,
    $setPhysicalAttachment
} from "../../FrameBufferManager";
import { execute as frameBufferManagerCreateAttachmentObjectService } from "../service/FrameBufferManagerCreateAttachmentObjectService";
import { execute as colorBufferObjectGetColorBufferObjectUseCase } from "../../ColorBufferObject/usecase/ColorBufferObjectGetColorBufferObjectUseCase";
import { execute as stencilBufferObjectGetStencilBufferObjectUseCase } from "../../StencilBufferObject/usecase/StencilBufferObjectGetStencilBufferObjectUseCase";
import { execute as textureManagerGetTextureUseCase } from "../../TextureManager/usecase/TextureManagerGetTextureUseCase";

/**
 * @description FrameBufferManagerのアタッチメントオブジェクトを取得
 *              Get the attachment object of FrameBufferManager
 *
 * @param  {number} width
 * @param  {number} height
 * @param  {boolean} [multisample=false]
 * @param  {boolean} [use_stencil=false] マスクを使う描画先 (レイヤー) だけ true にする。付けると、切り替えのたびに余分な読み書きが起きる
 * @return {IAttachmentObject}
 * @method
 * @protected
 */
export const execute = (
    width: number,
    height: number,
    multisample: boolean = false,
    use_stencil: boolean = false
): IAttachmentObject => {

    // キャッシュがあれば再利用する（pop()はO(1)、shift()はO(n)）
    const attachmentObject = $objectPool.length
        ? $objectPool.pop() as IAttachmentObject
        : frameBufferManagerCreateAttachmentObjectService();

    // 解放した直後は、まだ描画先として付いたままのことがある。中のテクスチャも大きさも入れ替わるので、
    // 「もう付いている」と判断されて切り替えが省かれないように、付いていないことにする
    // A released object may still be the bound target. Its texture and size are replaced here,
    // so forget it, or the next bind would be skipped as if it were already bound
    if ($currentAttachment === attachmentObject) {
        $setCurrentAttachment(null);
    }
    if ($physicalAttachment === attachmentObject) {
        $setPhysicalAttachment(null);
    }

    // テクスチャを取得
    attachmentObject.width  = width;
    attachmentObject.height = height;

    if (multisample) {
        attachmentObject.msaa    = true;
        attachmentObject.texture = null;
        attachmentObject.color   = colorBufferObjectGetColorBufferObjectUseCase(width, height);
        attachmentObject.stencil = attachmentObject.color.stencil;
    } else {
        attachmentObject.msaa    = false;
        attachmentObject.texture = textureManagerGetTextureUseCase(width, height);
        attachmentObject.color   = null;
        attachmentObject.stencil = use_stencil
            ? stencilBufferObjectGetStencilBufferObjectUseCase(width, height)
            : null;
    }

    // reset
    attachmentObject.mask      = false;
    attachmentObject.clipLevel = 0;

    return attachmentObject;
};