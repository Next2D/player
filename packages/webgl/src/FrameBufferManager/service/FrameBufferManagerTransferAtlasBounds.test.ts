import { beforeEach, expect, it, vi } from "vitest";
import { execute } from "./FrameBufferManagerTransferAtlasTextureService";

const { state } = vi.hoisted(() => {
    const previous = { id: 1, width: 320, height: 240 };
    const shared = { id: 2, width: 128, height: 128 };
    const state = {
        previous, shared,
        owner: 2,
        rootNodes: [{}, {}, {}],
        rects: [] as number[],
        dirty: new Set<number>(),
        framebufferBound: true,
        context: {
            newDrawState: true,
            currentAttachmentObject: previous as unknown,
            bind: vi.fn()
        },
        gl: { FRAMEBUFFER: 36160, DRAW_FRAMEBUFFER: 36009, COLOR_ATTACHMENT0: 36064,
            COLOR_BUFFER_BIT: 16384, NEAREST: 9728,
            bindFramebuffer: vi.fn(), framebufferTextureLayer: vi.fn(), blitFramebuffer: vi.fn() },
        texture: {}, framebuffer: {}, readFramebuffer: {},
        disable: vi.fn(), ensure: vi.fn(),
        setBound: vi.fn((value: boolean) => { state.framebufferBound = value; })
    };
    return { state };
});
vi.mock("../../AtlasManager", () => ({
    get $rootNodes () { return state.rootNodes; },
    $getAtlasAttachmentOwner: () => state.owner,
    $getSharedAtlasAttachmentObject: () => state.shared,
    $getAtlasPendingRects: () => state.rects,
    $clearAtlasPendingRects: () => { state.rects.length = 0; },
    $ensureAtlasTextureLayers: state.ensure,
    $getAtlasTextureObject: () => ({ resource: state.texture }),
    $isAtlasPageDirty: (index: number) => state.dirty.has(index),
    $clearAtlasPageDirty: (index: number) => state.dirty.delete(index)
}));
vi.mock("../../WebGLUtil", () => ({
    $gl: state.gl, $context: state.context, $disableScissorTest: state.disable
}));
vi.mock("../../FrameBufferManager", () => ({
    $atlasFrameBuffer: state.framebuffer,
    get $readFrameBuffer () { return state.readFramebuffer; },
    get $isFramebufferBound () { return state.framebufferBound; },
    $setFramebufferBound: state.setBound
}));

beforeEach(() => {
    vi.clearAllMocks();
    state.context.newDrawState = true;
    state.context.currentAttachmentObject = state.previous;
    state.context.bind.mockImplementation(() => { state.framebufferBound = true; });
    state.owner = 2;
    state.rects.length = 0;
    state.dirty.clear();
    state.framebufferBound = true;
});

it("resolves each drawn area into the owner page's layer, without merging them", () => {
    state.dirty.add(2);
    state.rects.push(7, 9, 14, 14, 100, 120, 40, 20, -2, 0, 4, 4);

    execute();

    // 共有アタッチメントから、持ち主のページのレイヤーへ
    expect(state.context.bind.mock.calls.map(args => args[0])).toEqual([state.shared, state.previous]);
    expect(state.gl.framebufferTextureLayer).toHaveBeenCalledWith(36009, 36064, state.texture, 0, 2);
    expect(state.ensure).toHaveBeenCalledWith(3);

    // 範囲ごとに同じ座標で写す (アタッチメントの外は切り詰める)
    expect(state.gl.blitFramebuffer.mock.calls).toEqual([
        [7, 9, 21, 23, 7, 9, 21, 23, 16384, 9728],
        [100, 120, 128, 128, 100, 120, 128, 128, 16384, 9728],
        [0, 0, 2, 4, 0, 0, 2, 4, 16384, 9728]
    ]);
    expect(state.disable).toHaveBeenCalledOnce();
    expect(state.rects).toEqual([]);
    expect(state.dirty.size).toBe(0);
    expect(state.context.newDrawState).toBe(false);
});

it("grows the array texture to cover the owner page even before its packer exists", () => {
    state.owner = 5;
    state.dirty.add(5);
    state.rects.push(0, 0, 8, 8);

    execute();

    expect(state.ensure).toHaveBeenCalledWith(6);
});

it("returns to the drawing framebuffer when the previous target was the shared attachment", () => {
    state.context.currentAttachmentObject = state.shared;
    // 同じ描画先への bind は何もしない (GL の DRAW にはレイヤーが付いたまま)
    state.context.bind.mockImplementation(() => {});
    state.dirty.add(2);
    state.rects.push(0, 0, 8, 8);

    execute();

    expect(state.gl.bindFramebuffer).toHaveBeenLastCalledWith(36160, state.readFramebuffer);
    expect(state.framebufferBound).toBe(true);
});

it("skips the transfer when nothing new was drawn or the owner page is clean", () => {
    state.context.newDrawState = false;
    state.rects.push(0, 0, 8, 8);
    execute();
    expect(state.gl.blitFramebuffer).not.toHaveBeenCalled();
    expect(state.rects.length).toBe(4);

    state.context.newDrawState = true;
    execute();
    expect(state.gl.blitFramebuffer).not.toHaveBeenCalled();
    expect(state.context.bind).not.toHaveBeenCalled();
    expect(state.rects).toEqual([]);
    expect(state.context.newDrawState).toBe(false);
});
