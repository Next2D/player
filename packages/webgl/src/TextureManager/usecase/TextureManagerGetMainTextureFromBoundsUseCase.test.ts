import { execute } from "./TextureManagerGetMainTextureFromBoundsUseCase";
import { execute as releaseTexture } from "./TextureManagerReleaseTextureObjectUseCase";
import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("../../WebGLUtil.ts", async (importOriginal) => 
{
    const mod = await importOriginal<typeof import("../../WebGLUtil.ts")>();
    const mockAttachment = {
        width: 800,
        height: 600,
        texture: { resource: "mockTexture", width: 800, height: 600, area: 480000 },
        frameBuffer: "mockFrameBuffer"
    };
    
    return {
        ...mod,
        $gl: {
            "bindFramebuffer": vi.fn(),
            "framebufferTexture2D": vi.fn(),
            "enable": vi.fn(),
            "scissor": vi.fn(),
            "blitFramebuffer": vi.fn(),
            "disable": vi.fn(),
            "FRAMEBUFFER": 36160,
            "READ_FRAMEBUFFER": 36008,
            "DRAW_FRAMEBUFFER": 36009,
            "COLOR_ATTACHMENT0": 36064,
            "TEXTURE_2D": 3553,
            "SCISSOR_TEST": 3089,
            "COLOR_BUFFER_BIT": 16384,
            "NEAREST": 9728,
        },
        $enableScissorTest: vi.fn(),
        $disableScissorTest: vi.fn(),
        $setScissorBox: vi.fn(),
        $context: {
            currentAttachmentObject: mockAttachment,
            $mainAttachmentObject: mockAttachment,
            bind: vi.fn()
        }
    }
});

vi.mock("../../FrameBufferManager.ts", () => ({
    $drawBitmapFramebuffer: "drawBitmapFrameBuffer",
    $readFrameBuffer: "readFrameBuffer"
}));

vi.mock("./TextureManagerGetTextureUseCase.ts", () => ({
    execute: vi.fn((width: number, height: number) => ({
        width,
        height,
        area: width * height,
        resource: "mockTexture"
    }))
}));

vi.mock("./TextureManagerReleaseTextureObjectUseCase.ts", () => ({
    execute: vi.fn()
}));

vi.mock("./TextureManagerBind0UseCase.ts", () => ({
    execute: vi.fn()
}));

describe("TextureManagerGetMainTextureFromBoundsUseCase.js method test", () =>
{
    beforeEach(() =>
    {
        vi.clearAllMocks();
    });

    it("test case with basic parameters", () =>
    {
        const textureObject = execute(0, 0, 100, 100);
        expect(textureObject.width).toBe(800);
        expect(textureObject.height).toBe(600);
    });

    it("test case with different bounds", () =>
    {
        const textureObject = execute(100, 200, 300, 400);
        expect(textureObject.width).toBe(800);
        expect(textureObject.height).toBe(600);
    });

    it("描画先の大きさが変わったら、前のテクスチャを解放する", async () =>
    {
        const { $context } = await import("../../WebGLUtil");
        const main = $context.$mainAttachmentObject as { "width": number };

        const before = execute(0, 0, 100, 100);
        execute(0, 0, 100, 100);
        expect(releaseTexture).not.toHaveBeenCalled();

        main.width = 400;
        const after = execute(0, 0, 100, 100);
        expect(releaseTexture).toHaveBeenCalledTimes(1);
        expect(releaseTexture).toHaveBeenCalledWith(before);
        expect(after.width).toBe(400);
        main.width = 800;
    });
});
