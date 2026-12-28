import { execute } from "./ContextApplyFilterUseCase";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { Node } from "@next2d/texture-packer";
import { $cacheStore } from "@next2d/cache";
import { execute as frameBufferManagerGetTextureFromNodeUseCase } from "../../FrameBufferManager/usecase/FrameBufferManagerGetTextureFromNodeUseCase";
import type { IBlendMode } from "../../interface/IBlendMode";

vi.mock("../../FrameBufferManager/usecase/FrameBufferManagerGetTextureFromNodeUseCase", () => ({
    execute: vi.fn(() => ({ width: 100, height: 100 }))
}));
vi.mock("../../TextureManager/usecase/TextureManagerReleaseTextureObjectUseCase", () => ({
    execute: vi.fn()
}));
vi.mock("../../FrameBufferManager/usecase/FrameBufferManagerGetAttachmentObjectUseCase", () => ({
    execute: vi.fn(() => ({ texture: { width: 100, height: 100 } }))
}));
vi.mock("../../TextureManager/usecase/TextureManagerBind0UseCase", () => ({
    execute: vi.fn()
}));
vi.mock("../../Shader/Variants/Blend/service/VariantsBlendMatrixTextureShaderService", () => ({
    execute: vi.fn(() => ({}))
}));
vi.mock("../../Shader/ShaderManager/service/ShaderManagerSetMatrixTextureUniformService", () => ({
    execute: vi.fn()
}));
vi.mock("../../Shader/ShaderManager/usecase/ShaderManagerDrawTextureUseCase", () => ({
    execute: vi.fn()
}));
vi.mock("../../FrameBufferManager/usecase/FrameBufferManagerReleaseAttachmentObjectUseCase", () => ({
    execute: vi.fn()
}));
vi.mock("../../Blend/usecase/BlendDrawFilterToMainUseCase", () => ({
    execute: vi.fn()
}));
vi.mock("@next2d/cache", () => ({
    $cacheStore: {
        generateFilterKeys: vi.fn(() => "filterKey"),
        get: vi.fn(() => null),
        set: vi.fn()
    }
}));
vi.mock("../../Filter", () => ({
    $offset: { x: 0, y: 0 }
}));

vi.mock("../../WebGLUtil.ts", async (importOriginal) => {
    const mod = await importOriginal<typeof import("../../WebGLUtil.ts")>();
    return {
        ...mod,
        $context: {
            currentAttachmentObject: null,
            bind: vi.fn(),
            reset: vi.fn(),
            setTransform: vi.fn(),
            save: vi.fn(),
            restore: vi.fn(),
            globalCompositeOperation: "normal"
        },
        $getFloat32Array6: vi.fn((...args: number[]) => new Float32Array(args)),
        $devicePixelRatio: 1,
        $multiplyMatrices: vi.fn(() => new Float32Array([1, 0, 0, 1, 0, 0])),
        $poolFloat32Array6: vi.fn()
    };
});

describe("ContextApplyFilterUseCase.js method test", () =>
{
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("test case - should execute filter application", () =>
    {
        const mockNode: Node = {
            x: 0,
            y: 0,
            w: 100,
            h: 100,
            children: [],
            characterId: 1
        } as Node;

        const uniqueKey = "test-key";
        const updated = false;
        const width = 100;
        const height = 100;
        const isBitmap = false;
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        const blendMode: IBlendMode = "normal";
        const bounds = new Float32Array([0, 0, 100, 100]);
        const params = new Float32Array([]);

        expect(() => {
            execute(
                mockNode,
                uniqueKey,
                updated,
                width,
                height,
                isBitmap,
                matrix,
                colorTransform,
                blendMode,
                bounds,
                params
            );
        }).not.toThrow();
    });

    it("test case - 前回のフィルター結果は、更新も描き直しも無いときだけ使い回す", () =>
    {
        const node = { "x": 0, "y": 0, "w": 100, "h": 100, "drawId": 3 } as Node;
        const store = new Map<string, unknown>([
            ["fKey", "filterKey"], ["fTexture", { "width": 100, "height": 100 }], ["fDrawId", 3],
            ["offsetX", 0], ["offsetY", 0]
        ]);
        vi.mocked($cacheStore.get).mockImplementation((_id: string, key: string) => store.get(key) ?? null);

        const apply = (updated: boolean): number => {
            vi.mocked(frameBufferManagerGetTextureFromNodeUseCase).mockClear();
            execute(
                node, "test-key", updated, 100, 100, false,
                new Float32Array([1, 0, 0, 1, 0, 0]), new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
                "normal", new Float32Array([0, 0, 100, 100]), new Float32Array([])
            );
            return vi.mocked(frameBufferManagerGetTextureFromNodeUseCase).mock.calls.length;
        };

        expect(apply(false)).toBe(0);
        expect(apply(true)).toBe(1);
        node.drawId = 4;
        expect(apply(false)).toBe(1);
        expect($cacheStore.set).toHaveBeenLastCalledWith("test-key", "offsetY", 0);
        expect($cacheStore.set).toHaveBeenCalledWith("test-key", "fDrawId", 4);

        vi.mocked($cacheStore.get).mockImplementation(() => null);
    });
});
