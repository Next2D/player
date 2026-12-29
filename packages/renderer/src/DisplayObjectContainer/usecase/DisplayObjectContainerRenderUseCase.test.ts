import { execute } from "./DisplayObjectContainerRenderUseCase";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../RendererUtil", () => ({
    "$context": {
        "drawArraysInstanced": vi.fn(),
        "save": vi.fn(),
        "restore": vi.fn(),
        "beginMask": vi.fn(),
        "endMask": vi.fn(),
        "leaveMask": vi.fn(),
        "setMaskBounds": vi.fn(),
        "containerBeginLayer": vi.fn(),
        "containerEndLayer": vi.fn(),
        "containerBeginAtlasNode": vi.fn(() => ({ "x": 0, "y": 0, "w": 100, "h": 80, "index": 0 })),
        "containerEndAtlasNode": vi.fn(),
        "containerDrawCachedFilter": vi.fn(),
        "renderMaxSize": 4096,
        "removeNode": vi.fn(),
        "setTransform": vi.fn(),
        "drawDisplayObject": vi.fn(),
        "globalAlpha": 1,
        "imageSmoothingEnabled": true,
        "globalCompositeOperation": "normal"
    }
}));

vi.mock("@next2d/cache", () => ({
    "$cacheStore": {
        "get": vi.fn(() => null),
        "set": vi.fn()
    }
}));

vi.mock("../../Shape/usecase/ShapeRenderUseCase", () => ({
    "execute": vi.fn((_rq: Float32Array, index: number) => index)
}));

vi.mock("../../Shape/usecase/ShapeClipRenderUseCase", () => ({
    "execute": vi.fn((_rq: Float32Array, index: number) => index)
}));

vi.mock("../../TextField/usecase/TextFieldRenderUseCase", () => ({
    "execute": vi.fn((_rq: Float32Array, index: number) => index)
}));

vi.mock("../../Video/usecase/VideoRenderUseCase", () => ({
    "execute": vi.fn((_rq: Float32Array, index: number) => index)
}));

vi.mock("./DisplayObjectContainerClipRenderUseCase", () => ({
    "execute": vi.fn((_rq: Float32Array, index: number) => index)
}));

vi.mock("../../DisplayObject/service/DisplayObjectGetBlendModeService", () => ({
    "execute": vi.fn(() => "normal")
}));

describe("DisplayObjectContainerRenderUseCase.js test", () => {

    it("execute test case1 - simple container no layer, no mask, no children", async () =>
    {
        const { $context } = await import("../../RendererUtil");
        vi.mocked($context.containerBeginLayer).mockClear();
        vi.mocked($context.containerEndLayer).mockClear();

        const data: number[] = [];
        // blendMode
        data.push(0);
        // useLayer = false
        data.push(0);
        // useMaskDisplayObject = false
        data.push(0);
        // children length = 0
        data.push(0);

        const renderQueue = new Float32Array(data);
        const result = execute(renderQueue, 0, null);

        expect($context.containerBeginLayer).not.toHaveBeenCalled();
        expect($context.containerEndLayer).not.toHaveBeenCalled();
        expect(result).toBe(data.length);
    });

    it("execute test case2 - container with useLayer and blend only", async () =>
    {
        const { $context } = await import("../../RendererUtil");
        vi.mocked($context.containerBeginLayer).mockClear();
        vi.mocked($context.containerEndLayer).mockClear();

        const data: number[] = [];
        // blendMode
        data.push(0);
        // useLayer = true
        data.push(1);
        // layerWidth, layerHeight
        data.push(800, 600);
        // useFilter = false
        data.push(0);
        // matrix (6)
        data.push(1, 0, 0, 1, 0, 0);
        // colorTransform (8)
        data.push(1, 1, 1, 1, 0, 0, 0, 0);
        // useMaskDisplayObject = false
        data.push(0);
        // children length = 0
        data.push(0);

        const renderQueue = new Float32Array(data);
        const result = execute(renderQueue, 0, null);

        expect($context.containerBeginLayer).toHaveBeenCalledWith(800, 600);
        expect($context.containerEndLayer).toHaveBeenCalledTimes(1);
        expect(result).toBe(data.length);
    });

    it("execute test case3 - container with filter cache hit returns early", async () =>
    {
        const { $context } = await import("../../RendererUtil");
        vi.mocked($context.containerDrawCachedFilter).mockClear();

        const data: number[] = [];
        // blendMode
        data.push(0);
        // useLayer = true
        data.push(1);
        // layerWidth, layerHeight
        data.push(800, 600);
        // useFilter = true
        data.push(1);
        // filterCache = true
        data.push(1);
        // uniqueKey
        data.push(42);
        // filterKey
        data.push(99);
        // filterBounds (4)
        data.push(-10, -10, 110, 110);
        // matrix (6)
        data.push(1, 0, 0, 1, 0, 0);
        // 縮めて作った結果を引き伸ばす倍率
        data.push(2.5);
        // colorTransform (8)
        data.push(1, 1, 1, 1, 0, 0, 0, 0);

        const renderQueue = new Float32Array(data);
        const result = execute(renderQueue, 0, null);

        expect($context.containerDrawCachedFilter).toHaveBeenCalledTimes(1);
        expect(vi.mocked($context.containerDrawCachedFilter).mock.calls[0].at(-1)).toBe(2.5);
        expect(result).toBe(data.length);
    });

    it("execute test case4 - cacheAsBitmap cache hit returns early", async () =>
    {
        const { $context } = await import("../../RendererUtil");
        const { $cacheStore } = await import("@next2d/cache");
        vi.mocked($context.containerBeginLayer).mockClear();
        vi.mocked($context.containerEndLayer).mockClear();
        vi.mocked($context.drawDisplayObject).mockClear();
        vi.mocked($context.setTransform).mockClear();

        // キャッシュされたノードを返すようにモック
        const mockNode = { "x": 0, "y": 0, "w": 100, "h": 80, "index": 0 };
        vi.mocked($cacheStore.get).mockReturnValueOnce(mockNode as any);

        const data: number[] = [];
        // blendMode
        data.push(0);
        // useLayer = true
        data.push(1);
        // layerWidth, layerHeight
        data.push(0, 0);
        // layerType = 2 (cacheAsBitmap)
        data.push(2);
        // cacheHit = true
        data.push(1);
        // uniqueKey (instanceId)
        data.push(10);
        // cacheKey
        data.push(500);
        // filterBounds (4)
        data.push(0, 0, 100, 80);
        // renderScaleX, renderScaleY
        data.push(1, 1);
        // parent matrix a, b, c, d, screenX, screenY
        data.push(1, 0, 0, 1, 30, 40);
        // colorTransform (8)
        data.push(1, 1, 1, 1, 0, 0, 0, 0);

        const renderQueue = new Float32Array(data);
        const result = execute(renderQueue, 0, null);

        // cache hit → drawDisplayObject でアトラスから描画して即return
        expect($context.drawDisplayObject).toHaveBeenCalledTimes(1);
        // matrix/renderScale = 1/1 → setTransform(1, 0, 0, 1, 30, 40)
        expect($context.setTransform).toHaveBeenCalledWith(1, 0, 0, 1, 30, 40);
        // containerBeginLayer/EndLayerは呼ばれない（子要素の描画不要）
        expect($context.containerBeginLayer).not.toHaveBeenCalled();
        expect($context.containerEndLayer).not.toHaveBeenCalled();
        expect(result).toBe(data.length);
    });

    it("execute test case5 - cacheAsBitmap cache miss processes children and caches", async () =>
    {
        const { $context } = await import("../../RendererUtil");
        const { $cacheStore } = await import("@next2d/cache");
        vi.mocked($context.containerBeginLayer).mockClear();
        vi.mocked($context.containerEndLayer).mockClear();
        vi.mocked($context.containerBeginAtlasNode).mockClear();
        vi.mocked($context.containerEndAtlasNode).mockClear();
        vi.mocked($context.drawDisplayObject).mockClear();
        vi.mocked($context.setTransform).mockClear();
        vi.mocked($context.removeNode).mockClear();
        vi.mocked($cacheStore.get).mockReturnValue(null as any);
        vi.mocked($cacheStore.set).mockClear();

        const mockNode = { "x": 0, "y": 0, "w": 100, "h": 80, "index": 0 };
        vi.mocked($context.containerBeginAtlasNode).mockReturnValueOnce(mockNode as any);

        const data: number[] = [];
        // blendMode
        data.push(0);
        // useLayer = true
        data.push(1);
        // layerWidth, layerHeight
        data.push(100, 80);
        // layerType = 2 (cacheAsBitmap)
        data.push(2);
        // cacheHit = false
        data.push(0);
        // uniqueKey (instanceId)
        data.push(10);
        // cacheKey
        data.push(500);
        // filterBounds (4)
        data.push(0, 0, 100, 80);
        // renderScaleX, renderScaleY
        data.push(1, 1);
        // parent matrix a, b, c, d, screenX, screenY
        data.push(1, 0, 0, 1, 30, 40);
        // colorTransform (8)
        data.push(1, 1, 1, 1, 0, 0, 0, 0);
        // paramsLength = 0 (no filter params)
        data.push(0);
        // useMaskDisplayObject = false
        data.push(0);
        // children length = 0
        data.push(0);

        const renderQueue = new Float32Array(data);
        const result = execute(renderQueue, 0, null);

        // cache miss → containerBeginAtlasNode → 子要素描画 → containerEndAtlasNode
        expect($context.containerBeginAtlasNode).toHaveBeenCalledWith(100, 80);
        expect($context.containerEndAtlasNode).toHaveBeenCalledTimes(1);
        // containerBeginLayer/containerEndLayer は呼ばれない（直接アトラス描画）
        expect($context.containerBeginLayer).not.toHaveBeenCalled();
        expect($context.containerEndLayer).not.toHaveBeenCalled();
        // ノードをキャッシュに保存
        expect($cacheStore.set).toHaveBeenCalledWith("10", "bNode", mockNode);
        expect($cacheStore.set).toHaveBeenCalledWith("10", "bKey", "500");
        // アトラスからインスタンス描画
        expect($context.drawDisplayObject).toHaveBeenCalledTimes(1);
        // matrix/renderScale = 1/1 → setTransform(1, 0, 0, 1, 30, 40)
        expect($context.setTransform).toHaveBeenCalledWith(1, 0, 0, 1, 30, 40);
        expect(result).toBe(data.length);
    });

    // 画面外のタイムラインマスク。送り側は、隠れた子にも [placeId, clipDepth, 0] の 3 語を積む

    it.each([1, 0])("cacheAsBitmap は、変換後のキャッシュが収まる大きさを渡して描く (cacheHit=%i)", async (cache_hit) =>
    {
        const { $context } = await import("../../RendererUtil");
        const { $cacheStore } = await import("@next2d/cache");
        vi.mocked($context.drawDisplayObject).mockClear();

        const node = { "x": 0, "y": 0, "w": 100, "h": 80, "index": 0 };
        if (cache_hit) {
            vi.mocked($cacheStore.get).mockReturnValueOnce(node as any);
        } else {
            vi.mocked($context.containerBeginAtlasNode).mockReturnValueOnce(node as any);
        }

        // 90 度回転して 2 倍。フィルターの余白は 0
        const data = [
            0, 1, 100, 80, 2, cache_hit, 10, 500,
            0, 0, 0, 0,
            0.5, 0.5,
            0, 1, -1, 0, 30, 40,
            1, 1, 1, 1, 0, 0, 0, 0
        ];
        if (!cache_hit) {
            data.push(0, 0, 0);
        }

        expect(execute(new Float32Array(data), 0, null)).toBe(data.length);
        expect(vi.mocked($context.drawDisplayObject).mock.calls[0].slice(0, 5)).toEqual([node, 0, 0, 160, 200]);
    });

    it("画面外のタイムラインマスクで隠れた子の語も、残さず読む", () =>
    {
        const queue = new Float32Array([
            0, 0, 0,    // blendMode, useLayer, useMask
            3,          // 子の数
            1, 2, 0,    // 画面外のマスク (clipDepth=2)
            2, 0, 0,    // マスクで隠れた子
            3, 0, 0     // マスクの範囲外の、描かない子
        ]);

        expect(execute(queue, 0, null)).toBe(queue.length);
    });

    it("始めていないマスクは、終了しない", async () =>
    {
        const { $context } = await import("../../RendererUtil");
        vi.mocked($context.beginMask).mockClear();
        vi.mocked($context.leaveMask).mockClear();

        execute(new Float32Array([
            0, 0, 0,    // blendMode, useLayer, useMask
            1,          // 子の数
            1, 2, 0     // 画面外のマスク (最後の子まで続く)
        ]), 0, null);

        expect($context.beginMask).not.toHaveBeenCalled();
        expect($context.leaveMask).not.toHaveBeenCalled();
    });

    it("入れ物のマスクとタイムラインのマスクが最後まで重なっていれば、両方を終える", async () =>
    {
        const { $context } = await import("../../RendererUtil");
        vi.mocked($context.beginMask).mockClear();
        vi.mocked($context.leaveMask).mockClear();

        const queue = new Float32Array([
            0, 0,                   // blendMode, useLayer
            1, 0, 0, 10, 10, 1,     // 入れ物のマスク (範囲, 種別 shape)
            1,                      // 子の数
            1, 2, 1, 0, 0, 10, 10, 1 // タイムラインのマスク (最後の子まで続く)
        ]);
        expect(execute(queue, 0, null)).toBe(queue.length);
        expect($context.beginMask).toHaveBeenCalledTimes(2);
        expect($context.leaveMask).toHaveBeenCalledTimes(2);
    });

    it("cacheAsBitmap の領域を確保できなくても、中身を最後まで読み、捨てる描画先で描いて続ける", async () =>
    {
        const { $context } = await import("../../RendererUtil");
        const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
        vi.mocked($context.containerBeginAtlasNode).mockImplementationOnce(() => { throw new RangeError("too large") });
        vi.mocked($context.containerBeginLayer).mockClear();
        vi.mocked($context.containerEndLayer).mockClear();
        vi.mocked($context.containerEndAtlasNode).mockClear();
        vi.mocked($context.drawDisplayObject).mockClear();

        const queue = new Float32Array([
            0, 1, 9000, 100, 2,             // blendMode, useLayer, 大きさ, cacheAsBitmap
            0, 5, 6,                        // cacheHit, uniqueKey, filterKey
            0, 0, 9000, 100, 1, 1,          // 範囲, renderScale
            1, 0, 0, 1, 0, 0,               // matrix
            1, 1, 1, 1, 0, 0, 0, 0,         // colorTransform
            0,                              // フィルターの長さ
            0, 1, 1, 0, 0                   // マスク無し, 子 1 つ (描かない)
        ]);
        expect(execute(queue, 0, null)).toBe(queue.length);
        expect($context.containerBeginLayer).toHaveBeenCalledTimes(1);
        expect($context.containerEndLayer).toHaveBeenCalledTimes(1);
        expect($context.containerEndAtlasNode).not.toHaveBeenCalled();
        expect($context.drawDisplayObject).not.toHaveBeenCalled();
        error.mockRestore();
    });
});
