import type { IAttachmentObject } from "./interface/IAttachmentObject";
import type { TexturePacker } from "@next2d/texture-packer";
import type { ITextureObject } from "./interface/ITextureObject";
import { execute as textureManagerCreateAtlasTextureUseCase } from "./TextureManager/usecase/TextureManagerCreateAtlasTextureUseCase";
import { execute as frameBufferManagerGetAttachmentObjectUseCase } from "./FrameBufferManager/usecase/FrameBufferManagerGetAttachmentObjectUseCase";
import {
    $RENDER_MAX_SIZE,
    $gl,
    $disableScissorTest
} from "./WebGLUtil";
import {
    $readBitmapFramebuffer,
    $atlasFrameBuffer,
    $setFramebufferBound
} from "./FrameBufferManager";

export let $activeAtlasIndex: number = 0;

export const $setActiveAtlasIndex = (index: number): void =>
{
    $activeAtlasIndex = index;
};

/**
 * @description 全ページで共有する、アトラスへの描き込み用の MSAA アタッチメント。
 *              ページごとに持つと、1 ページあたり RENDER_MAX_SIZE 四方の 4x MSAA の色とステンシル
 *              (4096 四方で約 320 MiB) がページの数だけ確保され、ページは減らないので、
 *              メモリの少ない環境では GPU のメモリが尽きる。描き込みは 1 ページずつ行うので、
 *              1 つを使い回し、別のページへ描く前に、それまでの描き込みを配列テクスチャへ転写する。
 *              The MSAA attachment shared by every atlas page for drawing into the atlas.
 *              One per page costs a RENDER_MAX_SIZE square 4x MSAA color and stencil buffer
 *              (about 320 MiB at 4096) for every page, and pages never go away, so hosts with
 *              little memory run out of GPU memory. Pages are drawn one at a time, so a single
 *              attachment is reused; before drawing into another page, what was drawn so far is
 *              transferred to the array texture.
 *
 * @type {IAttachmentObject | null}
 * @private
 */
let $sharedAtlasAttachmentObject: IAttachmentObject | null = null;

/**
 * @description 共有アタッチメントに、まだ転写していない描き込みを持つページ (無ければ -1)
 *              The page whose untransferred drawing the shared attachment holds (-1 for none)
 *
 * @type {number}
 * @private
 */
let $atlasAttachmentOwner: number = -1;

/**
 * @description 共有アタッチメントを別のページへ渡す前に呼ぶ処理 (それまでの描き込みを転写する)。
 *              AtlasManager から転写処理を直接読み込むと循環するので、Context が登録する。
 *              Called before the shared attachment moves to another page (transfers what was drawn).
 *              Registered by Context, since importing the transfer here would be circular.
 *
 * @type {Function | null}
 * @private
 */
let $atlasOwnerChangeHandler: (() => void) | null = null;

/**
 * @param  {Function | null} handler
 * @return {void}
 * @method
 * @protected
 */
export const $setAtlasOwnerChangeHandler = (handler: (() => void) | null): void =>
{
    $atlasOwnerChangeHandler = handler;
};

/**
 * @description 共有アタッチメントに未転写の描き込みを持つページ
 *              The page whose untransferred drawing the shared attachment holds
 *
 * @return {number}
 * @method
 * @protected
 */
export const $getAtlasAttachmentOwner = (): number =>
{
    return $atlasAttachmentOwner;
};

/**
 * @description 共有アタッチメント (まだ作っていなければ null)
 *              The shared attachment (null until it is created)
 *
 * @return {IAttachmentObject | null}
 * @method
 * @protected
 */
export const $getSharedAtlasAttachmentObject = (): IAttachmentObject | null =>
{
    return $sharedAtlasAttachmentObject;
};

/**
 * @description 共有アタッチメントを手放す (アトラスの作り直し用)。返した値は呼び出し側で解放する
 *              Detach the shared attachment (for an atlas reset). The caller releases the returned value
 *
 * @return {IAttachmentObject | null}
 * @method
 * @protected
 */
export const $takeSharedAtlasAttachmentObject = (): IAttachmentObject | null =>
{
    const attachmentObject = $sharedAtlasAttachmentObject;
    $sharedAtlasAttachmentObject = null;
    $atlasAttachmentOwner = -1;
    $atlasPendingRects.length = 0;
    $atlasDirtyPages.length = 0;
    return attachmentObject;
};

/**
 * @description いまのページへ描くための共有アタッチメントを返す。別のページの描き込みが
 *              残っていれば、先に転写する
 *              Return the shared attachment for drawing into the active page. If it still holds
 *              drawing for another page, that is transferred first
 *
 * @return {IAttachmentObject}
 * @method
 * @protected
 */
export const $getAtlasAttachmentObject = (): IAttachmentObject =>
{
    if (!$sharedAtlasAttachmentObject) {
        $sharedAtlasAttachmentObject = frameBufferManagerGetAttachmentObjectUseCase(
            $RENDER_MAX_SIZE, $RENDER_MAX_SIZE, true
        );
    }

    if ($atlasAttachmentOwner !== $activeAtlasIndex) {
        if ($atlasAttachmentOwner > -1
            && $atlasOwnerChangeHandler
            && $isAtlasPageDirty($atlasAttachmentOwner)
        ) {
            $atlasOwnerChangeHandler();
        }
        $atlasAttachmentOwner = $activeAtlasIndex;
    }

    return $sharedAtlasAttachmentObject;
};

/**
 * @description 共有アタッチメントへ描き込んだ、まだ転写していない範囲 (x, y, w, h の並び)。
 *              共有アタッチメントの残りの部分には別のページの内容が残っているので、
 *              囲む矩形ひとつではなく、描いた範囲ごとに転写する
 *              Untransferred areas drawn into the shared attachment (x, y, w, h each).
 *              The rest of the shared attachment still holds another page's content, so each
 *              drawn area is transferred on its own instead of one enclosing rectangle
 *
 * @type {number[]}
 * @private
 */
const $atlasPendingRects: number[] = [];

/**
 * @param  {number} x
 * @param  {number} y
 * @param  {number} w
 * @param  {number} h
 * @return {void}
 * @method
 * @protected
 */
export const $addAtlasPendingRect = (x: number, y: number, w: number, h: number): void =>
{
    $atlasPendingRects.push(x, y, w, h);
};

/**
 * @return {number[]}
 * @method
 * @protected
 */
export const $getAtlasPendingRects = (): number[] =>
{
    return $atlasPendingRects;
};

/**
 * @return {void}
 * @method
 * @protected
 */
export const $clearAtlasPendingRects = (): void =>
{
    $atlasPendingRects.length = 0;
};

export const $rootNodes: TexturePacker[] = [];

export let $atlasTexture: ITextureObject | null = null;

/**
 * @description 現在のアトラス配列テクスチャのレイヤー数
 *              Current number of layers in the atlas array texture
 *
 * @type {number}
 * @private
 */
let $atlasTextureLayers: number = 0;

/**
 * @description ページ毎の「未解決の描き込みがあるか」フラグ
 *              Per-page flag indicating unresolved drawing into the page
 *
 * @type {boolean[]}
 * @private
 */
const $atlasDirtyPages: boolean[] = [];

/**
 * @description 指定ページを未解決(dirty)としてマークする
 *              Mark the given page as dirty (has unresolved drawing)
 *
 * @param  {number} index
 * @return {void}
 * @method
 * @protected
 */
export const $setAtlasPageDirty = (index: number): void =>
{
    $atlasDirtyPages[index] = true;
};

/**
 * @description 指定ページのdirtyフラグを取得
 *              Get the dirty flag of the given page
 *
 * @param  {number} index
 * @return {boolean}
 * @method
 * @protected
 */
export const $isAtlasPageDirty = (index: number): boolean =>
{
    return !!$atlasDirtyPages[index];
};

/**
 * @description 指定ページのdirtyフラグをクリア
 *              Clear the dirty flag of the given page
 *
 * @param  {number} index
 * @return {void}
 * @method
 * @protected
 */
export const $clearAtlasPageDirty = (index: number): void =>
{
    $atlasDirtyPages[index] = false;
};

export const $getAtlasTextureObject = (): ITextureObject =>
{
    if (!$atlasTexture) {
        $atlasTexture = textureManagerCreateAtlasTextureUseCase(1);
        $atlasTextureLayers = 1;
    }
    return $atlasTexture as ITextureObject;
};

/**
 * @description アトラス配列テクスチャのレイヤー数を必要数まで拡張する。
 *              texStorage3D は immutable のため、拡張時は作り直し、これまでのレイヤーの内容を
 *              GPU 上で新しいテクスチャへ写す (ページごとの MSAA バッファは持たないので、
 *              そこから描き直すことはできない)。
 *              Grow the atlas array texture to the required layer count.
 *              texStorage3D is immutable, so the texture is recreated and the existing layers
 *              are copied into it on the GPU (there is no per-page MSAA buffer to redraw from).
 *
 * @param  {number} layers
 * @return {void}
 * @method
 * @protected
 */
export const $ensureAtlasTextureLayers = (layers: number): void =>
{
    if (!$atlasTexture) {
        $atlasTextureLayers = Math.max(1, layers);
        $atlasTexture = textureManagerCreateAtlasTextureUseCase($atlasTextureLayers);
        return ;
    }

    if (layers <= $atlasTextureLayers) {
        return ;
    }

    const previous = $atlasTexture;
    const previousLayers = $atlasTextureLayers;
    $atlasTexture = textureManagerCreateAtlasTextureUseCase(layers);
    $atlasTextureLayers = layers;

    // 範囲の指定はコピーにも効くので外す。フレームバッファの付け替えは、次の bind で戻される
    $disableScissorTest();
    $gl.bindFramebuffer($gl.READ_FRAMEBUFFER, $readBitmapFramebuffer);
    $gl.bindFramebuffer($gl.DRAW_FRAMEBUFFER, $atlasFrameBuffer);
    $setFramebufferBound(false);
    for (let idx = 0; idx < previousLayers; ++idx) {
        $gl.framebufferTextureLayer(
            $gl.READ_FRAMEBUFFER, $gl.COLOR_ATTACHMENT0,
            previous.resource, 0, idx
        );
        $gl.framebufferTextureLayer(
            $gl.DRAW_FRAMEBUFFER, $gl.COLOR_ATTACHMENT0,
            $atlasTexture.resource, 0, idx
        );
        $gl.blitFramebuffer(
            0, 0, $RENDER_MAX_SIZE, $RENDER_MAX_SIZE,
            0, 0, $RENDER_MAX_SIZE, $RENDER_MAX_SIZE,
            $gl.COLOR_BUFFER_BIT,
            $gl.NEAREST
        );
    }
    $gl.framebufferTextureLayer(
        $gl.READ_FRAMEBUFFER, $gl.COLOR_ATTACHMENT0,
        null, 0, 0
    );

    $gl.deleteTexture(previous.resource);
};

/**
 * @description 以前はフレームの始めに転写範囲を消していたが、共有アタッチメントでは、
 *              まだ転写していない範囲を消すと描き込みが失われるので、転写するまで残す。
 *              呼び出し側との互換のために残している
 *              Transfer areas used to be reset at the start of each frame. With the shared
 *              attachment, dropping an untransferred area loses the drawing, so areas are kept
 *              until they are transferred. Kept for compatibility with callers.
 *
 * @return {void}
 * @method
 * @protected
 */
export const $clearTransferBounds = (): void =>
{
    // 何もしない (転写した時点で消す)
};

export let $currentAtlasIndex: number = 0;

export const $setCurrentAtlasIndex = (index: number): void =>
{
    $currentAtlasIndex = index;
};
