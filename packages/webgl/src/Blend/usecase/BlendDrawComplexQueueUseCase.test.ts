import { execute } from "./BlendDrawComplexQueueUseCase";
import { execute as clearArraysInstanced } from "./BlnedClearArraysInstancedUseCase";
import { $complexBlendQueue, $clearComplexBlendQueue, $pushComplexBlendQueue } from "../ComplexBlendQueue";
import { execute as getMainTexture } from "../../TextureManager/usecase/TextureManagerGetMainTextureFromBoundsUseCase";
import { execute as copyRegion } from "../../FrameBufferManager/usecase/FrameBufferManagerCopyTextureRegionUseCase";
import { execute as transfer } from "../../FrameBufferManager/usecase/FrameBufferManagerTransferTextureFromRectUseCase";
import { execute as release } from "../../FrameBufferManager/usecase/FrameBufferManagerReleaseAttachmentObjectUseCase";
import { $context } from "../../WebGLUtil";
import type { IBlendMode } from "../../interface/IBlendMode";
import type { Node } from "@next2d/texture-packer";
import { beforeEach, describe, expect, it, vi } from "vitest";

const log = vi.hoisted((): string[] => []);
const main = vi.hoisted(() => ({ "name": "main", "width": 400, "height": 300 }));
const current = vi.hoisted(() => ({ "name": "current" }));

vi.mock("../../WebGLUtil.ts", async (importOriginal) => ({
    ...await importOriginal<typeof import("../../WebGLUtil.ts")>(),
    "$context": {
        "$mainAttachmentObject": main,
        "currentAttachmentObject": current,
        "bind": vi.fn((target: { name: string }) => { log.push(`bind:${target.name}`) }),
        "save": vi.fn(),
        "restore": vi.fn(),
        "setTransform": vi.fn()
    }
}));
vi.mock("../service/BlendResetService", () => ({ "execute": vi.fn() }));
vi.mock("../../Shader/Variants/Blend/service/VariantsBlendInstanceShaderService", () => ({
    "execute": vi.fn(() => ({ "clear": vi.fn() }))
}));
vi.mock("../../Shader/Variants/Blend/service/VariantsBlendDrawShaderService", () => ({ "execute": vi.fn(() => ({})) }));
vi.mock("../../Shader/Variants/Blend/service/VariantsBlendMatrixTextureShaderService", () => ({ "execute": vi.fn(() => ({})) }));
vi.mock("../../Shader/ShaderManager/service/ShaderManagerSetMatrixTextureUniformService", () => ({ "execute": vi.fn() }));
vi.mock("../../Shader/ShaderManager/service/ShaderManagerSetBlendWithColorTransformUniformService", () => ({ "execute": vi.fn() }));
vi.mock("../../Shader/ShaderManager/usecase/ShaderManagerDrawTextureUseCase", () => ({ "execute": vi.fn() }));
vi.mock("../../FrameBufferManager/usecase/FrameBufferManagerGetTextureFromNodeUseCase", () => ({
    "execute": vi.fn(() => ({ "width": 10, "height": 10 }))
}));
vi.mock("../../FrameBufferManager/usecase/FrameBufferManagerCopyTextureRegionUseCase", () => ({ "execute": vi.fn(() => ({})) }));
vi.mock("../../FrameBufferManager/usecase/FrameBufferManagerGetAttachmentObjectUseCase", () => ({
    "execute": vi.fn(() => ({ "name": "work", "texture": {} }))
}));
vi.mock("../../FrameBufferManager/usecase/FrameBufferManagerReleaseAttachmentObjectUseCase", () => ({ "execute": vi.fn() }));
vi.mock("../../FrameBufferManager/usecase/FrameBufferManagerTransferTextureFromRectUseCase", () => ({
    "execute": vi.fn(() => { log.push("transfer") })
}));
vi.mock("../../TextureManager/usecase/TextureManagerGetMainTextureFromBoundsUseCase", () => ({ "execute": vi.fn(() => ({})) }));
vi.mock("../../TextureManager/usecase/TextureManagerReleaseTextureObjectUseCase", () => ({ "execute": vi.fn() }));
vi.mock("../../TextureManager/usecase/TextureManagerBind0UseCase", () => ({ "execute": vi.fn() }));
vi.mock("../../TextureManager/usecase/TextureManagerBind01UseCase", () => ({ "execute": vi.fn() }));

const push = (x: number, y: number): void =>
{
    $pushComplexBlendQueue({
        "node": { "w": 10, "h": 10 } as Node,
        "blendMode": "multiply" as IBlendMode,
        "matrix": new Float32Array([1, 0, 0, 0, 1, 0, x, y, 1]),
        "color": new Float32Array([1, 1, 1, 1, 0, 0, 0]),
        x, y, "width": 10, "height": 10,
        "rect": new Float32Array([x - 1, y - 1, x + 11, y + 11])
    });
};

describe("BlendDrawComplexQueueUseCase.js method test", () =>
{
    beforeEach(() =>
    {
        $clearComplexBlendQueue();
        vi.clearAllMocks();
        log.length = 0;
    });

    it("does nothing when the queue is empty", () =>
    {
        execute();
        expect($context.save).not.toHaveBeenCalled();
        expect(getMainTexture).not.toHaveBeenCalled();
    });

    it("reads the backdrop once and writes everything back after one switch to main", () =>
    {
        push(20, 30);
        push(100, 30);
        push(20, 130);
        execute();

        expect(getMainTexture).toHaveBeenCalledTimes(1);
        expect(getMainTexture).toHaveBeenCalledWith(19, 29, 92, 112);
        expect(copyRegion).toHaveBeenCalledTimes(3);
        expect(log).toEqual([
            "bind:work", "bind:work", "bind:work",
            "bind:main", "transfer", "transfer", "transfer",
            "bind:current"
        ]);
        expect(transfer).toHaveBeenCalledTimes(3);
        expect(release).toHaveBeenCalledTimes(3);
        expect($complexBlendQueue.length).toBe(0);
    });

    it("limits the backdrop to the destination", () =>
    {
        push(-5, 295);
        execute();
        expect(getMainTexture).toHaveBeenCalledWith(0, 294, 6, 6);
    });

    it("skips drawing outside the destination, but still empties the queue", () =>
    {
        push(500, 30);
        execute();
        expect(getMainTexture).not.toHaveBeenCalled();
        expect($complexBlendQueue.length).toBe(0);
    });

    it("is emptied together with the instances on resize or recovery", () =>
    {
        push(20, 30);
        clearArraysInstanced();
        expect($complexBlendQueue.length).toBe(0);
    });
});
