import { execute } from "./BlnedDrawDisplayObjectUseCase";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { Node } from "@next2d/texture-packer";
import * as BlendModule from "../../Blend";
import * as AtlasManagerModule from "../../AtlasManager";
import { renderQueue } from "@next2d/render-queue";
import { $complexBlendQueue, $clearComplexBlendQueue } from "../ComplexBlendQueue";

vi.mock("../../Blend", async (importOriginal) => {
    const mod = await importOriginal<typeof import("../../Blend")>();
    return {
        ...mod,
        $currentBlendMode: "normal",
        $setCurrentBlendMode: vi.fn(),
    };
});

vi.mock("../../AtlasManager", async (importOriginal) => {
    const mod = await importOriginal<typeof import("../../AtlasManager")>();
    return {
        ...mod,
        $currentAtlasIndex: 0,
        $setCurrentAtlasIndex: vi.fn(),
        $setActiveAtlasIndex: vi.fn(),
    };
});

vi.mock("../../Shader/Variants/Blend/service/VariantsBlendInstanceShaderService", () => ({
    execute: vi.fn(() => ({ count: 0 }))
}));
vi.mock("../../WebGLUtil.ts", async (importOriginal) => {
    const mod = await importOriginal<typeof import("../../WebGLUtil.ts")>();
    return {
        ...mod,
        $context: {
            globalCompositeOperation: "normal",
            globalAlpha: 1.0,
            $matrix: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
            currentAttachmentObject: null,
            drawArraysInstanced: vi.fn(),
            bind: vi.fn(),
            save: vi.fn(),
            restore: vi.fn(),
            setTransform: vi.fn(),
            reset: vi.fn()
        },
        $viewportWidth: 800,
        $viewportHeight: 600,
        $getFloat32Array6: vi.fn((...args: number[]) => new Float32Array(args)),
        $RENDER_MAX_SIZE: 4096
    };
});

describe("BlnedDrawDisplayObjectUseCase method test", () => {
    let mockNode: Node;
    let mockColorTransform: Float32Array;
    let mockShaderInstancedManager: any;
    let $context: any;

    beforeEach(async () => {
        const WebGLUtil = await import("../../WebGLUtil");
        $context = WebGLUtil.$context;

        mockNode = {
            index: 0,
            x: 0,
            y: 0,
            w: 100,
            h: 100
        } as Node;

        mockColorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        mockShaderInstancedManager = {
            count: 0
        };

        $context.globalCompositeOperation = "normal";
        $context.globalAlpha = 1.0;
        $context.$matrix = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
        $context.currentAttachmentObject = null;
        $context.drawArraysInstanced = vi.fn();
        $context.bind = vi.fn();
        $context.save = vi.fn();
        $context.restore = vi.fn();
        $context.setTransform = vi.fn();

        // Reset mocked module values
        (BlendModule as any).$currentBlendMode = "normal";
        (AtlasManagerModule as any).$currentAtlasIndex = 0;

        $clearComplexBlendQueue();
        renderQueue.length = 0;
        renderQueue.pushDisplayObjectBuffer = vi.fn();
    });

    it("should handle normal blend mode without switching", () => {
        $context.globalCompositeOperation = "normal";

        execute(mockNode, 0, 0, 100, 100, mockColorTransform);

        expect(renderQueue.pushDisplayObjectBuffer).toHaveBeenCalled();
    });

    it("should handle layer blend mode", () => {
        $context.globalCompositeOperation = "layer";

        execute(mockNode, 0, 0, 100, 100, mockColorTransform);

        expect(renderQueue.pushDisplayObjectBuffer).toHaveBeenCalled();
    });

    it("should handle add blend mode", () => {
        $context.globalCompositeOperation = "add";

        execute(mockNode, 0, 0, 100, 100, mockColorTransform);

        expect(renderQueue.pushDisplayObjectBuffer).toHaveBeenCalled();
    });

    it("should handle screen blend mode", () => {
        $context.globalCompositeOperation = "screen";

        execute(mockNode, 0, 0, 100, 100, mockColorTransform);

        expect(renderQueue.pushDisplayObjectBuffer).toHaveBeenCalled();
    });

    it("should handle alpha blend mode", () => {
        $context.globalCompositeOperation = "alpha";

        execute(mockNode, 0, 0, 100, 100, mockColorTransform);

        expect(renderQueue.pushDisplayObjectBuffer).toHaveBeenCalled();
    });

    it("should handle erase blend mode", () => {
        $context.globalCompositeOperation = "erase";

        execute(mockNode, 0, 0, 100, 100, mockColorTransform);

        expect(renderQueue.pushDisplayObjectBuffer).toHaveBeenCalled();
    });

    it("should handle copy blend mode", () => {
        $context.globalCompositeOperation = "copy";

        execute(mockNode, 0, 0, 100, 100, mockColorTransform);

        expect(renderQueue.pushDisplayObjectBuffer).toHaveBeenCalled();
    });

    it("should switch blend mode when different from current", () => {
        (BlendModule as any).$currentBlendMode = "multiply";
        $context.globalCompositeOperation = "normal";

        execute(mockNode, 0, 0, 100, 100, mockColorTransform);

        expect($context.drawArraysInstanced).toHaveBeenCalled();
    });

    it("should switch atlas index when different from current", () => {
        (AtlasManagerModule as any).$currentAtlasIndex = 1;
        mockNode.index = 0;

        execute(mockNode, 0, 0, 100, 100, mockColorTransform);

        // TEXTURE_2D_ARRAY化により、ページ切替ではバッチを分断(flush)しない
        expect($context.drawArraysInstanced).not.toHaveBeenCalled();

        // indexの更新は維持される
        expect(AtlasManagerModule.$setCurrentAtlasIndex).toHaveBeenCalledWith(0);
        expect(AtlasManagerModule.$setActiveAtlasIndex).toHaveBeenCalledWith(0);

        // インスタンスはバッチに追加される
        expect(renderQueue.pushDisplayObjectBuffer).toHaveBeenCalled();
    });

    it("queues a backdrop-reading blend instead of drawing it immediately", () => {
        $context.globalCompositeOperation = "multiply";
        $context.$matrix = new Float32Array([1, 0, 0, 0, 1, 0, 20, 30, 1]);

        execute(mockNode, 20, 30, 120, 130, mockColorTransform);

        expect($context.drawArraysInstanced).not.toHaveBeenCalled();
        expect(renderQueue.pushDisplayObjectBuffer).not.toHaveBeenCalled();
        expect($complexBlendQueue.length).toBe(1);
        expect($complexBlendQueue[0]).toMatchObject({
            "blendMode": "multiply", "x": 20, "y": 30, "width": 100, "height": 100
        });
        expect([...$complexBlendQueue[0].rect]).toEqual([19, 29, 121, 131]);
    });

    it("does not follow later changes of the matrix", () => {
        $context.globalCompositeOperation = "multiply";
        execute(mockNode, 0, 0, 100, 100, mockColorTransform);
        $context.$matrix[0] = 9;
        expect($complexBlendQueue[0].matrix[0]).toBe(1);
    });

    it("keeps queueing while the blends do not overlap, and flushes once they do", () => {
        $context.globalCompositeOperation = "multiply";
        execute(mockNode, 0, 0, 100, 100, mockColorTransform);
        $context.$matrix = new Float32Array([1, 0, 0, 0, 1, 0, 200, 0, 1]);
        execute(mockNode, 200, 0, 300, 100, mockColorTransform);
        expect($complexBlendQueue.length).toBe(2);
        expect($context.drawArraysInstanced).not.toHaveBeenCalled();

        $context.$matrix = new Float32Array([1, 0, 0, 0, 1, 0, 250, 0, 1]);
        execute(mockNode, 250, 0, 350, 100, mockColorTransform);
        expect($context.drawArraysInstanced).toHaveBeenCalledTimes(1);
    });

    it("flushes when the queue is full", () => {
        $context.globalCompositeOperation = "multiply";
        for (let idx = 0; idx < 64; ++idx) {
            $context.$matrix = new Float32Array([1, 0, 0, 0, 1, 0, idx * 200, 0, 1]);
            execute(mockNode, 0, 0, 100, 100, mockColorTransform);
        }
        expect($context.drawArraysInstanced).not.toHaveBeenCalled();
        $context.$matrix = new Float32Array([1, 0, 0, 0, 1, 0, 64 * 200, 0, 1]);
        execute(mockNode, 0, 0, 100, 100, mockColorTransform);
        expect($context.drawArraysInstanced).toHaveBeenCalledTimes(1);
    });

    it("flushes before a normal instance only when it overlaps a queued blend", () => {
        $context.globalCompositeOperation = "multiply";
        execute(mockNode, 0, 0, 100, 100, mockColorTransform);

        $context.globalCompositeOperation = "normal";
        $context.$matrix = new Float32Array([1, 0, 0, 0, 1, 0, 200, 0, 1]);
        execute(mockNode, 200, 0, 300, 100, mockColorTransform);
        expect($context.drawArraysInstanced).not.toHaveBeenCalled();

        // 負の倍率で左へ伸び、たまっているブレンドに届く
        $context.$matrix = new Float32Array([-1.5, 0, 0, 0, 1, 0, 200, 0, 1]);
        execute(mockNode, 50, 0, 200, 100, mockColorTransform);
        expect($context.drawArraysInstanced).toHaveBeenCalledTimes(1);
    });

    it("should handle color transform with offset values", () => {
        const colorTransformWithOffset = new Float32Array([0.5, 0.5, 0.5, 0.8, 50, 100, 150, 200]);
        $context.globalCompositeOperation = "normal";

        execute(mockNode, 0, 0, 100, 100, colorTransformWithOffset);

        expect(renderQueue.pushDisplayObjectBuffer).toHaveBeenCalled();
    });

    it("centers scaled and rotated content in the area", () => {
        $context.globalCompositeOperation = "multiply";
        $context.$matrix = new Float32Array([2, 0, 0, 0, 2, 0, 50, 60, 1]);
        execute(mockNode, 50, 60, 250, 260, mockColorTransform);
        expect($complexBlendQueue[0]).toMatchObject({ "x": 50, "y": 60, "width": 200, "height": 200 });

        // 90 度の回転: 絵は基準点の左へ伸びる
        $clearComplexBlendQueue();
        $context.$matrix = new Float32Array([0, 1, 0, -1, 0, 0, 300, 0, 1]);
        execute(mockNode, 200, 0, 300, 100, mockColorTransform);
        expect($complexBlendQueue[0]).toMatchObject({ "x": 200, "y": 0, "width": 100, "height": 100 });
    });

    it.each(["normal", "layer", "add", "screen", "alpha", "erase", "copy", "multiply"])(
        "matches a standalone transform for sliced input with an element offset (%s)", mode =>
        {
            const colors = new Float32Array([0.5, -0, 1.25, 0.75, -32, 128, 300, 64]);
            const storage = new Float32Array(40).fill(999);
            const source = storage.subarray(5);
            source.set(colors, 9);
            $context.globalCompositeOperation = mode;
            $context.globalAlpha = 0.375;
            execute(mockNode, 0, 0, 100, 100, colors);
            const expected = mode === "multiply"
                ? $complexBlendQueue[0].color
                : [...vi.mocked(renderQueue.pushDisplayObjectBuffer).mock.calls[0]];
            const subarray = vi.spyOn(source, "subarray");
            execute(mockNode, 0, 0, 100, 100, source, 9);
            const actual = mode === "multiply"
                ? $complexBlendQueue[$complexBlendQueue.length - 1].color
                : vi.mocked(renderQueue.pushDisplayObjectBuffer).mock.calls[1];
            expect(actual).toEqual(expected);
            expect(subarray).not.toHaveBeenCalled();
        }
    );

    it("should handle different node dimensions", () => {
        mockNode.w = 200;
        mockNode.h = 150;
        $context.globalCompositeOperation = "normal";

        execute(mockNode, 0, 0, 200, 150, mockColorTransform);

        expect(renderQueue.pushDisplayObjectBuffer).toHaveBeenCalled();
    });
});
