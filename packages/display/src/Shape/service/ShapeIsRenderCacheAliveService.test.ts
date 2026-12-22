import { execute } from "./ShapeIsRenderCacheAliveService";
import { Shape } from "../../Shape";
import { $cacheStore } from "@next2d/cache";
import { describe, expect, it, afterEach } from "vitest";

describe("ShapeIsRenderCacheAliveService.js test", () =>
{
    afterEach(() =>
    {
        $cacheStore.$maxStoreSize = 0;
        $cacheStore.reset();
    });

    const cachedShape = (unique_key: string): Shape =>
    {
        const shape = new Shape();
        shape.uniqueKey = unique_key;
        shape.$cacheKeyString = "1";
        $cacheStore.set(unique_key, "1", true);
        shape.$cache = $cacheStore.getById(unique_key);
        shape.$cache.set(unique_key, true);
        return shape;
    };

    it("returns false without a cache", () =>
    {
        expect(execute(new Shape())).toBe(false);
    });

    it("returns true while the cache remains", () =>
    {
        expect(execute(cachedShape("9001"))).toBe(true);
    });

    it("returns false after the cache is removed", () =>
    {
        const shape = cachedShape("9002");
        $cacheStore.removeById("9002");
        expect(execute(shape)).toBe(false);
    });

    it("marks the cache as used when the cache size is limited", () =>
    {
        $cacheStore.$maxStoreSize = 2;
        const older = cachedShape("9003");
        cachedShape("9004");

        // 古いほうを使ったことにすると、上限を超えたときに新しいほうが先に消される
        // Once the older one is used, the newer one is evicted first when over the limit
        expect(execute(older)).toBe(true);
        $cacheStore.set("9005", "1", true);
        $cacheStore.evictOverLimit();

        expect($cacheStore.has("9003")).toBe(true);
        expect($cacheStore.has("9004")).toBe(false);
    });
});
