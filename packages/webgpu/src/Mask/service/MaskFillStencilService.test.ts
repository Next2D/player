import { describe, it, expect, vi } from "vitest";
import type { BufferManager } from "../../BufferManager";
import type { PipelineManager } from "../../Shader/PipelineManager";
import { execute } from "./MaskFillStencilService";

describe("MaskFillStencilService", () =>
{
    const setup = (hasPipeline: boolean = true, hasLayout: boolean = true) =>
    {
        const device = { "createBindGroup": vi.fn(() => "bindGroup") };
        const pass = {
            "setPipeline": vi.fn(),
            "setStencilReference": vi.fn(),
            "setVertexBuffer": vi.fn(),
            "setBindGroup": vi.fn(),
            "draw": vi.fn()
        };
        const bufferManager = {
            "acquireVertexBuffer": vi.fn(() => "vertexBuffer"),
            "dynamicUniform": {
                "allocate": vi.fn(() => 512),
                "getBuffer": vi.fn(() => "uniformBuffer")
            }
        };
        const pipelineManager = {
            "getPipeline": vi.fn(() => hasPipeline ? "pipeline" : undefined),
            "getBindGroupLayout": vi.fn(() => hasLayout ? "layout" : undefined)
        };
        const run = (name: string, reference: number): void => execute(
            device as unknown as GPUDevice,
            pass as unknown as GPURenderPassEncoder,
            bufferManager as unknown as BufferManager,
            pipelineManager as unknown as PipelineManager,
            name, reference
        );
        return { device, pass, bufferManager, pipelineManager, run };
    };

    it("指定したパイプラインと参照値で、全画面の矩形を 1 回描く", () =>
    {
        const { pass, pipelineManager, run } = setup();
        run("clip_clear_main_2", 0);

        expect(pipelineManager.getPipeline).toHaveBeenCalledWith("clip_clear_main_2");
        expect(pass.setPipeline).toHaveBeenCalledWith("pipeline");
        expect(pass.setStencilReference).toHaveBeenCalledWith(0);
        expect(pass.draw).toHaveBeenCalledTimes(1);
        expect(pass.draw).toHaveBeenCalledWith(6, 1, 0, 0);
    });

    it("描く前に、確保した uniform の位置を付けて bind group を渡す（無いとフレームごと捨てられる）", () =>
    {
        const { device, pass, run } = setup();
        run("mask_union_merge_3", 4);

        expect(device.createBindGroup).toHaveBeenCalledTimes(1);
        expect(pass.setBindGroup).toHaveBeenCalledWith(0, "bindGroup", [512]);
        expect(pass.setBindGroup.mock.invocationCallOrder[0])
            .toBeLessThan(pass.draw.mock.invocationCallOrder[0]);
    });

    it("頂点は 1 つ 4 要素（位置 + bezier）で、画面の端から端までを覆う", () =>
    {
        const { bufferManager, run } = setup();
        run("clip_clear_main_1", 0);

        const [byteLength, vertices] = bufferManager.acquireVertexBuffer.mock.calls[0] as unknown as [number, Float32Array];
        expect(vertices.length).toBe(6 * 4);
        expect(byteLength).toBe(vertices.byteLength);
        const xs = [0, 1, 2, 3, 4, 5].map((n) => vertices[n * 4]);
        const ys = [0, 1, 2, 3, 4, 5].map((n) => vertices[n * 4 + 1]);
        expect([Math.min(...xs), Math.max(...xs)]).toEqual([-1, 1]);
        expect([Math.min(...ys), Math.max(...ys)]).toEqual([-1, 1]);
    });

    it("パイプラインかレイアウトが無ければ、何も描かず、バッファも取らない", () =>
    {
        for (const { pass, bufferManager, run } of [setup(false, true), setup(true, false)]) {
            run("unknown", 0);
            expect(pass.draw).not.toHaveBeenCalled();
            expect(bufferManager.acquireVertexBuffer).not.toHaveBeenCalled();
        }
    });
});
