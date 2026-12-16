import { beforeEach, describe, expect, it, vi } from "vitest";

const { state } = vi.hoisted(() => {
    let id = 0;
    const state = {
        created: [] as { id: number }[],
        textures: [] as { resource: { layers: number } }[],
        gl: {
            READ_FRAMEBUFFER: 36008, DRAW_FRAMEBUFFER: 36009, COLOR_ATTACHMENT0: 36064,
            COLOR_BUFFER_BIT: 16384, NEAREST: 9728,
            bindFramebuffer: vi.fn(), framebufferTextureLayer: vi.fn(),
            blitFramebuffer: vi.fn(), deleteTexture: vi.fn()
        },
        disable: vi.fn(),
        setBound: vi.fn(),
        readBitmap: {}, atlas: {},
        nextId: () => ++id
    };
    return { state };
});
vi.mock("./WebGLUtil", () => ({
    $RENDER_MAX_SIZE: 64, $gl: state.gl, $disableScissorTest: state.disable
}));
vi.mock("./FrameBufferManager", () => ({
    $readBitmapFramebuffer: state.readBitmap,
    $atlasFrameBuffer: state.atlas,
    $setFramebufferBound: state.setBound
}));
vi.mock("./FrameBufferManager/usecase/FrameBufferManagerGetAttachmentObjectUseCase", () => ({
    execute: () => {
        const attachment = { id: state.nextId() };
        state.created.push(attachment);
        return attachment;
    }
}));
vi.mock("./TextureManager/usecase/TextureManagerCreateAtlasTextureUseCase", () => ({
    execute: (layers: number) => {
        const texture = { resource: { layers } };
        state.textures.push(texture);
        return texture;
    }
}));

import {
    $getAtlasAttachmentObject,
    $getAtlasAttachmentOwner,
    $setActiveAtlasIndex,
    $setAtlasOwnerChangeHandler,
    $setAtlasPageDirty,
    $clearAtlasPageDirty,
    $takeSharedAtlasAttachmentObject,
    $ensureAtlasTextureLayers,
    $getAtlasTextureObject,
    $addAtlasPendingRect,
    $getAtlasPendingRects,
    $clearTransferBounds
} from "./AtlasManager";

describe("AtlasManager shared MSAA attachment", () =>
{
    const handler = vi.fn();

    beforeEach(() =>
    {
        vi.clearAllMocks();
        $takeSharedAtlasAttachmentObject();
        state.created.length = 0;
        $setActiveAtlasIndex(0);
        $setAtlasOwnerChangeHandler(handler);
    });

    it("uses one attachment for every page", () =>
    {
        const first = $getAtlasAttachmentObject();
        $setActiveAtlasIndex(3);
        const second = $getAtlasAttachmentObject();

        expect(second).toBe(first);
        expect(state.created.length).toBe(1);
        expect($getAtlasAttachmentOwner()).toBe(3);
    });

    it("transfers the previous page's drawing before moving to another page", () =>
    {
        $getAtlasAttachmentObject();
        $setAtlasPageDirty(0);

        $setActiveAtlasIndex(1);
        $getAtlasAttachmentObject();
        expect(handler).toHaveBeenCalledOnce();
        expect($getAtlasAttachmentOwner()).toBe(1);

        // 同じページへ描き続けるだけなら転写しない
        $setAtlasPageDirty(1);
        $getAtlasAttachmentObject();
        expect(handler).toHaveBeenCalledOnce();

        // 転写済み (dirty でない) なら、ページを移っても転写しない
        $clearAtlasPageDirty(1);
        $setActiveAtlasIndex(2);
        $getAtlasAttachmentObject();
        expect(handler).toHaveBeenCalledOnce();
    });

    it("keeps untransferred areas across frames and drops them on reset", () =>
    {
        $addAtlasPendingRect(1, 2, 3, 4);
        $clearTransferBounds();
        expect($getAtlasPendingRects()).toEqual([1, 2, 3, 4]);

        const attachment = $getAtlasAttachmentObject();
        expect($takeSharedAtlasAttachmentObject()).toBe(attachment);
        expect($getAtlasPendingRects()).toEqual([]);
        expect($getAtlasAttachmentOwner()).toBe(-1);
    });

    it("copies the existing layers into the grown array texture", () =>
    {
        const before = $getAtlasTextureObject();
        $ensureAtlasTextureLayers(1);
        expect(state.gl.blitFramebuffer).not.toHaveBeenCalled();

        const layers = before.resource as unknown as { layers: number };
        $ensureAtlasTextureLayers(layers.layers + 2);
        const after = $getAtlasTextureObject();

        expect(after).not.toBe(before);
        expect(state.gl.blitFramebuffer).toHaveBeenCalledTimes(layers.layers);
        expect(state.gl.blitFramebuffer).toHaveBeenCalledWith(0, 0, 64, 64, 0, 0, 64, 64, 16384, 9728);

        // 古いレイヤー idx を、新しいテクスチャの同じレイヤーへ
        const attach = state.gl.framebufferTextureLayer.mock.calls;
        expect(attach[0]).toEqual([36008, 36064, before.resource, 0, 0]);
        expect(attach[1]).toEqual([36009, 36064, after.resource, 0, 0]);
        expect(state.disable).toHaveBeenCalled();
        expect(state.setBound).toHaveBeenCalledWith(false);
        expect(state.gl.deleteTexture).toHaveBeenCalledWith(before.resource);
    });
});
