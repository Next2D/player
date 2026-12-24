import { describe, expect, it, vi } from "vitest";
import { $cacheIdRegistry } from "@next2d/cache";
import { Graphics } from "./Graphics";
import { Sprite } from "./Sprite";
import { ShapeBatch } from "./ShapeBatch";

describe("ShapeBatch.js test", () =>
{
    it("has the ShapeBatch flag only", () =>
    {
        const batch = new ShapeBatch();
        expect(batch.isShapeBatch).toBe(true);
        expect(batch.isShape).toBe(false);
        expect(batch.isContainerEnabled).toBe(false);
        expect(new Sprite().isShapeBatch).toBe(false);
    });

    it("grows the instance arrays and keeps their values", () =>
    {
        const batch = new ShapeBatch();
        const source = batch.addSource(new Graphics(), 2, 3);
        expect(batch.$sources[source].resolutionX).toBe(2);
        expect(batch.$sources[source].resolutionY).toBe(3);
        for (let idx = 0; idx < 20; ++idx) {
            expect(batch.addInstance(source)).toBe(idx);
            batch.setMatrix(idx, 1, 0, 0, 1, idx, -idx);
        }
        expect(batch.numInstances).toBe(20);
        expect(batch.matrices.length).toBeGreaterThanOrEqual(120);
        expect(batch.matrices[19 * 6 + 4]).toBe(19);
        expect(batch.matrices[3 * 6 + 5]).toBe(-3);
        expect(batch.$visibles[19]).toBe(1);
    });

    it("ignores out-of-range instances", () =>
    {
        const batch = new ShapeBatch();
        batch.addInstance(batch.addSource(new Graphics()));
        batch.setMatrix(5, 2, 0, 0, 2, 0, 0);
        batch.setVisible(-1, false);
        expect(Array.from(batch.matrices.subarray(0, 6))).toEqual([1, 0, 0, 1, 0, 0]);
    });

    it("marks itself and its parent changed", () =>
    {
        const sprite = new Sprite();
        const batch = new ShapeBatch();
        batch.addInstance(batch.addSource(new Graphics()));
        sprite.addChild(batch);
        sprite.changed = false;
        batch.changed = false;
        batch.$renderRecordValid = true;

        batch.setMatrix(0, 1, 0, 0, 1, 1, 1);
        expect(batch.changed).toBe(true);
        expect(sprite.changed).toBe(true);
        expect(batch.$renderRecordValid).toBe(false);

        // 変わらない表示の切り替えは印を付けない
        // Setting the same visibility does not mark a change
        batch.changed = false;
        batch.setVisible(0, true);
        expect(batch.changed).toBe(false);
    });

    it("releases the cache IDs on clear", () =>
    {
        const batch = new ShapeBatch();
        batch.addSource(new Graphics());
        batch.addSource(new Graphics());
        const owners = batch.$sources.map((source) => source.owner);
        const release = vi.spyOn($cacheIdRegistry, "release");
        batch.clear();
        expect(release).toHaveBeenCalledWith(owners[0]);
        expect(release).toHaveBeenCalledWith(owners[1]);
        expect(batch.$sources.length).toBe(0);
        expect(batch.numInstances).toBe(0);
        release.mockRestore();
    });

    it("changes the resolution only when it differs", () =>
    {
        const batch = new ShapeBatch();
        const source = batch.addSource(new Graphics(), 1);
        batch.changed = false;
        batch.setSourceResolution(source, 1);
        expect(batch.changed).toBe(false);
        batch.setSourceResolution(source, 2);
        expect(batch.changed).toBe(true);
        expect(batch.$sources[source].resolutionX).toBe(2);
        expect(batch.$sources[source].resolutionY).toBe(2);
    });
});
