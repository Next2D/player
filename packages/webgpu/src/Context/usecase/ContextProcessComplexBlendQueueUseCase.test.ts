import { describe, it, expect, vi, beforeEach } from "vitest";
import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { BufferManager } from "../../BufferManager";
import type { FrameBufferManager } from "../../FrameBufferManager";
import type { TextureManager } from "../../TextureManager";
import type { PipelineManager } from "../../Shader/PipelineManager";
import { execute } from "./ContextProcessComplexBlendQueueUseCase";
import { execute as blendGetComplexRectService } from "../../Blend/service/BlendGetComplexRectService";

// Mock GPUBufferUsage
const GPUBufferUsage = {
    UNIFORM: 0x40,
    COPY_DST: 0x08
};
(globalThis as any).GPUBufferUsage = GPUBufferUsage;
vi.stubGlobal("GPUTextureUsage", { "TEXTURE_BINDING": 4 });

// Mock BlendInstancedManager
const mockQueue: any[] = [];
const mockGetComplexBlendQueue = vi.fn(() => mockQueue);
const mockClearComplexBlendQueue = vi.fn();

vi.mock("../../Blend/BlendInstancedManager", () => ({
    "getComplexBlendQueue": () => mockGetComplexBlendQueue(),
    "clearComplexBlendQueue": () => mockClearComplexBlendQueue()
}));

// Mock BlendApplyComplexBlendUseCase
const mockBlendApplyComplexBlendUseCase = vi.fn();
vi.mock("../../Blend/usecase/BlendApplyComplexBlendUseCase", () => ({
    "execute": (...args: any[]) => mockBlendApplyComplexBlendUseCase(...args)
}));

vi.mock("../../AtlasManager", () => ({
    "$getAtlasAttachmentObject": vi.fn(() => null),
    "$getAtlasAttachmentObjectByIndex": vi.fn(() => null)
}));

/** 実際のキューと同じように、読み書きする範囲を付けて積む */
const pushItem = (item: any): void =>
{
    const rect = new Float32Array(4);
    blendGetComplexRectService(item.node, item.matrix, rect);
    mockQueue.push({ ...item, rect });
};

describe("ContextProcessComplexBlendQueueUseCase", () =>
{
    const createMockDevice = () =>
    {
        return {
            "createBuffer": vi.fn(() => ({ "label": "mockBuffer" })),
            "queue": {
                "writeBuffer": vi.fn()
            },
            "createBindGroup": vi.fn(() => ({ "label": "mockBindGroup" }))
        } as unknown as GPUDevice;
    };

    const createMockCommandEncoder = () =>
    {
        const mockPassEncoder = {
            "setPipeline": vi.fn(),
            "setBindGroup": vi.fn(),
            "draw": vi.fn(),
            "end": vi.fn()
        };
        return {
            "beginRenderPass": vi.fn(() => mockPassEncoder),
            "copyTextureToTexture": vi.fn(),
            "_mockPassEncoder": mockPassEncoder
        } as unknown as GPUCommandEncoder & { _mockPassEncoder: any };
    };

    const createMockAttachment = (id: number = 1, hasTexture: boolean = true): IAttachmentObject =>
    {
        const mockTexture = hasTexture ? {
            "resource": { "label": "mockTexture" } as unknown as GPUTexture,
            "view": { "label": "mockTextureView" } as unknown as GPUTextureView
        } : null;

        return {
            "id": id,
            "width": 800,
            "height": 600,
            "clipLevel": 0,
            "texture": mockTexture
        } as IAttachmentObject;
    };

    const createMockFrameBufferManager = () =>
    {
        const tempAttachments: IAttachmentObject[] = [];
        return {
            "getAttachment": vi.fn((name: string) => {
                if (name === "atlas") {
                    return createMockAttachment(999);
                }
                return null;
            }),
            "createTemporaryAttachment": vi.fn((w: number, h: number) => {
                const att = createMockAttachment(tempAttachments.length + 100);
                att.width = w;
                att.height = h;
                tempAttachments.push(att);
                return att;
            }),
            "releaseTemporaryAttachment": vi.fn(),
            "flushDeferredColorClear": vi.fn(),
            "createRenderPassDescriptor": vi.fn(() => ({
                "colorAttachments": [{ "view": {}, "loadOp": "clear", "storeOp": "store" }]
            }))
        } as unknown as FrameBufferManager;
    };

    const createMockTextureManager = () =>
    {
        return {
            "createSampler": vi.fn(() => ({ "label": "mockSampler" }))
        } as unknown as TextureManager;
    };

    const createMockPipelineManager = (hasPipelines: boolean = true) =>
    {
        return {
            "getPipeline": vi.fn(() => hasPipelines ? { "label": "mockPipeline" } : null),
            "getBindGroupLayout": vi.fn(() => hasPipelines ? { "label": "mockLayout" } : null)
        } as unknown as PipelineManager;
    };

    const createMockBufferManager = () =>
    {
        return {
            "acquireUniformBuffer": vi.fn(() => ({ "label": "mockUniformBuffer" })),
            "allocateUniformBinding": vi.fn((data: Float32Array) => ({
                "buffer": { "label": "mockUniformBuffer" }, "offset": 256, "size": data.byteLength
            }))
        } as unknown as BufferManager;
    };

    beforeEach(() =>
    {
        vi.clearAllMocks();
        mockQueue.length = 0;
        vi.spyOn(console, "warn").mockImplementation(() => {});
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    describe("empty queue", () =>
    {
        it("should return early when queue is empty", () =>
        {
            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const mainAttachment = createMockAttachment();
            const frameBufferManager = createMockFrameBufferManager();
            const textureManager = createMockTextureManager();
            const pipelineManager = createMockPipelineManager();

            const bufferManager = createMockBufferManager();

            execute(
                device,
                commandEncoder,
                mainAttachment,
                frameBufferManager,
                textureManager,
                pipelineManager,
                bufferManager
            );

            expect(commandEncoder.copyTextureToTexture).not.toHaveBeenCalled();
            expect(mockClearComplexBlendQueue).not.toHaveBeenCalled();
        });
    });

    describe("missing attachments", () =>
    {
        it("should clear queue when main attachment is null", () =>
        {
            pushItem({
                "node": { "x": 0, "y": 0, "w": 100, "h": 100 },
                "x_min": 0, "y_min": 0, "x_max": 100, "y_max": 100,
                "color_transform": [1, 1, 1, 1, 0, 0, 0, 0],
                "matrix": [1, 0, 0, 0, 1, 0, 0, 0],
                "blend_mode": 2,
                "global_alpha": 1
            });

            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            const textureManager = createMockTextureManager();
            const pipelineManager = createMockPipelineManager();

            const bufferManager = createMockBufferManager();

            execute(
                device,
                commandEncoder,
                null,
                frameBufferManager,
                textureManager,
                pipelineManager,
                bufferManager
            );

            expect(mockClearComplexBlendQueue).toHaveBeenCalled();
        });

        it("should clear queue when main attachment has no texture", () =>
        {
            pushItem({
                "node": { "x": 0, "y": 0, "w": 100, "h": 100 },
                "x_min": 0, "y_min": 0, "x_max": 100, "y_max": 100,
                "color_transform": [1, 1, 1, 1, 0, 0, 0, 0],
                "matrix": [1, 0, 0, 0, 1, 0, 0, 0],
                "blend_mode": 2,
                "global_alpha": 1
            });

            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const mainAttachment = createMockAttachment(1, false);
            const frameBufferManager = createMockFrameBufferManager();
            const textureManager = createMockTextureManager();
            const pipelineManager = createMockPipelineManager();

            const bufferManager = createMockBufferManager();

            execute(
                device,
                commandEncoder,
                mainAttachment,
                frameBufferManager,
                textureManager,
                pipelineManager,
                bufferManager
            );

            expect(mockClearComplexBlendQueue).toHaveBeenCalled();
        });

        it("should clear queue when atlas attachment not available", () =>
        {
            pushItem({
                "node": { "x": 0, "y": 0, "w": 100, "h": 100 },
                "x_min": 0, "y_min": 0, "x_max": 100, "y_max": 100,
                "color_transform": [1, 1, 1, 1, 0, 0, 0, 0],
                "matrix": [1, 0, 0, 0, 1, 0, 0, 0],
                "blend_mode": 2,
                "global_alpha": 1
            });

            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const mainAttachment = createMockAttachment();
            const frameBufferManager = createMockFrameBufferManager();
            (frameBufferManager.getAttachment as ReturnType<typeof vi.fn>).mockReturnValue(null);
            const textureManager = createMockTextureManager();
            const pipelineManager = createMockPipelineManager();

            const bufferManager = createMockBufferManager();

            execute(
                device,
                commandEncoder,
                mainAttachment,
                frameBufferManager,
                textureManager,
                pipelineManager,
                bufferManager
            );

            expect(mockClearComplexBlendQueue).toHaveBeenCalled();
        });
    });

    describe("queue processing", () =>
    {
        it.each([
            { "format": "rgba8unorm", "sampleCount": 4, "usage": 4, "local": true },
            { "format": "bgra8unorm", "sampleCount": 4, "usage": 4, "local": true },
            { "format": "rgba16float", "sampleCount": 4, "usage": 4, "local": false },
            { "format": "rgba8unorm-srgb", "sampleCount": 4, "usage": 4, "local": false },
            { "format": "rgba8unorm", "sampleCount": 4, "usage": 0, "local": false },
            { "format": "rgba8unorm", "sampleCount": 1, "usage": 4, "local": false },
            { "format": "rgba8unorm", "sampleCount": 4, "usage": 4, "local": false, "clean": true }
        ])("resolves backdrop safely for $format/$sampleCount/$usage/$clean", ({ format, sampleCount, usage, local, clean = false }) =>
        {
            pushItem({
                "node": { "x": 0, "y": 0, "w": 100, "h": 100 },
                "x_min": 0, "y_min": 0, "x_max": 200, "y_max": 200,
                "color_transform": [1, 1, 1, 1, 0, 0, 0, 0],
                "matrix": [2, 0, 0, 0, 2, 0, 0, 0],
                "blend_mode": "multiply", "global_alpha": 1
            });
            mockBlendApplyComplexBlendUseCase.mockReturnValue(createMockAttachment());
            const device = createMockDevice();
            const bindings: GPUBufferBinding[] = [];
            vi.mocked(device.createBindGroup).mockImplementation(descriptor =>
            {
                bindings.push({ ...Array.from(descriptor.entries)[0].resource as GPUBufferBinding });
                return {} as GPUBindGroup;
            });
            const bufferManager = createMockBufferManager();
            const main = createMockAttachment();
            main.msaa = true;
            main.msaaDirty = !clean;
            main.msaaTexture = {
                "view": {} as GPUTextureView, "resource": { format, sampleCount, usage }
            } as NonNullable<IAttachmentObject["msaaTexture"]>;
            mockBlendApplyComplexBlendUseCase.mockImplementation(() =>
            {
                expect(main.msaaDirty).toBe(local);
                return createMockAttachment(200);
            });
            const frameBufferManager = createMockFrameBufferManager();
            execute(device, createMockCommandEncoder(), main,
                frameBufferManager, createMockTextureManager(), createMockPipelineManager(), bufferManager);
            expect(bindings.map(binding => [binding.offset, binding.size])).toEqual([
                [256, 48], [256, 32]
            ]);
            expect(bufferManager.allocateUniformBinding).toHaveBeenCalledTimes(2);
            expect(frameBufferManager.createTemporaryAttachment).toHaveBeenCalledTimes(2);
            expect(mockBlendApplyComplexBlendUseCase.mock.calls[0][1]).toBe(main);
            expect(mockBlendApplyComplexBlendUseCase.mock.calls[0][5]).toEqual([0, 0]);
            expect(mockBlendApplyComplexBlendUseCase.mock.calls[0][6]).toBe(local ? main.msaaTexture.view : undefined);
            const resolve = expect(frameBufferManager.createRenderPassDescriptor);
            (local || clean ? resolve.not : resolve).toHaveBeenCalledWith(
                main.msaaTexture.view, 0, 0, 0, 0, "load", main.texture!.view);
            // MSAA を直接読むときは、遅らせている背景のクリアを先に済ませる
            expect(vi.mocked(frameBufferManager.flushDeferredColorClear).mock.calls.map(([, view]) => view))
                .toEqual(local ? [main.msaaTexture.view] : []);
            expect(main.msaaDirty).toBe(true); // Output dirties MSAA again for the next queued blend.
            expect(vi.mocked(frameBufferManager.releaseTemporaryAttachment).mock.calls.some(([attachment]) => attachment === main)).toBe(false);
            expect(device.queue.writeBuffer).not.toHaveBeenCalled();
        });

        it("reads each node from the atlas page it lives on, not the active page", async () =>
        {
            const { $getAtlasAttachmentObject, $getAtlasAttachmentObjectByIndex } = await import("../../AtlasManager");
            const pages = [createMockAttachment(10), createMockAttachment(11)];
            pages[0].texture!.resource = { "label": "page0" } as unknown as GPUTexture;
            pages[1].texture!.resource = { "label": "page1" } as unknown as GPUTexture;
            // ページ 0 が選択中だが、2 つ目のノードはページ 1 にある
            vi.mocked($getAtlasAttachmentObject).mockReturnValue(pages[0]);
            vi.mocked($getAtlasAttachmentObjectByIndex).mockImplementation((index: number) => pages[index] ?? null);
            for (const index of [0, 1]) {
                pushItem({
                    "node": { "index": index, "x": 10, "y": 20, "w": 50, "h": 40 },
                    "x_min": 0, "y_min": 0, "x_max": 50, "y_max": 40,
                    "color_transform": [1, 1, 1, 1, 0, 0, 0, 0],
                    "matrix": [1, 0, 0, 0, 1, 0, 0, 0],
                    "blend_mode": "multiply", "global_alpha": 1
                });
            }
            mockBlendApplyComplexBlendUseCase.mockReturnValue(createMockAttachment(200));
            const commandEncoder = createMockCommandEncoder();
            execute(createMockDevice(), commandEncoder, createMockAttachment(),
                createMockFrameBufferManager(), createMockTextureManager(), createMockPipelineManager(), createMockBufferManager());

            const sources = vi.mocked(commandEncoder.copyTextureToTexture).mock.calls
                .map(([source]) => (source.texture as unknown as { label: string }).label)
                .filter((label) => label.startsWith("page"));
            expect(sources).toEqual(["page0", "page1"]);

            vi.mocked($getAtlasAttachmentObject).mockReturnValue(null);
            vi.mocked($getAtlasAttachmentObjectByIndex).mockReturnValue(null);
        });

        it("should skip items with zero dimensions", () =>
        {
            pushItem({
                "node": { "x": 0, "y": 0, "w": 100, "h": 100 },
                "x_min": 0, "y_min": 0, "x_max": 0, "y_max": 0, // zero dimensions
                "color_transform": [1, 1, 1, 1, 0, 0, 0, 0],
                "matrix": [1, 0, 0, 0, 1, 0, 0, 0],
                "blend_mode": 2,
                "global_alpha": 1
            });

            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const mainAttachment = createMockAttachment();
            const frameBufferManager = createMockFrameBufferManager();
            const textureManager = createMockTextureManager();
            const pipelineManager = createMockPipelineManager();

            const bufferManager = createMockBufferManager();

            execute(
                device,
                commandEncoder,
                mainAttachment,
                frameBufferManager,
                textureManager,
                pipelineManager,
                bufferManager
            );

            expect(frameBufferManager.createTemporaryAttachment).not.toHaveBeenCalled();
            expect(mockClearComplexBlendQueue).toHaveBeenCalled();
        });

        it("should skip items outside main attachment bounds", () =>
        {
            pushItem({
                "node": { "x": 0, "y": 0, "w": 100, "h": 100 },
                "x_min": 0, "y_min": 0, "x_max": 100, "y_max": 100,
                "color_transform": [1, 1, 1, 1, 0, 0, 0, 0],
                "matrix": [1, 0, 0, 0, 1, 0, 1000, 1000], // position outside 800x600
                "blend_mode": 2,
                "global_alpha": 1
            });

            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const mainAttachment = createMockAttachment();
            const frameBufferManager = createMockFrameBufferManager();
            const textureManager = createMockTextureManager();
            const pipelineManager = createMockPipelineManager();

            const bufferManager = createMockBufferManager();

            execute(
                device,
                commandEncoder,
                mainAttachment,
                frameBufferManager,
                textureManager,
                pipelineManager,
                bufferManager
            );

            expect(frameBufferManager.createTemporaryAttachment).not.toHaveBeenCalled();
            expect(mockClearComplexBlendQueue).toHaveBeenCalled();
        });

        it.each([
            { "name": "左上にはみ出す", "matrix": [1, 0, 0, 0, 1, 0, -30.5, -10], "origin": [-31, -10], "transform": null },
            // 100x40 を 90 度回すと、移動量は右上の角になる
            { "name": "90 度の回転", "matrix": [0, 1, 0, -1, 0, 0, 200, 50], "origin": [160, 50], "transform": [0, -1, 1, 0, 0, 101] },
            { "name": "左右反転", "matrix": [-1, 0, 0, 0, 1, 0, 200, 50], "origin": [100, 50], "transform": [-1, 0, 0, 1, 100, 1] }
        ])("変換後の左上に、背景と同じ位置で描く: $name", ({ matrix, origin, transform }) =>
        {
            pushItem({
                "node": { "x": 0, "y": 0, "w": 100, "h": 40 },
                "x_min": 0, "y_min": 0, "x_max": 100, "y_max": 40,
                "color_transform": [1, 1, 1, 1, 51, 0, -255, 0],
                "matrix": matrix, "blend_mode": "multiply", "global_alpha": 0.5
            });
            let color: number[] = [];
            mockBlendApplyComplexBlendUseCase.mockImplementation((...args) => {
                color = Array.from(args[3] as Float32Array);
                return createMockAttachment(200);
            });
            const bufferManager = createMockBufferManager();
            const uniforms: number[][] = [];
            vi.mocked(bufferManager.allocateUniformBinding).mockImplementation((data) => {
                uniforms.push(Array.from(data));
                return {} as GPUBufferBinding;
            });
            execute(createMockDevice(), createMockCommandEncoder(), createMockAttachment(),
                createMockFrameBufferManager(), createMockTextureManager(), createMockPipelineManager(), bufferManager);

            expect(mockBlendApplyComplexBlendUseCase.mock.calls[0][5]).toEqual(origin);
            expect(uniforms.at(-1)!.slice(0, 2)).toEqual(origin);
            if (transform) {
                uniforms[0].slice(0, 6).forEach((value, index) => expect(value).toBeCloseTo(transform[index]));
            }
            // 加算値は 0〜255 で届く
            [1, 1, 1, 0.5, 0.2, 0, -1, 0].forEach((value, index) => expect(color[index]).toBeCloseTo(value));
        });

        it("画面の左や上に完全に外れたものは描かない", () =>
        {
            for (const [x, y] of [[-100, 0], [0, -40]]) {
                pushItem({
                    "node": { "x": 0, "y": 0, "w": 100, "h": 40 },
                    "x_min": 0, "y_min": 0, "x_max": 100, "y_max": 40,
                    "color_transform": [1, 1, 1, 1, 0, 0, 0, 0],
                    "matrix": [1, 0, 0, 0, 1, 0, x, y], "blend_mode": "multiply", "global_alpha": 1
                });
            }
            execute(createMockDevice(), createMockCommandEncoder(), createMockAttachment(),
                createMockFrameBufferManager(), createMockTextureManager(), createMockPipelineManager(), createMockBufferManager());
            expect(mockBlendApplyComplexBlendUseCase).not.toHaveBeenCalled();
        });

        it("すべての合成を終えてから、1 つのパスでまとめて書き戻す", () =>
        {
            for (const x of [0, 200, 400]) {
                pushItem({
                    "node": { "x": 0, "y": 0, "w": 100, "h": 40 },
                    "x_min": 0, "y_min": 0, "x_max": 100, "y_max": 40,
                    "color_transform": [1, 1, 1, 1, 0, 0, 0, 0],
                    "matrix": [1, 0, 0, 0, 1, 0, x, 10], "blend_mode": "multiply", "global_alpha": 1
                });
            }
            mockBlendApplyComplexBlendUseCase.mockImplementation(() => createMockAttachment(200));
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            execute(createMockDevice(), commandEncoder, createMockAttachment(),
                frameBufferManager, createMockTextureManager(), createMockPipelineManager(), createMockBufferManager());

            expect(mockBlendApplyComplexBlendUseCase).toHaveBeenCalledTimes(3);
            expect(commandEncoder.beginRenderPass).toHaveBeenCalledTimes(1);
            // 元の絵と合成結果を、3 つとも返す
            expect(frameBufferManager.releaseTemporaryAttachment).toHaveBeenCalledTimes(6);
        });

        it("should clear queue after processing", () =>
        {
            pushItem({
                "node": { "x": 0, "y": 0, "w": 100, "h": 100 },
                "x_min": 0, "y_min": 0, "x_max": 100, "y_max": 100,
                "color_transform": [1, 1, 1, 1, 0, 0, 0, 0],
                "matrix": [1, 0, 0, 0, 1, 0, 50, 50],
                "blend_mode": 2,
                "global_alpha": 1
            });

            mockBlendApplyComplexBlendUseCase.mockReturnValue(createMockAttachment(200));

            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const mainAttachment = createMockAttachment();
            const frameBufferManager = createMockFrameBufferManager();
            const textureManager = createMockTextureManager();
            const pipelineManager = createMockPipelineManager();

            const bufferManager = createMockBufferManager();

            execute(
                device,
                commandEncoder,
                mainAttachment,
                frameBufferManager,
                textureManager,
                pipelineManager,
                bufferManager
            );

            expect(mockClearComplexBlendQueue).toHaveBeenCalled();
        });
    });
});
