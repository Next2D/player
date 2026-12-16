import { describe, it, expect, vi, beforeEach } from "vitest";
import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import { execute } from "./FrameBufferManagerCreateAttachmentUseCase";

// Mock $samples from WebGPUUtil
vi.mock("../../WebGPUUtil", () => ({
    "$samples": 1
}));

// Mock GPUTextureUsage
const GPUTextureUsage = {
    RENDER_ATTACHMENT: 0x10,
    TEXTURE_BINDING: 0x04,
    COPY_SRC: 0x01,
    COPY_DST: 0x02
};
(globalThis as any).GPUTextureUsage = GPUTextureUsage;

describe("FrameBufferManagerCreateAttachmentUseCase", () =>
{
    const createMockDevice = () =>
    {
        const mockView = { "label": "mockView" };
        const mockTexture = {
            "createView": vi.fn(() => mockView)
        };

        return {
            "createShaderModule": vi.fn(() => ({})),
            "createRenderPipeline": vi.fn(() => ({ getBindGroupLayout: vi.fn() })),
            "createTexture": vi.fn(() => mockTexture),
            "_mockTexture": mockTexture
        } as unknown as GPUDevice;
    };

    describe("attachment creation", () =>
    {
        it.each(["main", "atlas_0"])("only makes main MSAA color sampleable: %s", name =>
        {
            const device = createMockDevice();
            execute(device, "bgra8unorm", new Map(), name, 32, 32, true, false,
                { "nextId": 1, "textureId": 1, "stencilId": 1 });
            const msaa = vi.mocked(device.createTexture).mock.calls[1][0];
            expect(msaa.usage & GPUTextureUsage.TEXTURE_BINDING).toBe(name === "main" ? GPUTextureUsage.TEXTURE_BINDING : 0);
        });

        it("should create attachment with correct width", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "test", 512, 256, false, false, idCounter
            );

            expect(result.width).toBe(512);
        });

        it("should create attachment with correct height", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "test", 512, 256, false, false, idCounter
            );

            expect(result.height).toBe(256);
        });

        it("should increment attachment id", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 5, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "test", 256, 256, false, false, idCounter
            );

            expect(result.id).toBe(5);
            expect(idCounter.nextId).toBe(6);
        });

        it("should add attachment to map", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            execute(device, "bgra8unorm", attachments, "myAttachment", 256, 256, false, false, idCounter);

            expect(attachments.has("myAttachment")).toBe(true);
        });

        it("should set mask flag", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "test", 256, 256, false, true, idCounter
            );

            expect(result.mask).toBe(true);
        });

        it("should initialize clipLevel to 0", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "test", 256, 256, false, false, idCounter
            );

            expect(result.clipLevel).toBe(0);
        });
    });

    describe("texture format", () =>
    {
        it("should use rgba8unorm for atlas", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            execute(device, "bgra8unorm", attachments, "atlas", 256, 256, false, false, idCounter);

            expect(device.createTexture).toHaveBeenCalledWith(
                expect.objectContaining({
                    "format": "rgba8unorm"
                })
            );
        });

        it("should use rgba8unorm for temp_ prefixed attachments", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            execute(device, "bgra8unorm", attachments, "temp_filter", 256, 256, false, false, idCounter);

            expect(device.createTexture).toHaveBeenCalledWith(
                expect.objectContaining({
                    "format": "rgba8unorm"
                })
            );
        });

        it("should use provided format for main attachment", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            execute(device, "bgra8unorm", attachments, "main", 256, 256, false, false, idCounter);

            expect(device.createTexture).toHaveBeenCalledWith(
                expect.objectContaining({
                    "format": "bgra8unorm"
                })
            );
        });
    });

    describe("texture object", () =>
    {
        it("should create texture object with correct dimensions", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "test", 320, 240, false, false, idCounter
            );

            expect(result.texture).not.toBeNull();
            expect(result.texture?.width).toBe(320);
            expect(result.texture?.height).toBe(240);
        });

        it("should calculate texture area", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "test", 100, 50, false, false, idCounter
            );

            expect(result.texture?.area).toBe(5000);
        });

        it("should increment texture id", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 10, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "test", 256, 256, false, false, idCounter
            );

            expect(result.texture?.id).toBe(10);
            expect(idCounter.textureId).toBe(11);
        });
    });

    describe("stencil buffer", () =>
    {
        it("should create stencil buffer for atlas", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "atlas", 256, 256, false, false, idCounter
            );

            expect(result.stencil).not.toBeNull();
        });

        it("should create stencil buffer for main", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "main", 256, 256, false, false, idCounter
            );

            expect(result.stencil).not.toBeNull();
        });

        it("should not create stencil buffer for other attachments", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "temp_filter", 256, 256, false, false, idCounter
            );

            expect(result.stencil).toBeNull();
        });

        it("shares the single-sample stencil between MSAA atlas pages, but not otherwise", () =>
        {
            // ページごとに別の GPUTexture を返す
            const device = {
                "createShaderModule": vi.fn(() => ({})),
                "createRenderPipeline": vi.fn(() => ({ getBindGroupLayout: vi.fn() })),
                "createTexture": vi.fn(() => ({ "createView": vi.fn(() => ({})) }))
            } as unknown as GPUDevice;
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };
            const create = (name: string, msaa: boolean): IAttachmentObject =>
                execute(device, "bgra8unorm", new Map(), name, 256, 256, msaa, false, idCounter);

            // MSAA のアトラスは MSAA のステンシルへ描くので、単一サンプルのほうは目印だけ: 共有する
            const first = create("atlas_0", true);
            const second = create("atlas_1", true);
            expect(second.stencil?.resource).toBe(first.stencil?.resource);
            expect(second.msaaStencil?.resource).toBe(first.msaaStencil?.resource);
            expect(second.stencil?.resource).not.toBe(second.msaaStencil?.resource);

            // MSAA でなければ、そのステンシルへ描くのでページごとに持つ
            const third = create("atlas_2", false);
            const fourth = create("atlas_3", false);
            expect(fourth.stencil?.resource).not.toBe(third.stencil?.resource);
        });

        it("should use stencil8 format for stencil buffer", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            execute(device, "bgra8unorm", attachments, "atlas", 256, 256, false, false, idCounter);

            expect(device.createTexture).toHaveBeenCalledWith(
                expect.objectContaining({
                    "format": "stencil8"
                })
            );
        });
    });

    describe("color buffer", () =>
    {
        it("should not create color buffer", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "test", 256, 256, false, false, idCounter
            );

            expect(result.color).toBeNull();
        });
    });

    describe("MSAA", () =>
    {
        it("should not create MSAA texture when msaa is false", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "test", 256, 256, false, false, idCounter
            );

            expect(result.msaaTexture).toBeNull();
        });

        it("should set msaa flag on attachment", () =>
        {
            const device = createMockDevice();
            const attachments = new Map<string, IAttachmentObject>();
            const idCounter = { nextId: 1, textureId: 1, stencilId: 1 };

            const result = execute(
                device, "bgra8unorm", attachments,
                "test", 256, 256, true, false, idCounter
            );

            expect(result.msaa).toBe(true);
        });
    });
});
