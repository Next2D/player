import {
    $rootNodes,
    $getAtlasAttachmentOwner,
    $getSharedAtlasAttachmentObject,
    $getAtlasPendingRects,
    $clearAtlasPendingRects,
    $getAtlasTextureObject,
    $ensureAtlasTextureLayers,
    $isAtlasPageDirty,
    $clearAtlasPageDirty
} from "../../AtlasManager";
import {
    $gl,
    $context,
    $disableScissorTest
} from "../../WebGLUtil";
import {
    $atlasFrameBuffer,
    $readFrameBuffer,
    $isFramebufferBound,
    $setFramebufferBound
} from "../../FrameBufferManager";

/**
 * @description 共有の MSAA アタッチメントへ描き込んだ範囲を、描き込み先のページ
 *              (配列テクスチャのレイヤー) へ解決します。共有アタッチメントの残りの部分には
 *              別のページの内容が残っているので、描いた範囲ごとに転写します。
 *              Resolve the areas drawn into the shared MSAA attachment into the layer of the
 *              page they belong to. The rest of the shared attachment still holds another
 *              page's content, so each drawn area is transferred on its own.
 *
 * @return {void}
 * @method
 * @protected
 */
export const execute = (): void =>
{
    if (!$context.newDrawState) {
        return ;
    }

    const owner = $getAtlasAttachmentOwner();
    const attachmentObject = $getSharedAtlasAttachmentObject();
    const rects = $getAtlasPendingRects();
    if (owner < 0 || !attachmentObject || !$isAtlasPageDirty(owner) || !rects.length) {
        if (owner > -1) {
            $clearAtlasPageDirty(owner);
        }
        $clearAtlasPendingRects();
        $context.newDrawState = false;
        return ;
    }

    const currentAttachmentObject = $context.currentAttachmentObject;

    // ページ数に合わせて配列テクスチャのレイヤーを確保 (拡張時はこれまでのレイヤーを写す)
    $ensureAtlasTextureLayers(Math.max($rootNodes.length, owner + 1));

    const atlasTextureObject = $getAtlasTextureObject();

    // 共有アタッチメントを READ に、描き込み先のレイヤーを DRAW に付ける
    $context.bind(attachmentObject);
    $gl.bindFramebuffer($gl.DRAW_FRAMEBUFFER, $atlasFrameBuffer);
    $gl.framebufferTextureLayer(
        $gl.DRAW_FRAMEBUFFER, $gl.COLOR_ATTACHMENT0,
        atlasTextureObject.resource, 0, owner
    );
    $setFramebufferBound(false);

    // 範囲は blit の座標で指定するので、scissor は使わない
    $disableScissorTest();
    const width  = attachmentObject.width;
    const height = attachmentObject.height;
    for (let idx = 0; idx < rects.length; idx += 4) {
        const x0 = Math.max(0, rects[idx]);
        const y0 = Math.max(0, rects[idx + 1]);
        const x1 = Math.min(width,  rects[idx]     + rects[idx + 2]);
        const y1 = Math.min(height, rects[idx + 1] + rects[idx + 3]);
        if (x1 <= x0 || y1 <= y0) {
            continue;
        }
        $gl.blitFramebuffer(
            x0, y0, x1, y1,
            x0, y0, x1, y1,
            $gl.COLOR_BUFFER_BIT,
            $gl.NEAREST
        );
    }

    $clearAtlasPendingRects();
    $clearAtlasPageDirty(owner);

    if (currentAttachmentObject) {
        $context.bind(currentAttachmentObject);
        if (!$isFramebufferBound) {
            // 元の描画先が共有アタッチメントだと bind は何もしないので、DRAW に付けた
            // レイヤーを外して、描画先のフレームバッファへ戻す
            $gl.bindFramebuffer($gl.FRAMEBUFFER, $readFrameBuffer);
            $setFramebufferBound(true);
        }
    }

    $context.newDrawState = false;
};
