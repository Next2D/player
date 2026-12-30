import { execute } from "./AtlasManagerCreateNodeService";
import { $activeAtlasIndex, $setActiveAtlasIndex } from "../../AtlasManager";
import { $RENDER_MAX_SIZE } from "../../WebGLUtil";
import { describe, expect, it } from "vitest";

describe("AtlasManagerCreateNodeService.js method test", () =>
{
    it("test case", () =>
    {
        const node1 = execute(100, 200);
        expect(node1.index).toBe(0);
        expect(node1.x).toBe(0);
        expect(node1.y).toBe(0);
        expect(node1.w).toBe(100);
        expect(node1.h).toBe(200);

        $setActiveAtlasIndex(1);
        const node2 = execute(100, 200);
        expect(node2.index).toBe(1);
        expect(node1.x).toBe(0);
        expect(node1.y).toBe(0);
        expect(node1.w).toBe(100);
        expect(node1.h).toBe(200);
    });

    it("上限を超える大きさや数でない大きさは、例外にする", () =>
    {
        for (const [width, height] of [[1e6, 10], [10, 1e6], [NaN, 10], [Infinity, 10]]) {
            expect(() => execute(width, height)).toThrow(RangeError);
        }
    });

    it("どのページにも入らないときは、選んだページを変えずに例外にする", () =>
    {
        $setActiveAtlasIndex(3);
        const size = $RENDER_MAX_SIZE;
        let count = 0;
        expect(() =>
        {
            for (; count < 100; ++count) {
                execute(size, size);
            }
        }).toThrow("No space is left");
        expect(count).toBeLessThanOrEqual(10);

        const active = $activeAtlasIndex;
        expect(() => execute(size, size)).toThrow("No space is left");
        expect($activeAtlasIndex).toBe(active);
    });
});
