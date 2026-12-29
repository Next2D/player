import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderQueue, $beginInstanceRecording, $endInstanceRecording } from "@next2d/render-queue";
import {
    addDisplayObjectToInstanceArray,
    clearComplexBlendQueue,
    getComplexBlendQueue,
    getInstancedShaderManager
} from "./BlendInstancedManager";

const { drawArraysInstanced } = vi.hoisted(() => ({ "drawArraysInstanced": vi.fn() }));
vi.mock("../WebGPUUtil", () => ({ "$context": { drawArraysInstanced } }));

const add = (blend_mode: string, x: number, y: number = 0, page: number = 0, scale: number = 1): void =>
{
    addDisplayObjectToInstanceArray(
        { "index": page, "x": 0, "y": 0, "w": 20, "h": 20 } as any,
        0, 0, 20 * Math.abs(scale), 20, new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]),
        new Float32Array([scale, 0, 0, 0, 1, 0, x, y, 1]), blend_mode, 800, 600, 4096, 1
    );
};

const state = (): number[] => [
    getInstancedShaderManager().count, getComplexBlendQueue().length, drawArraysInstanced.mock.calls.length
];

describe("ブレンドが混ざるときのまとめ方", () =>
{
    beforeEach(() =>
    {
        // 前の試験の状態を残さない
        clearComplexBlendQueue();
        getInstancedShaderManager().clear();
        add("normal", 0);
        clearComplexBlendQueue();
        getInstancedShaderManager().clear();
        drawArraysInstanced.mockReset();
        drawArraysInstanced.mockImplementation(() => {
            getInstancedShaderManager().clear();
            clearComplexBlendQueue();
        });
    });

    it("重ならないあいだは、交互に来ても途中で描き出さない", () =>
    {
        for (let idx = 0; idx < 10; ++idx) {
            add(idx % 2 ? "multiply" : "normal", idx * 30);
        }
        expect(state()).toEqual([5, 5, 0]);
    });

    it("たまっているブレンドに重なるものが来たら、先に描き出す", () =>
    {
        add("multiply", 100);
        add("normal", 110);
        expect(state()).toEqual([1, 0, 1]);
        add("multiply", 300);
        add("overlay", 310, 10);
        expect(state()).toEqual([0, 1, 2]);
    });

    it("普通の図形に重なるブレンドは、描き出さずにためる", () =>
    {
        add("normal", 100);
        add("multiply", 110);
        expect(state()).toEqual([1, 1, 0]);
    });

    it("左右反転でも、実際に描く範囲で調べる", () =>
    {
        add("multiply", 100, 0, 0, -1);
        add("normal", 105);
        expect(state()).toEqual([1, 1, 0]);
        add("normal", 85);
        expect(state()).toEqual([1, 0, 1]);
    });

    it("別のページやブレンドのバッチに変わるときは、描き出す", () =>
    {
        add("normal", 0);
        add("multiply", 100);
        add("add", 200);
        expect(state()).toEqual([1, 0, 1]);
    });

    it("ためるのは 64 個まで", () =>
    {
        for (let idx = 0; idx < 65; ++idx) {
            add("multiply", idx * 30);
        }
        expect(state()).toEqual([0, 1, 1]);
    });

    it("ブレンドが挟まったら、インスタンスの写し取りを止める", () =>
    {
        renderQueue.offset = 0;
        $beginInstanceRecording();
        add("normal", 0);
        add("multiply", 100);
        expect($endInstanceRecording()).toBe(null);
    });
});
