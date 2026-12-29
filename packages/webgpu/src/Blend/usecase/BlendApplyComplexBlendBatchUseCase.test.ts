import { describe, it, expect, vi, beforeEach } from "vitest";
import type { IAttachmentObject } from "../../interface/IAttachmentObject";
import type { IComplexBlendItem } from "../../interface/IComplexBlendItem";
import { execute as blendGetComplexRectService } from "../service/BlendGetComplexRectService";
import { execute } from "./BlendApplyComplexBlendBatchUseCase";

vi.stubGlobal("GPUTextureUsage", { "TEXTURE_BINDING": 4 });

const pages = [0, 1].map((index) => ({
    "texture": { "resource": { "label": `page${index}` }, "view": { "label": `page${index}` } }
}));
vi.mock("../../AtlasManager", () => ({
    "$getAtlasAttachmentObjectByIndex": (index: number) => pages[index] ?? null
}));

const createItem = (index: number, matrix: number[] = [1, 0, 0, 0, 1, 0, index * 50, 10, 1]): IComplexBlendItem =>
{
    const item = {
        "node": { "index": index % 2, "x": 100, "y": 200, "w": 40, "h": 30 },
        "x_min": 0, "y_min": 0, "x_max": 40, "y_max": 30,
        "color_transform": new Float32Array([1, 1, 1, 1, 255, 0, 0, 0]),
        "matrix": new Float32Array(matrix),
        "blend_mode": "multiply", "global_alpha": 0.5, "rect": new Float32Array(4)
    } as unknown as IComplexBlendItem;
    blendGetComplexRectService(item.node, item.matrix, item.rect);
    return item;
};

describe("BlendApplyComplexBlendBatchUseCase", () =>
{
    const passes: { "viewports": number[][]; "sources": string[]; "draws": number }[] = [];
    const uniforms: number[][] = [];
    const copy = vi.fn();
    const release = vi.fn();
    const create = vi.fn((width: number, height: number) => ({
        width, height, "texture": { "resource": { "label": "temp" }, "view": { "label": "temp" } }
    }));

    const run = (queue: IComplexBlendItem[]): boolean => execute(
        { "createBindGroup": (descriptor: any) => descriptor.entries } as any,
        {
            "copyTextureToTexture": copy,
            "beginRenderPass": () => {
                const pass = { "viewports": [] as number[][], "sources": [] as string[], "draws": 0 };
                passes.push(pass);
                return {
                    "setPipeline": vi.fn(),
                    "setBindGroup": (_: number, entries: any[]) => pass.sources.push(entries[entries.length - 1].resource.label),
                    "setViewport": (...args: number[]) => pass.viewports.push(args.slice(0, 4)),
                    "draw": () => ++pass.draws,
                    "end": vi.fn()
                };
            }
        } as any,
        queue,
        { "width": 800, "height": 600, "texture": { "resource": {}, "view": { "label": "main" } } } as unknown as IAttachmentObject,
        pages[0] as unknown as IAttachmentObject,
        {
            "createTemporaryAttachment": create, "releaseTemporaryAttachment": release,
            "createRenderPassDescriptor": vi.fn(), "flushDeferredColorClear": vi.fn()
        } as any,
        { "createSampler": vi.fn() } as any,
        { "getPipeline": () => ({}), "getBindGroupLayout": () => ({}) } as any,
        { "allocateUniformBinding": (data: Float32Array) => { uniforms.push([...data]); return { "label": "uniform" } } } as any
    );

    beforeEach(() =>
    {
        passes.length = uniforms.length = 0;
        vi.clearAllMocks();
    });

    it("少ないときは、何も描かずに false を返す", () =>
    {
        expect(run(Array.from({ "length": 7 }, (_, index) => createItem(index)))).toBe(false);
        expect(passes.length).toBe(0);
        expect(create).not.toHaveBeenCalled();
    });

    it("まとめられないものを除いて足りないときも、何も描かない", () =>
    {
        const queue = Array.from({ "length": 8 }, (_, index) => createItem(index));
        queue[3] = createItem(3, [1, 0, 0, 0, 1, 0, 900, 10, 1]);
        expect(run(queue)).toBe(false);
        expect(passes.length).toBe(0);
    });

    it("合成と書き戻しを 1 パスずつで行い、アトラスは写さずに直接読む", () =>
    {
        expect(run(Array.from({ "length": 10 }, (_, index) => createItem(index)))).toBe(true);
        expect(copy).not.toHaveBeenCalled();
        expect(passes.map((pass) => pass.draws)).toEqual([10, 10]);
        // ノードごとに、そのノードがあるページから読む
        expect(passes[0].sources.slice(0, 3)).toEqual(["page0", "page1", "page0"]);
        expect(passes[0].viewports[2]).toEqual([100, 10, 40, 30]);
        expect(passes[1].viewports).toEqual(passes[0].viewports);
        expect(release).toHaveBeenCalledTimes(create.mock.calls.length);

        // 左上の画素 (100, 10) は、上下が逆のアトラスの左下 (100, 229) を読む
        const [offsetX, offsetY] = uniforms[2].slice(9, 11);
        expect([offsetX + 100, offsetY - 10]).toEqual([100, 229]);
        expect(uniforms[2].slice(3, 5)).toEqual([0.5, 1]);
    });

    it("はみ出すものは、画面内の部分だけを描く", () =>
    {
        const queue = Array.from({ "length": 8 }, (_, index) => createItem(index + 1));
        queue[0] = createItem(0, [1, 0, 0, 0, 1, 0, -15, -5, 1]);
        queue[1] = createItem(0, [1, 0, 0, 0, 1, 0, 780, 590, 1]);
        expect(run(queue)).toBe(true);
        expect(passes[0].viewports.slice(0, 2)).toEqual([[0, 0, 25, 25], [780, 590, 20, 10]]);
        const [offsetX, offsetY] = uniforms[0].slice(9, 11);
        expect([offsetX + 0, offsetY - 0]).toEqual([115, 224]);
    });

    it("拡大・回転のあるものは、先に 1 パスで変換してから読む", () =>
    {
        const queue = Array.from({ "length": 9 }, (_, index) =>
            createItem(index, index % 3 ? undefined : [0, 1, 0, -1, 0, 0, index * 50 + 40, 10, 1]));
        expect(run(queue)).toBe(true);
        expect(copy).toHaveBeenCalledTimes(3);
        expect(passes.map((pass) => pass.draws)).toEqual([3, 9, 9]);
        expect(passes[1].sources.slice(0, 2)).toEqual(["temp", "page1"]);
        expect(release).toHaveBeenCalledTimes(create.mock.calls.length);
    });
});
