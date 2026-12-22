import { describe, it, expect, vi, beforeEach } from "vitest";
import type { BufferManager } from "../../BufferManager";
import type { PipelineManager } from "../../Shader/PipelineManager";
import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import { execute } from "./MaskUnionMaskService";

describe("MaskUnionMaskService", () =>
{
    const createMockDevice = () =>
    {
        return {
            "queue": {
                "writeBuffer": vi.fn()
            },
            "createBindGroup": vi.fn(() => ({ "label": "mockBindGroup" }))
        } as unknown as GPUDevice;
    };

    const createMockRenderPassEncoder = () =>
    {
        return {
            "setPipeline": vi.fn(),
            "setStencilReference": vi.fn(),
            "setVertexBuffer": vi.fn(),
            "setBindGroup": vi.fn(),
            "draw": vi.fn()
        } as unknown as GPURenderPassEncoder;
    };

    const createMockBufferManager = () =>
    {
        return {
            "createVertexBuffer": vi.fn(() => ({ "label": "mockVertexBuffer" })),
            "acquireVertexBuffer": vi.fn(() => ({ "label": "mockVertexBuffer" })),
            "acquireUniformBuffer": vi.fn(() => ({ "label": "mockUniformBuffer" })),
            "acquireAndWriteUniformBuffer": vi.fn(() => ({ "label": "mockUniformBuffer" })),
            "dynamicUniform": {
                "allocate": vi.fn(() => 0),
                "getBuffer": vi.fn(() => ({ "label": "mockDynamicBuffer" }))
            }
        } as unknown as BufferManager;
    };

    const createMockPipelineManager = (hasMergePipeline: boolean = true) =>
    {
        return {
            "getPipeline": vi.fn((name: string) => {
                if (name.startsWith("mask_union_merge_") && hasMergePipeline) {
                    return {
                        "label": `mock_${name}`,
                        "getBindGroupLayout": vi.fn(() => ({ "label": "mockLayout" }))
                    };
                }
                return null;
            }),
            "getBindGroupLayout": vi.fn(() => ({ "label": "mockDynamicLayout" }))
        } as unknown as PipelineManager;
    };

    const createMockAttachment = (clipLevel: number = 3): IAttachmentObject =>
    {
        return {
            "id": 1,
            "width": 800,
            "height": 600,
            "clipLevel": clipLevel,
            "texture": {
                "resource": { "label": "mockTexture" } as unknown as GPUTexture,
                "view": { "label": "mockTextureView" } as unknown as GPUTextureView
            },
            "stencil": {
                "resource": { "label": "mockStencil" } as unknown as GPUTexture,
                "view": { "label": "mockStencilView" } as unknown as GPUTextureView
            }
        };
    };

    beforeEach(() =>
    {
        vi.clearAllMocks();
    });

    describe("vertex buffer creation", () =>
    {
        it("should create vertex buffer with fullscreen rectangle data", () =>
        {
            const device = createMockDevice();
            const renderPassEncoder = createMockRenderPassEncoder();
            const bufferManager = createMockBufferManager();
            const pipelineManager = createMockPipelineManager();
            const attachment = createMockAttachment();

            execute(device, renderPassEncoder, bufferManager, pipelineManager, attachment);

            expect(bufferManager.acquireVertexBuffer).toHaveBeenCalled();
            const callArgs = (bufferManager.acquireVertexBuffer as ReturnType<typeof vi.fn>).mock.calls[0];
            // Check vertex data size (Float32Array with 6 vertices * 4 floats each = 24 floats = 96 bytes)
            expect(callArgs[0]).toBe(96);
            const vertexData = callArgs[1] as Float32Array;
            expect(vertexData.length).toBe(24);
        });
    });

    describe("uniform buffer creation", () =>
    {
        it("should allocate uniform data via dynamic uniform allocator", () =>
        {
            const device = createMockDevice();
            const renderPassEncoder = createMockRenderPassEncoder();
            const bufferManager = createMockBufferManager();
            const pipelineManager = createMockPipelineManager();
            const attachment = createMockAttachment();

            execute(device, renderPassEncoder, bufferManager, pipelineManager, attachment);

            expect(bufferManager.dynamicUniform.allocate).toHaveBeenCalled();
        });
    });

    describe("merge", () =>
    {
        it("自分の段のビットを参照値にして、1 回だけ描いてまとめる", () =>
        {
            for (const [level, reference] of [[1, 1], [3, 4], [5, 16], [8, 128]]) {
                const renderPassEncoder = createMockRenderPassEncoder();
                const pipelineManager = createMockPipelineManager();
                execute(createMockDevice(), renderPassEncoder, createMockBufferManager(), pipelineManager, createMockAttachment(level));

                expect(pipelineManager.getPipeline).toHaveBeenCalledWith(`mask_union_merge_${level}`);
                expect(renderPassEncoder.setStencilReference).toHaveBeenCalledWith(reference);
                expect(renderPassEncoder.setBindGroup).toHaveBeenCalledTimes(1);
                expect(renderPassEncoder.draw).toHaveBeenCalledTimes(1);
                expect(renderPassEncoder.draw).toHaveBeenCalledWith(6, 1, 0, 0);
            }
        });

        it("パイプラインが無ければ描かない", () =>
        {
            const renderPassEncoder = createMockRenderPassEncoder();
            execute(createMockDevice(), renderPassEncoder, createMockBufferManager(), createMockPipelineManager(false), createMockAttachment());
            expect(renderPassEncoder.draw).not.toHaveBeenCalled();
        });
    });

    describe("null attachment", () =>
    {
        it("should return early when attachment is null", () =>
        {
            const device = createMockDevice();
            const renderPassEncoder = createMockRenderPassEncoder();
            const bufferManager = createMockBufferManager();
            const pipelineManager = createMockPipelineManager();

            execute(device, renderPassEncoder, bufferManager, pipelineManager, null as unknown as IAttachmentObject);

            expect(bufferManager.acquireVertexBuffer).not.toHaveBeenCalled();
            expect(renderPassEncoder.draw).not.toHaveBeenCalled();
        });
    });
});
