import { execute } from "./ContextContainerEndAtlasNodeUseCase";
import { describe, expect, it, vi, beforeEach } from "vitest";

const calls: string[] = [];
let activeIndex = 0;
const pages = [
    { "width": 2048, "height": 2048, "label": "page0" },
    { "width": 2048, "height": 2048, "label": "page1" },
    { "width": 2048, "height": 2048, "label": "page2" }
];

vi.mock("../../WebGLUtil", () => ({
    "$context": {
        "drawArraysInstanced": vi.fn(),
        "$mainAttachmentObject": null,
        "bind": vi.fn((attachment: { label: string }) => { calls.push(`bind:${attachment.label}`) }),
        "beginNodeRendering": vi.fn(() => { calls.push("begin") }),
        "endNodeRendering": vi.fn(),
        "setTransform": vi.fn()
    }
}));

vi.mock("../../AtlasManager", () => ({
    "$getAtlasAttachmentObject": vi.fn(() => pages[activeIndex]),
    "$setActiveAtlasIndex": vi.fn((index: number) => { activeIndex = index })
}));

vi.mock("./ContextContainerBeginLayerUseCase", () => ({
    "$containerLayerStack": [] as unknown[]
}));

vi.mock("../../FrameBufferManager/usecase/FrameBufferManagerReleaseAttachmentObjectUseCase", () => ({
    "execute": vi.fn()
}));
vi.mock("../../Shader/Variants/Blend/service/VariantsBlendMatrixTextureShaderService", () => ({
    "execute": vi.fn(() => ({}))
}));
vi.mock("../../Shader/ShaderManager/service/ShaderManagerSetMatrixTextureWithColorTransformUniformService", () => ({
    "execute": vi.fn()
}));
vi.mock("../../TextureManager/usecase/TextureManagerBind0UseCase", () => ({
    "execute": vi.fn()
}));
vi.mock("../../Shader/ShaderManager/usecase/ShaderManagerDrawTextureUseCase", () => ({
    "execute": vi.fn()
}));
vi.mock("../../TextureManager/usecase/TextureManagerReleaseTextureObjectUseCase", () => ({
    "execute": vi.fn()
}));
vi.mock("../../Blend/usecase/BlendOperationUseCase", () => ({
    "execute": vi.fn()
}));

describe("ContextContainerEndAtlasNodeUseCase.js test", () => {

    beforeEach(async () =>
    {
        calls.length = 0;
        const { $context } = await import("../../WebGLUtil");
        const { $containerLayerStack } = await import("./ContextContainerBeginLayerUseCase");
        $containerLayerStack.length = 0;
        $containerLayerStack.push({ "width": 1280, "height": 720, "label": "main" });
        $context.$mainAttachmentObject = {
            "width": 64, "height": 64, "label": "temp",
            "texture": { "width": 64, "height": 64 }
        } as any;
    });

    it("execute test case1 - copies into the page the node belongs to, even if another page became active", () =>
    {
        // コンテナのノードはページ 2 に確保されたが、子の描画中にページ 1 が選ばれた状態
        activeIndex = 1;
        const node = { "index": 2, "x": 168, "y": 338, "w": 47, "h": 63 } as any;

        execute(node);

        expect(activeIndex).toBe(2);
        expect(calls.indexOf("bind:page2")).toBeGreaterThanOrEqual(0);
        expect(calls).not.toContain("bind:page1");
        expect(calls.indexOf("bind:page2")).toBeLessThan(calls.indexOf("begin"));
    });

    it("execute test case2 - keeps working when the node is on the active page", () =>
    {
        activeIndex = 0;
        const node = { "index": 0, "x": 0, "y": 0, "w": 32, "h": 32 } as any;

        execute(node);

        expect(activeIndex).toBe(0);
        expect(calls[0]).toBe("bind:page0");
    });

    it("execute test case3 - restores the main attachment afterwards", async () =>
    {
        const { $context } = await import("../../WebGLUtil");
        activeIndex = 1;
        const node = { "index": 2, "x": 0, "y": 0, "w": 32, "h": 32 } as any;

        execute(node);

        expect(($context.$mainAttachmentObject as any).label).toBe("main");
        expect(calls[calls.length - 1]).toBe("bind:main");
    });
});
