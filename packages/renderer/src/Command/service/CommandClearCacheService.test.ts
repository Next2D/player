import { execute } from "./CommandClearCacheService";
import { $cacheStore } from "@next2d/cache";
import { $context } from "../../RendererUtil";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../RendererUtil", () => ({ "$context": { "releaseTextureCache": vi.fn() } }));

describe("CommandClearCacheService.js test", () =>
{
    it("すべてのキャッシュの値を解放してから、記録を消す", () =>
    {
        const node    = { "w": 10, "h": 10 };
        const texture = { "resource": {} };
        $cacheStore.set("1", "a", node);
        $cacheStore.set("2", "fTexture", texture);

        const release = vi.mocked($context.releaseTextureCache).mockImplementation(() =>
        {
            expect($cacheStore.has("1")).toBe(true);
        });
        execute();

        expect(release.mock.calls.map((args) => args[0])).toEqual([node, texture]);
        expect($cacheStore.has("1")).toBe(false);
        expect($cacheStore.has("2")).toBe(false);
    });
});
