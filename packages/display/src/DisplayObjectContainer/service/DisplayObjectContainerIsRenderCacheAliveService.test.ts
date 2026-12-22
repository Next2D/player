import { execute } from "./DisplayObjectContainerIsRenderCacheAliveService";
import { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { Shape } from "../../Shape";
import { $cacheStore } from "@next2d/cache";
import { describe, expect, it, afterEach } from "vitest";

describe("DisplayObjectContainerIsRenderCacheAliveService.js test", () =>
{
    afterEach(() =>
    {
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

    it("returns false before a record is stored", () =>
    {
        expect(execute(new DisplayObjectContainer())).toBe(false);
    });

    it("returns true for a record without Shapes", () =>
    {
        const container = new DisplayObjectContainer();
        container.$renderRecordShapes = [];
        expect(execute(container)).toBe(true);
    });

    it("returns true while every cache remains, and false once one is removed", () =>
    {
        const container = new DisplayObjectContainer();
        container.$renderRecordShapes = [cachedShape("9101"), cachedShape("9102")];
        expect(execute(container)).toBe(true);

        $cacheStore.removeById("9102");
        expect(execute(container)).toBe(false);
    });
});
