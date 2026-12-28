import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IAttachmentObject } from "./interface/IAttachmentObject";
import { Context } from "./Context";
import { FrameBufferManager } from "./FrameBufferManager";
import { execute as frameBufferManagerResolveAttachmentService } from "./FrameBufferManager/service/FrameBufferManagerResolveAttachmentService";
import { $resetMaskState } from "./Mask";

/**
 * 開いたパスを記録する。記述子は使い回されるので、その時点の値を写しておく
 */
interface IPass {
    view: unknown;
    loadOp: string;
    color: number[];
    resolveTarget: unknown;
    stencil: string | null;
}
const passes: IPass[] = [];
const encoder = {
    "beginRenderPass": vi.fn((descriptor: GPURenderPassDescriptor) =>
    {
        const color = (descriptor.colorAttachments as GPURenderPassColorAttachment[])[0];
        const clear = color.clearValue as GPUColorDict;
        passes.push({
            "view": color.view,
            "loadOp": color.loadOp,
            "color": [clear.r, clear.g, clear.b, clear.a],
            "resolveTarget": color.resolveTarget,
            "stencil": descriptor.depthStencilAttachment?.stencilLoadOp ?? null
        });
        return { "end": vi.fn(), "setPipeline": vi.fn(), "setBindGroup": vi.fn(), "draw": vi.fn() };
    }),
    "finish": vi.fn(() => ({}))
};

const view = (name: string): GPUTextureView => ({ "label": name }) as unknown as GPUTextureView;

vi.stubGlobal("GPUBufferUsage", { "VERTEX": 32, "INDEX": 16, "UNIFORM": 64, "STORAGE": 128, "COPY_DST": 8, "COPY_SRC": 4 });
vi.stubGlobal("GPUTextureUsage", { "RENDER_ATTACHMENT": 16, "TEXTURE_BINDING": 4, "COPY_SRC": 1, "COPY_DST": 2, "STORAGE_BINDING": 8 });
vi.stubGlobal("GPUShaderStage", { "VERTEX": 1, "FRAGMENT": 2, "COMPUTE": 4 });
vi.stubGlobal("GPUColorWrite", { "RED": 1, "GREEN": 2, "BLUE": 4, "ALPHA": 8, "ALL": 15 });

const commandEncoder = encoder as unknown as GPUCommandEncoder;

describe("FrameBufferManager deferred clear test", () =>
{
    let manager: FrameBufferManager;

    beforeEach(() =>
    {
        passes.length = 0;
        manager = new FrameBufferManager({} as GPUDevice, "bgra8unorm");
    });

    it("test case - the first pass into the view performs the clear, the next one loads", () =>
    {
        const color = view("color");
        manager.deferColorClear(color, 0.1, 0.2, 0.3, 1);

        // ほかのビューのパスには影響しない
        encoder.beginRenderPass(manager.createRenderPassDescriptor(view("other"), 0, 0, 0, 0, "load"));
        encoder.beginRenderPass(manager.createRenderPassDescriptor(color, 0, 0, 0, 0, "load"));
        encoder.beginRenderPass(manager.createRenderPassDescriptor(color, 0, 0, 0, 0, "load"));

        expect(passes.map((pass) => pass.loadOp)).toEqual(["load", "clear", "load"]);
        expect(passes[1].color).toEqual([0.1, 0.2, 0.3, 1]);
    });

    it("test case - color and stencil are cleared by the first pass that has each of them", () =>
    {
        const color = view("color");
        const stencil = view("stencil");
        manager.deferColorClear(color, 0.5, 0.5, 0.5, 0.5);
        manager.deferStencilClear(stencil);

        encoder.beginRenderPass(manager.createRenderPassDescriptor(color, 0, 0, 0, 0, "load"));
        encoder.beginRenderPass(manager.createStencilRenderPassDescriptor(color, stencil, "load", "load"));
        encoder.beginRenderPass(manager.createStencilRenderPassDescriptor(color, stencil, "load", "load"));

        expect(passes.map((pass) => [pass.loadOp, pass.stencil])).toEqual([
            ["clear", null], ["load", "clear"], ["load", "load"]
        ]);
    });

    it("test case - a pass that clears by itself keeps its own color and drops the deferred one", () =>
    {
        const color = view("color");
        const stencil = view("stencil");
        manager.deferColorClear(color, 1, 1, 1, 1);
        encoder.beginRenderPass(manager.createRenderPassDescriptor(color, 0, 0, 0, 0, "clear"));
        encoder.beginRenderPass(manager.createRenderPassDescriptor(color, 0, 0, 0, 0, "load"));
        expect(passes.map((pass) => pass.loadOp)).toEqual(["clear", "load"]);
        expect(passes[0].color).toEqual([0, 0, 0, 0]);

        // 遅らせたクリアの色は、次のステンシル付きのパスに残らない
        manager.deferColorClear(color, 1, 1, 1, 1);
        manager.createStencilRenderPassDescriptor(color, stencil, "load", "load");
        encoder.beginRenderPass(manager.createStencilRenderPassDescriptor(color, stencil, "clear", "load"));
        expect(passes[2].color).toEqual([0, 0, 0, 0]);
    });

    it("test case - flush opens a clear-only pass only while the clear is deferred", () =>
    {
        const color = view("color");
        manager.flushDeferredColorClear(commandEncoder, color);
        expect(passes.length).toBe(0);

        manager.deferColorClear(color, 0, 0, 1, 1);
        manager.flushDeferredColorClear(commandEncoder, view("other"));
        expect(passes.length).toBe(0);
        manager.flushDeferredColorClear(commandEncoder, color);
        manager.flushDeferredColorClear(commandEncoder, color);
        expect(passes.length).toBe(1);
        expect(passes[0].loadOp).toBe("clear");
        expect(passes[0].color).toEqual([0, 0, 1, 1]);
    });
});

describe("Context frame passes test", () =>
{
    let context: Context;
    let main: IAttachmentObject;
    const canvasTexture = { "width": 100, "height": 80, "createView": () => view("canvas") };

    const createMain = (msaa: boolean): IAttachmentObject => ({
        "width": 100, "height": 80, "clipLevel": 0, "mask": false, msaa,
        "texture": { "view": view("main"), "resource": {} },
        "stencil": { "view": view("stencil") },
        "msaaTexture": msaa
            ? { "view": view("msaa"), "resource": { "sampleCount": 4, "format": "bgra8unorm" } } : null,
        "msaaStencil": msaa ? { "view": view("msaaStencil") } : null
    }) as unknown as IAttachmentObject;

    beforeEach(() =>
    {
        $resetMaskState();
        const device = {
            "createTexture": () => ({ "createView": () => view("texture"), "destroy": vi.fn() }),
            "createBuffer": () => ({ "destroy": vi.fn() }),
            "createCommandEncoder": () => encoder,
            "createRenderPipeline": () => ({}),
            "createBindGroup": () => ({}),
            "createBindGroupLayout": () => ({}),
            "createPipelineLayout": () => ({}),
            "createSampler": () => ({}),
            "createShaderModule": () => ({}),
            "createComputePipeline": () => ({}),
            "queue": { "submit": vi.fn(), "writeBuffer": vi.fn(), "writeTexture": vi.fn() },
            "features": new Set(),
            "limits": { "maxTextureDimension2D": 8192 }
        };
        context = new Context(
            device as unknown as GPUDevice,
            {
                "configure": vi.fn(),
                "getCurrentTexture": () => canvasTexture,
                "canvas": { "width": 100, "height": 80 }
            } as unknown as GPUCanvasContext,
            "bgra8unorm"
        );
        main = createMain(true);
        context["$mainAttachmentObject"] = main;
        canvasTexture.width = 100;
        passes.length = 0;
        context.updateBackgroundColor(0.25, 0.5, 0.75, 1);
    });

    it("test case - a frame without drawing clears and shows the background in one pass", () =>
    {
        context.fillBackgroundColor();
        expect(passes.length).toBe(0);
        context.transferMainCanvas();

        expect(passes.length).toBe(1);
        expect(passes[0].view).toBe(main.msaaTexture!.view);
        expect(passes[0].loadOp).toBe("clear");
        expect(passes[0].color).toEqual([0.25, 0.5, 0.75, 1]);
        expect((passes[0].resolveTarget as { label: string }).label).toBe("canvas");
    });

    it("test case - showing keeps the attachment readable afterwards", () =>
    {
        context.fillBackgroundColor();
        context.transferMainCanvas();

        // 中間のテクスチャは更新していないので、後から読むときにリゾルブが必要
        expect(main.msaaDirty).toBe(true);
        frameBufferManagerResolveAttachmentService(commandEncoder, context["frameBufferManager"], main);
        expect(passes.length).toBe(2);
        expect(passes[1].loadOp).toBe("load");
        expect(passes[1].resolveTarget).toBe(main.texture!.view);
        expect(main.msaaDirty).toBe(false);
    });

    it("test case - an attachment already resolved is copied to the canvas", () =>
    {
        context.fillBackgroundColor();
        frameBufferManagerResolveAttachmentService(commandEncoder, context["frameBufferManager"], main);
        context.transferMainCanvas();

        expect(passes.length).toBe(2);
        expect(passes[0].loadOp).toBe("clear");
        expect(passes[1].resolveTarget).toBeUndefined();
    });

    it("test case - a canvas of another size is not a resolve target", () =>
    {
        canvasTexture.width = 101;
        context.fillBackgroundColor();
        context.transferMainCanvas();

        expect(passes.length).toBe(2);
        expect(passes[0].resolveTarget).toBe(main.texture!.view);
        expect((passes[1].view as { label: string }).label).toBe("canvas");
    });

    it("test case - without MSAA the background is cleared at once", () =>
    {
        main = createMain(false);
        context["$mainAttachmentObject"] = main;
        context.fillBackgroundColor();

        expect(passes.length).toBe(1);
        expect(passes[0].view).toBe(main.texture!.view);
        expect(passes[0].loadOp).toBe("clear");
        expect(passes[0].color).toEqual([0.25, 0.5, 0.75, 1]);

        context.transferMainCanvas();
        expect(passes.length).toBe(2);
    });

    it("test case - leaving the last mask leaves the stencil clear to the next pass", () =>
    {
        const manager = context["frameBufferManager"];
        manager.setCurrentAttachment(main);
        context.fillBackgroundColor();
        manager.createStencilRenderPassDescriptor(main.msaaTexture!.view, main.msaaStencil!.view, "load", "load");

        main.mask = true;
        main.clipLevel = 1;
        context.leaveMask();
        expect(main.clipLevel).toBe(0);
        expect(passes.length).toBe(0);

        encoder.beginRenderPass(manager.createStencilRenderPassDescriptor(
            main.msaaTexture!.view, main.msaaStencil!.view, "load", "load"
        ));
        expect(passes[0].stencil).toBe("clear");
    });
});
