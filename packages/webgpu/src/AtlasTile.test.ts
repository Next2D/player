import type { Node } from "@next2d/texture-packer";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    $openAtlasTile,
    $placeAtlasNode,
    $flushAtlasTile,
    $endAtlasTileFrame,
    $resetAtlasTiles
} from "./AtlasTile";

const createTexture = vi.fn(() => ({ "createView": vi.fn(() => ({})), "destroy": vi.fn() }));
const device = { createTexture } as unknown as GPUDevice;
const atlas = {} as GPUTexture;
const node = (x: number, y: number, w: number, h: number): Node => ({ x, y, w, h }) as unknown as Node;
const place = (target: Node): { "x": number; "y": number } | null =>
{
    const slot = $placeAtlasNode(atlas, 4096, 4096, target);
    return slot ? { ...slot } : null;
};

describe("AtlasTile", () =>
{
    beforeEach(() =>
    {
        vi.stubGlobal("GPUTextureUsage", { "RENDER_ATTACHMENT": 16, "COPY_SRC": 1 });
        $resetAtlasTiles();
        createTexture.mockClear();
    });

    it("小さいノードには 512 の作業面を使い、同じ大きさなら使い回す", () =>
    {
        const tile = $openAtlasTile(device, node(0, 0, 40, 40), 4096);
        expect(tile.size).toBe(512);
        expect($openAtlasTile(device, node(0, 0, 100, 10), 4096)).toBe(tile);
        // MSAA の色、ステンシル、解決先
        expect(createTexture).toHaveBeenCalledTimes(3);
    });

    it.each([[511, 512], [512, 1024], [2048, 4096], [4096, 4096]])(
        "余白 1px を含めて入る大きさを選び、アトラスは超えない (%s → %s)", (side, size) =>
    {
        expect($openAtlasTile(device, node(0, 0, side, 10), 4096).size).toBe(size);
        expect(place(node(0, 0, side, 10))).toEqual({ "x": 0, "y": 0 });
    });

    it("重ならないように並べ、余白 1px を含む範囲をアトラスへ写す", () =>
    {
        const tile = $openAtlasTile(device, node(0, 0, 300, 20), 4096);
        expect(place(node(1000, 2000, 300, 20))).toEqual({ "x": 0, "y": 0 });
        expect(place(node(10, 20, 100, 50))).toEqual({ "x": 302, "y": 0 });
        // 横に入らないので、いちばん高いノードの下へ
        expect(place(node(30, 40, 200, 10))).toEqual({ "x": 0, "y": 52 });

        const copyTextureToTexture = vi.fn();
        const encoder = { copyTextureToTexture } as unknown as GPUCommandEncoder;
        $flushAtlasTile(encoder, tile);
        expect(copyTextureToTexture.mock.calls).toEqual([
            [{ "texture": tile.resolved, "origin": { "x": 0, "y": 0 } }, { "texture": atlas, "origin": { "x": 1000, "y": 2000 } }, { "width": 301, "height": 21 }],
            [{ "texture": tile.resolved, "origin": { "x": 302, "y": 0 } }, { "texture": atlas, "origin": { "x": 10, "y": 20 } }, { "width": 101, "height": 51 }],
            [{ "texture": tile.resolved, "origin": { "x": 0, "y": 52 } }, { "texture": atlas, "origin": { "x": 30, "y": 40 } }, { "width": 201, "height": 11 }]
        ]);

        // 写し終えた分は、もう一度写さない
        $flushAtlasTile(encoder, tile);
        expect(copyTextureToTexture).toHaveBeenCalledTimes(3);
    });

    it("曲線の縁が変わらないように、位置の偶数・奇数をアトラスでの位置に揃える", () =>
    {
        $openAtlasTile(device, node(11, 21, 10, 10), 4096);
        for (const target of [node(11, 21, 10, 10), node(40, 7, 13, 9), node(41, 8, 300, 5), node(3, 3, 300, 40), node(8, 9, 20, 20)]) {
            const slot = place(target)!;
            expect((slot.x ^ target.x) & 1).toBe(0);
            expect((slot.y ^ target.y) & 1).toBe(0);
        }
    });

    it("奇数の位置に揃えると入らないノードには、1 段大きい作業面を使う", () =>
    {
        const target = node(1, 1, 511, 511);
        expect($openAtlasTile(device, target, 4096).size).toBe(1024);
        expect(place(target)).toEqual({ "x": 1, "y": 1 });
    });

    it("アトラスの端では、余白をはみ出して写さない", () =>
    {
        const tile = $openAtlasTile(device, node(0, 0, 96, 46), 4096);
        place(node(4000, 4050, 96, 46));
        const copyTextureToTexture = vi.fn();
        $flushAtlasTile({ copyTextureToTexture } as unknown as GPUCommandEncoder, tile);
        expect(copyTextureToTexture.mock.calls[0][2]).toEqual({ "width": 96, "height": 46 });
    });

    it("入りきらないと null を返して次から広げ、使わなくなると 1 段ずつ戻す", () =>
    {
        const target = node(0, 0, 400, 400);
        $openAtlasTile(device, target, 4096);
        expect(place(target)).not.toBeNull();
        expect(place(target)).toBeNull();
        expect($openAtlasTile(device, target, 4096).size).toBe(1024);

        // 分けて描いたフレームでは縮めない
        $endAtlasTileFrame();
        expect($openAtlasTile(device, node(0, 0, 10, 10), 4096).size).toBe(1024);

        place(node(0, 0, 10, 10));
        $endAtlasTileFrame();
        expect($openAtlasTile(device, node(0, 0, 10, 10), 4096).size).toBe(512);
    });

    it("何も描かないフレームでは大きさを変えず、2048 より広げない", () =>
    {
        const target = node(0, 0, 500, 500);
        for (let idx = 0; idx < 5; ++idx) {
            $openAtlasTile(device, target, 4096);
            while (place(target)) { /* 埋める */ }
        }
        $endAtlasTileFrame();
        $endAtlasTileFrame();
        expect($openAtlasTile(device, target, 4096).size).toBe(2048);
    });

    it("リセットすると、作業面を破棄して作り直す", () =>
    {
        const tile = $openAtlasTile(device, node(0, 0, 10, 10), 4096);
        $resetAtlasTiles();
        expect(tile.color.destroy).toHaveBeenCalledTimes(1);
        expect(tile.stencil.destroy).toHaveBeenCalledTimes(1);
        expect(tile.resolved.destroy).toHaveBeenCalledTimes(1);
        expect($openAtlasTile(device, node(0, 0, 10, 10), 4096)).not.toBe(tile);
    });
});
