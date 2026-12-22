import { execute } from "./DisplayObjectApplyChangesService";
import { DisplayObject } from "../../DisplayObject";
import { describe, expect, it } from "vitest";

describe("DisplayObjectApplyChangesService.js test", () =>
{
    it("execute test case1", () =>
    {
        const displayObject = new DisplayObject();

        displayObject.changed = false;
        expect(displayObject.changed).toBe(false);

        execute(displayObject);
        expect(displayObject.changed).toBe(true);
    });

    it("execute test case2", () =>
    {
        const displayObject = new DisplayObject();
        const parent = new DisplayObject();
        displayObject.parent = parent;

        parent.changed = false;
        displayObject.changed = false;
        expect(parent.changed).toBe(false);
        expect(displayObject.changed).toBe(false);

        execute(displayObject);
        expect(parent.changed).toBe(true);
        expect(displayObject.changed).toBe(true);
    });

    it("does not stop at a parent that keeps a mark from an earlier render pass", () =>
    {
        // 描画で読み飛ばされた中身には、前の回の印が残る
        // A skipped subtree keeps the mark from an earlier render pass
        const grandParent = new DisplayObject();
        const parent = new DisplayObject();
        const child = new DisplayObject();
        parent.parent = grandParent as any;
        child.parent  = parent as any;

        grandParent.changed = false;
        parent.changed = true;
        parent.$changedFrame = -1;
        child.changed = false;

        execute(child);
        expect(child.changed).toBe(true);
        expect(parent.changed).toBe(true);
        expect(grandParent.changed).toBe(true);
    });

    it("stops at a parent marked in the same render pass", () =>
    {
        const grandParent = new DisplayObject();
        const parent = new DisplayObject();
        const sibling = new DisplayObject();
        const child = new DisplayObject();
        parent.parent  = grandParent as any;
        sibling.parent = parent as any;
        child.parent   = parent as any;

        grandParent.changed = false;
        parent.changed = false;

        execute(sibling);
        expect(grandParent.changed).toBe(true);

        // 同じ回に印を付けた親より上は、もう印が付いているので、たどらない
        // Ancestors above a parent marked in the same pass are already marked, so they are not walked
        grandParent.changed = false;
        execute(child);
        expect(child.changed).toBe(true);
        expect(grandParent.changed).toBe(false);
    });
});
