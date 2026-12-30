import { beforeEach, describe, expect, it, vi } from "vitest";
import { Context } from "./Context";
import { Node, TexturePacker } from "@next2d/texture-packer";
import { $rootNodes, $setActiveAtlasIndex, $getActiveAtlasIndex } from "./AtlasManager";
import { WebGPUUtil } from "./WebGPUUtil";
const makeContext = (): Context => {
    const context = Object.create(Context.prototype) as Context;
    Reflect.set(context, "_nodeRoots", new WeakMap<Node, TexturePacker>());
    return context;
};
beforeEach(() => {
    $rootNodes.length = 0;
    $rootNodes[0] = new TexturePacker(0, 256, 256);
    $rootNodes[1] = new TexturePacker(1, 256, 256);
    $setActiveAtlasIndex(0);
    vi.clearAllMocks();
    WebGPUUtil.setRenderMaxSize(256);
});
describe("cached atlas node reuse", () => {
    it("reuses freed earlier pages over repeated full-page allocations", () => {
        const context = makeContext();
        let first = context.createNode(256, 256);
        $setActiveAtlasIndex(1);
        const second = context.createNode(256, 256);
        for (let i = 0; i < 100; i++) {
            context.removeNode(first);
            $setActiveAtlasIndex(1);
            first = context.createNode(256, 256);
            expect(first.index).toBe(0);
            expect($rootNodes.length).toBe(2);
            expect(second.used).toBe(true);
        }
    });
    it("rejects oversized nodes without allocating endless pages", () => {
        expect(() => makeContext().createNode(257, 256)).toThrow(RangeError);
        expect($rootNodes.length).toBe(2);
    });
    it("allocates zero-sized nodes as 1px instead of throwing", () => {
        const node = makeContext().createNode(0, 0);
        expect(node.w).toBeGreaterThanOrEqual(1);
        expect(node.h).toBeGreaterThanOrEqual(1);
    });
    it("never creates a zero-sized temporary texture for a container layer or atlas node", () => {
        const context = makeContext();
        const createAttachment = vi.fn((..._args: unknown[]) => ({ "width": 1, "height": 1 }));
        Reflect.set(context, "frameBufferManager", { createAttachment, "setCurrentAttachment": vi.fn() });
        Reflect.set(context, "drawArraysInstanced", vi.fn());
        Reflect.set(context, "frameStarted", true);
        Reflect.set(context, "renderPassEncoder", null);
        Reflect.set(context, "$mainAttachmentObject", { "msaa": true });
        Reflect.set(context, "$containerLayerStack", []);
        Reflect.set(context, "containerLayerContentSizes", []);
        Reflect.set(context, "_pendingAtlasNodes", []);
        context.containerBeginLayer(0, 0);
        context.containerBeginAtlasNode(0, 12);
        expect(createAttachment).toHaveBeenNthCalledWith(1, "container_layer_1", 1, 1, true, true);
        expect(createAttachment.mock.calls[1].slice(0, 3)).toEqual(["container_layer_2", 1, 12]);
    });
    it("selects an owned node's page while keeping both allocations", () => {
        const context = makeContext();
        const first = context.createNode(17, 19);
        $setActiveAtlasIndex(1);
        const second = context.createNode(21, 23);
        expect(context.reuseNode(first)).toBe(true);
        expect($getActiveAtlasIndex()).toBe(0);
        expect(first.used).toBe(true);
        expect(second.used).toBe(true);
        expect(context.createNode(17, 19)).not.toBe(first);
        expect(context.reuseNode(second)).toBe(true);
        expect($getActiveAtlasIndex()).toBe(1);
    });
    it("rejects nodes from another Context and from a replaced atlas", () => {
        const context = makeContext(), other = makeContext();
        const node = context.createNode(17, 19);
        expect(other.reuseNode(node)).toBe(false);
        $rootNodes[0] = new TexturePacker(0, 256, 256);
        expect(node.used).toBe(true);
        expect(context.reuseNode(node)).toBe(false);
    });
    it.each(["removeNode", "releaseTextureCache"] as const)("rejects nodes after %s", method => {
        const context = makeContext();
        const node = context.createNode(17, 19);
        context[method](node);
        expect(context.reuseNode(node)).toBe(false);
        const fresh = context.createNode(17, 19);
        expect(context.reuseNode(fresh)).toBe(true);
    });
});
