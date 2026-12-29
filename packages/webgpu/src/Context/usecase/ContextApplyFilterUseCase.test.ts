import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Node } from "@next2d/texture-packer";
import type { FrameBufferManager } from "../../FrameBufferManager";
import type { TextureManager } from "../../TextureManager";
import type { PipelineManager } from "../../Shader/PipelineManager";
import type { BufferManager } from "../../BufferManager";
import { $cacheStore } from "@next2d/cache";
import { execute } from "./ContextApplyFilterUseCase";

// Mock GPUBufferUsage
const GPUBufferUsage = {
    UNIFORM: 0x40,
    COPY_DST: 0x08
};
(globalThis as any).GPUBufferUsage = GPUBufferUsage;

// Mock Filter offset
vi.mock("../../Filter/FilterOffset", () => ({
    "$offset": { "x": 0, "y": 0 }
}));

// Mock WebGPUUtil
vi.mock("../../WebGPUUtil", () => ({
    "WebGPUUtil": {
        "getDevicePixelRatio": vi.fn(() => 1)
    }
}));

// Mock AtlasManager
vi.mock("../../AtlasManager", () => ({
    "$getAtlasAttachmentObject": vi.fn(() => null),
    "$getAtlasAttachmentObjectByIndex": vi.fn(() => null)
}));

// Mock BlendApplyComplexBlendUseCase
vi.mock("../../Blend/usecase/BlendApplyComplexBlendUseCase", () => ({
    "execute": vi.fn((attachment) => attachment)
}));

// Mock all filter usecases
vi.mock("../../Filter/BlurFilter/FilterApplyBlurFilterUseCase", () => ({
    "execute": vi.fn((attachment) => attachment)
}));

vi.mock("../../Filter/ColorMatrixFilter/FilterApplyColorMatrixFilterUseCase", () => ({
    "execute": vi.fn((attachment) => attachment)
}));

vi.mock("../../Filter/GlowFilter/FilterApplyGlowFilterUseCase", () => ({
    "execute": vi.fn((attachment) => attachment)
}));

vi.mock("../../Filter/DropShadowFilter/FilterApplyDropShadowFilterUseCase", () => ({
    "execute": vi.fn((attachment) => attachment)
}));

vi.mock("../../Filter/BevelFilter/FilterApplyBevelFilterUseCase", () => ({
    "execute": vi.fn((attachment) => attachment)
}));

vi.mock("../../Filter/ConvolutionFilter/FilterApplyConvolutionFilterUseCase", () => ({
    "execute": vi.fn((attachment) => attachment)
}));

vi.mock("../../Filter/GradientBevelFilter/FilterApplyGradientBevelFilterUseCase", () => ({
    "execute": vi.fn((attachment) => attachment)
}));

vi.mock("../../Filter/GradientGlowFilter/FilterApplyGradientGlowFilterUseCase", () => ({
    "execute": vi.fn((attachment) => attachment)
}));

vi.mock("../../Filter/DisplacementMapFilter/FilterApplyDisplacementMapFilterUseCase", () => ({
    "execute": vi.fn((attachment) => attachment)
}));

import { execute as filterApplyBlurFilterUseCase } from "../../Filter/BlurFilter/FilterApplyBlurFilterUseCase";
import { execute as filterApplyColorMatrixFilterUseCase } from "../../Filter/ColorMatrixFilter/FilterApplyColorMatrixFilterUseCase";
import { execute as filterApplyGlowFilterUseCase } from "../../Filter/GlowFilter/FilterApplyGlowFilterUseCase";
import { execute as filterApplyDropShadowFilterUseCase } from "../../Filter/DropShadowFilter/FilterApplyDropShadowFilterUseCase";
import { execute as filterApplyBevelFilterUseCase } from "../../Filter/BevelFilter/FilterApplyBevelFilterUseCase";

describe("ContextApplyFilterUseCase", () =>
{
    const createMockNode = (): Node =>
    {
        return {
            "x": 10,
            "y": 20,
            "w": 100,
            "h": 80
        } as Node;
    };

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
            "setViewport": vi.fn(),
            "setScissorRect": vi.fn(),
            "draw": vi.fn(),
            "end": vi.fn()
        };
        return {
            "copyTextureToTexture": vi.fn(),
            "beginRenderPass": vi.fn(() => mockPassEncoder),
            "_mockPassEncoder": mockPassEncoder
        } as unknown as GPUCommandEncoder & { _mockPassEncoder: any };
    };

    const createMockFrameBufferManager = () =>
    {
        const mockAttachment = {
            "id": 1,
            "width": 100,
            "height": 80,
            "texture": {
                "resource": { "label": "tempTexture" } as unknown as GPUTexture,
                "view": { "label": "tempTextureView" } as unknown as GPUTextureView
            }
        };
        return {
            "createTemporaryAttachment": vi.fn(() => mockAttachment),
            "releaseTemporaryAttachment": vi.fn(),
            "getAttachment": vi.fn((name: string) => {
                if (name === "atlas") {
                    return {
                        "texture": {
                            "resource": { "label": "atlasTexture" } as unknown as GPUTexture,
                            "view": { "label": "atlasTextureView" } as unknown as GPUTextureView
                        }
                    };
                }
                if (name === "main") {
                    return {
                        "width": 800,
                        "height": 600,
                        "texture": {
                            "resource": { "label": "mainTexture" } as unknown as GPUTexture,
                            "view": { "label": "mainTextureView" } as unknown as GPUTextureView
                        }
                    };
                }
                return null;
            }),
            "createRenderPassDescriptor": vi.fn(() => ({ "label": "mockDescriptor" }))
        } as unknown as FrameBufferManager;
    };

    const createMockPipelineManager = () =>
    {
        return {
            "getPipeline": vi.fn(() => ({ "label": "mockPipeline" })),
            "getBindGroupLayout": vi.fn(() => ({ "label": "mockLayout" }))
        } as unknown as PipelineManager;
    };

    const createMockTextureManager = () =>
    {
        return {
            "createSampler": vi.fn(() => ({ "label": "mockSampler" }))
        } as unknown as TextureManager;
    };

    const createMockBufferManager = () =>
    {
        return {
            "allocateUniformBinding": vi.fn((data: Float32Array) => ({ "buffer": {} as GPUBuffer, "offset": 256, "size": data.byteLength })),
            "acquireUniformBuffer": vi.fn(() => ({ "label": "mockUniformBuffer" })),
            "acquireAndWriteUniformBuffer": vi.fn(() => ({ "label": "mockUniformBuffer" }))
        } as unknown as BufferManager;
    };

    beforeEach(() =>
    {
        vi.clearAllMocks();
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    describe("filter type dispatch", () =>
    {
        it("stages flip, scale, color transform and output uniforms with explicit sizes", () =>
        {
            const device = createMockDevice();
            const bindings: GPUBufferBinding[] = [];
            vi.mocked(device.createBindGroup).mockImplementation(descriptor =>
            {
                bindings.push({ ...Array.from(descriptor.entries)[0].resource as GPUBufferBinding });
                return {} as GPUBindGroup;
            });
            const bufferManager = createMockBufferManager();
            execute(createMockNode(), "1", true, 100, 80, false,
                new Float32Array([0.8, 0.6, -0.6, 0.8, 0, 0]),
                new Float32Array([0.8, 1, 1, 0.5, 0, 0, 0, 0]), "normal",
                new Float32Array([0, 0, 100, 80]), new Float32Array([1, 5, 5, 1]),
                { device, "commandEncoder": createMockCommandEncoder(), bufferManager,
                    "frameBufferManager": createMockFrameBufferManager(),
                    "pipelineManager": createMockPipelineManager(), "textureManager": createMockTextureManager() },
                {} as GPUTextureView, bufferManager);
            expect(bindings.map(binding => [binding.offset, binding.size])).toEqual([
                [256, 16], [256, 48], [256, 32], [256, 16]
            ]);
            expect(bufferManager.acquireAndWriteUniformBuffer).not.toHaveBeenCalled();
            expect(device.queue.writeBuffer).not.toHaveBeenCalled();
        });

        it("does not resolve the MSAA attachment on every output, and only marks it dirty", () =>
        {
            const frameBufferManager = createMockFrameBufferManager();
            const mainAttachment = {
                "width": 800,
                "height": 600,
                "msaa": true,
                "msaaDirty": false,
                "msaaTexture": { "view": { "label": "msaaView" } },
                "texture": { "resource": {}, "view": { "label": "mainTextureView" } }
            };
            const bufferManager = createMockBufferManager();
            execute(createMockNode(), "1", true, 100, 80, false,
                new Float32Array([1, 0, 0, 1, 0, 0]),
                new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]), "normal",
                new Float32Array([0, 0, 100, 80]), new Float32Array([1, 5, 5, 1]),
                { "device": createMockDevice(), "commandEncoder": createMockCommandEncoder(), bufferManager,
                    frameBufferManager, "pipelineManager": createMockPipelineManager(),
                    "textureManager": createMockTextureManager(), "mainAttachment": mainAttachment as any },
                {} as GPUTextureView, bufferManager);

            const calls = vi.mocked(frameBufferManager.createRenderPassDescriptor).mock.calls
                .filter((args) => args[0] === mainAttachment.msaaTexture.view as unknown);
            expect(calls.length).toBe(1);
            expect(calls[0][6]).toBe(null);
            expect(mainAttachment.msaaDirty).toBe(true);
        });

        it("should apply blur filter (type 1)", () =>
        {
            const node = createMockNode();
            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            const pipelineManager = createMockPipelineManager();
            const textureManager = createMockTextureManager();
            const bufferManager = createMockBufferManager();

            const config = {
                device,
                commandEncoder,
                bufferManager,
                frameBufferManager,
                pipelineManager,
                textureManager
            };

            // Type 1 = Blur filter, blurX, blurY, quality
            const params = new Float32Array([1, 5, 5, 2]);

            execute(
                node,
                "1", true,
                100, 80,
                false,
                new Float32Array([1, 0, 0, 1, 0, 0]),
                new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
                "normal",
                new Float32Array([0, 0, 100, 80]),
                params,
                config,
                { "label": "mainTextureView" } as unknown as GPUTextureView,
                bufferManager
            );

            expect(filterApplyBlurFilterUseCase).toHaveBeenCalled();
        });

        it("should apply color matrix filter (type 2)", () =>
        {
            const node = createMockNode();
            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            const pipelineManager = createMockPipelineManager();
            const textureManager = createMockTextureManager();
            const bufferManager = createMockBufferManager();

            const config = {
                device,
                commandEncoder,
                bufferManager,
                frameBufferManager,
                pipelineManager,
                textureManager
            };

            // Type 2 = ColorMatrix filter, 20 matrix values
            const params = new Float32Array([
                2,  // type
                1, 0, 0, 0, 0,  // row 1
                0, 1, 0, 0, 0,  // row 2
                0, 0, 1, 0, 0,  // row 3
                0, 0, 0, 1, 0   // row 4
            ]);

            execute(
                node,
                "1", true,
                100, 80,
                false,
                new Float32Array([1, 0, 0, 1, 0, 0]),
                new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
                "normal",
                new Float32Array([0, 0, 100, 80]),
                params,
                config,
                { "label": "mainTextureView" } as unknown as GPUTextureView,
                bufferManager
            );

            expect(filterApplyColorMatrixFilterUseCase).toHaveBeenCalled();
        });

        it("should apply glow filter (type 6)", () =>
        {
            const node = createMockNode();
            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            const pipelineManager = createMockPipelineManager();
            const textureManager = createMockTextureManager();
            const bufferManager = createMockBufferManager();

            const config = {
                device,
                commandEncoder,
                bufferManager,
                frameBufferManager,
                pipelineManager,
                textureManager
            };

            // Type 6 = Glow filter
            // color, alpha, blurX, blurY, strength, quality, inner, knockout
            const params = new Float32Array([6, 0xFF0000, 1, 5, 5, 2, 2, 0, 0]);

            execute(
                node,
                "1", true,
                100, 80,
                false,
                new Float32Array([1, 0, 0, 1, 0, 0]),
                new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
                "normal",
                new Float32Array([0, 0, 100, 80]),
                params,
                config,
                { "label": "mainTextureView" } as unknown as GPUTextureView,
                bufferManager
            );

            expect(filterApplyGlowFilterUseCase).toHaveBeenCalled();
        });

        it("should apply drop shadow filter (type 5)", () =>
        {
            const node = createMockNode();
            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            const pipelineManager = createMockPipelineManager();
            const textureManager = createMockTextureManager();
            const bufferManager = createMockBufferManager();

            const config = {
                device,
                commandEncoder,
                bufferManager,
                frameBufferManager,
                pipelineManager,
                textureManager
            };

            // Type 5 = DropShadow filter
            // distance, angle, color, alpha, blurX, blurY, strength, quality, inner, knockout, hideObject
            const params = new Float32Array([5, 4, 45, 0x000000, 1, 5, 5, 1, 2, 0, 0, 0]);

            execute(
                node,
                "1", true,
                100, 80,
                false,
                new Float32Array([1, 0, 0, 1, 0, 0]),
                new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
                "normal",
                new Float32Array([0, 0, 100, 80]),
                params,
                config,
                { "label": "mainTextureView" } as unknown as GPUTextureView,
                bufferManager
            );

            expect(filterApplyDropShadowFilterUseCase).toHaveBeenCalled();
        });

        it("should apply bevel filter (type 0)", () =>
        {
            const node = createMockNode();
            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            const pipelineManager = createMockPipelineManager();
            const textureManager = createMockTextureManager();
            const bufferManager = createMockBufferManager();

            const config = {
                device,
                commandEncoder,
                bufferManager,
                frameBufferManager,
                pipelineManager,
                textureManager
            };

            // Type 0 = Bevel filter
            // distance, angle, highlightColor, highlightAlpha, shadowColor, shadowAlpha, blurX, blurY, strength, quality, type, knockout
            const params = new Float32Array([0, 4, 45, 0xFFFFFF, 1, 0x000000, 1, 4, 4, 1, 2, 0, 0]);

            execute(
                node,
                "1", true,
                100, 80,
                false,
                new Float32Array([1, 0, 0, 1, 0, 0]),
                new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
                "normal",
                new Float32Array([0, 0, 100, 80]),
                params,
                config,
                { "label": "mainTextureView" } as unknown as GPUTextureView,
                bufferManager
            );

            expect(filterApplyBevelFilterUseCase).toHaveBeenCalled();
        });
    });

    describe("texture handling", () =>
    {
        it("should create temporary attachment from node", () =>
        {
            const node = createMockNode();
            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            const pipelineManager = createMockPipelineManager();
            const textureManager = createMockTextureManager();
            const bufferManager = createMockBufferManager();

            const config = {
                device,
                commandEncoder,
                bufferManager,
                frameBufferManager,
                pipelineManager,
                textureManager
            };

            execute(
                node,
                "1", true,
                100, 80,
                false,
                new Float32Array([1, 0, 0, 1, 0, 0]),
                new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
                "normal",
                new Float32Array([0, 0, 100, 80]),
                new Float32Array([1, 5, 5, 2]),  // blur filter
                config,
                { "label": "mainTextureView" } as unknown as GPUTextureView,
                bufferManager
            );

            expect(frameBufferManager.createTemporaryAttachment).toHaveBeenCalledWith(100, 80);
        });

        it("copies from the atlas page the node lives on, not the active page", async () =>
        {
            const { $getAtlasAttachmentObject, $getAtlasAttachmentObjectByIndex } = await import("../../AtlasManager");
            const page = (label: string): any => ({
                "width": 2048, "height": 2048,
                "texture": { "resource": { label }, "view": {} }
            });
            const pages = [page("page0"), page("page1")];
            // ページ 0 が選択中だが、フィルターをかけるノードはページ 1 にある
            vi.mocked($getAtlasAttachmentObject).mockReturnValue(pages[0]);
            vi.mocked($getAtlasAttachmentObjectByIndex).mockImplementation((index: number) => pages[index] ?? null);
            const node = { ...createMockNode(), "index": 1 } as Node;
            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            const bufferManager = createMockBufferManager();
            const config = {
                device,
                commandEncoder,
                bufferManager,
                frameBufferManager,
                "pipelineManager": createMockPipelineManager(),
                "textureManager": createMockTextureManager()
            };
            try {
                execute(
                    node,
                    "1", true,
                    100, 80,
                    false,
                    new Float32Array([1, 0, 0, 1, 0, 0]),
                    new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
                    "normal",
                    new Float32Array([0, 0, 100, 80]),
                    new Float32Array([1, 5, 5, 2]),
                    config,
                    { "label": "mainTextureView" } as unknown as GPUTextureView,
                    bufferManager
                );
                const source = vi.mocked(commandEncoder.copyTextureToTexture).mock.calls[0][0];
                expect((source.texture as unknown as { label: string }).label).toBe("page1");
            } finally {
                vi.mocked($getAtlasAttachmentObject).mockReturnValue(null);
                vi.mocked($getAtlasAttachmentObjectByIndex).mockReturnValue(null);
            }
        });

        it("should copy texture from atlas", () =>
        {
            const node = createMockNode();
            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            const pipelineManager = createMockPipelineManager();
            const textureManager = createMockTextureManager();
            const bufferManager = createMockBufferManager();

            const config = {
                device,
                commandEncoder,
                bufferManager,
                frameBufferManager,
                pipelineManager,
                textureManager
            };

            execute(
                node,
                "1", true,
                100, 80,
                false,
                new Float32Array([1, 0, 0, 1, 0, 0]),
                new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
                "normal",
                new Float32Array([0, 0, 100, 80]),
                new Float32Array([1, 5, 5, 2]),
                config,
                { "label": "mainTextureView" } as unknown as GPUTextureView,
                bufferManager
            );

            expect(commandEncoder.copyTextureToTexture).toHaveBeenCalledWith(
                expect.objectContaining({
                    "origin": { "x": 10, "y": 20, "z": 0 }
                }),
                expect.objectContaining({
                    "origin": { "x": 0, "y": 0, "z": 0 }
                }),
                expect.objectContaining({
                    "width": 100,
                    "height": 80
                })
            );
        });

        it("should release temporary attachment after use", () =>
        {
            const node = createMockNode();
            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            const pipelineManager = createMockPipelineManager();
            const textureManager = createMockTextureManager();
            const bufferManager = createMockBufferManager();

            const config = {
                device,
                commandEncoder,
                bufferManager,
                frameBufferManager,
                pipelineManager,
                textureManager
            };

            execute(
                node,
                "1", true,
                100, 80,
                false,
                new Float32Array([1, 0, 0, 1, 0, 0]),
                new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
                "normal",
                new Float32Array([0, 0, 100, 80]),
                new Float32Array([1, 5, 5, 2]),
                config,
                { "label": "mainTextureView" } as unknown as GPUTextureView,
                bufferManager
            );

            expect(frameBufferManager.releaseTemporaryAttachment).toHaveBeenCalled();
        });
    });

    describe("drawing to main", () =>
    {
        it("should draw filter result to main attachment", () =>
        {
            const node = createMockNode();
            const device = createMockDevice();
            const commandEncoder = createMockCommandEncoder();
            const frameBufferManager = createMockFrameBufferManager();
            const pipelineManager = createMockPipelineManager();
            const textureManager = createMockTextureManager();
            const bufferManager = createMockBufferManager();

            const config = {
                device,
                commandEncoder,
                bufferManager,
                frameBufferManager,
                pipelineManager,
                textureManager
            };

            execute(
                node,
                "1", true,
                100, 80,
                false,
                new Float32Array([1, 0, 0, 1, 0, 0]),
                new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
                "normal",
                new Float32Array([0, 0, 100, 80]),
                new Float32Array([1, 5, 5, 2]),
                config,
                { "label": "mainTextureView" } as unknown as GPUTextureView,
                bufferManager
            );

            expect(pipelineManager.getPipeline).toHaveBeenCalledWith("filter_output");
            expect(commandEncoder._mockPassEncoder.draw).toHaveBeenCalled();
        });
    });

    describe("フィルター結果の使い回し", () =>
    {
        const IDENTITY = [1, 1, 1, 1, 0, 0, 0, 0];

        const setup = () =>
        {
            const frameBufferManager = createMockFrameBufferManager();
            const bufferManager = createMockBufferManager();
            const config = {
                "device": createMockDevice(), "commandEncoder": createMockCommandEncoder(), bufferManager,
                frameBufferManager, "pipelineManager": createMockPipelineManager(),
                "textureManager": createMockTextureManager()
            };
            const node = createMockNode();
            const draw = (option: {
                updated?: boolean; matrix?: number[]; color?: number[]; width?: number; blendMode?: string;
            } = {}): boolean => {
                vi.mocked(filterApplyBlurFilterUseCase).mockClear();
                execute(
                    node, "reuse", option.updated ?? false, option.width ?? 100, 80, false,
                    new Float32Array(option.matrix ?? [1, 0, 0, 1, 0, 0]),
                    new Float32Array(option.color ?? IDENTITY), (option.blendMode ?? "normal") as any,
                    new Float32Array([0, 0, 100, 80]), new Float32Array([1, 5, 5, 1]),
                    config as any, {} as GPUTextureView, bufferManager
                );
                return vi.mocked(filterApplyBlurFilterUseCase).mock.calls.length > 0;
            };
            // 作ったものから、返したものを引いた数
            const held = (): number => vi.mocked(frameBufferManager.createTemporaryAttachment).mock.calls.length
                - vi.mocked(frameBufferManager.releaseTemporaryAttachment).mock.calls.length;
            return { node, draw, held };
        };

        beforeEach(() => { $cacheStore.reset() });

        it("同じ条件が続いたら覚え、次からはフィルターをかけ直さない", () =>
        {
            const { draw } = setup();
            expect(draw({ "updated": true })).toBe(true);
            expect($cacheStore.get("reuse", "fTexture")).toBeFalsy();
            expect(draw()).toBe(true);
            expect($cacheStore.get("reuse", "fTexture")).toBeTruthy();
            expect(draw()).toBe(false);
        });

        it("位置・色・ブレンドだけの変更では、かけ直さない", () =>
        {
            const { draw } = setup();
            draw(); draw();
            expect(draw({ "matrix": [1, 0, 0, 1, 30, 40] })).toBe(false);
            expect(draw({ "color": [1, 1, 1, 0.5, 0, 0, 0, 0] })).toBe(false);
            expect(draw({ "blendMode": "add" })).toBe(false);
        });

        it("描き直し・大きさ・行列・フィルターが変わったら、かけ直す", () =>
        {
            const { draw, node } = setup();
            for (const change of [
                () => draw({ "updated": true }),
                () => draw({ "width": 101 }),
                () => draw({ "matrix": [2, 0, 0, 1, 0, 0] }),
                () => { node.drawId = 99; return draw() }
            ]) {
                draw(); draw();
                expect(draw()).toBe(false);
                expect(change()).toBe(true);
            }
        });

        it("変わり続けるあいだは 1 枚も持たず、止まっても持つのは 1 枚だけ", () =>
        {
            const { draw, held } = setup();
            draw({ "updated": true });
            const base = held();
            for (let idx = 0; idx < 10; ++idx) {
                draw({ "matrix": [1 + idx, 0, 0, 1, 0, 0] });
            }
            expect(held()).toBe(base);
            for (let round = 0; round < 5; ++round) {
                draw({ "updated": true }); draw(); draw(); draw({ "color": [1, 1, 1, 0.5, 0, 0, 0, 0] });
                expect(held()).toBe(base + 1);
            }
        });
    });
});
