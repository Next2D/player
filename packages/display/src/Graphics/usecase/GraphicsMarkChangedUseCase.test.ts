import { execute } from "./GraphicsMarkChangedUseCase";
import { Shape } from "../../Shape";
import { $changeFrame } from "../../DisplayObjectUtil";
import { describe, expect, it } from "vitest";

describe("GraphicsMarkChangedUseCase.js test", () =>
{
    it("まだ確定していない図形では、鍵を残したまま、変更だけを 1 回の描画につき 1 度伝える", () =>
    {
        const shape = new Shape();
        const graphics = shape.graphics;
        shape.uniqueKey = "test-key";
        shape.changed = false;

        execute(graphics);
        expect(graphics.isConfirmed).toBe(false);
        expect(shape.changed).toBe(true);
        expect(shape.uniqueKey).toBe("test-key");

        // 同じ回の 2 度目は伝えない
        shape.changed = false;
        execute(graphics);
        expect(shape.changed).toBe(false);

        // 次の回には、また伝える
        $changeFrame.value++;
        execute(graphics);
        expect(shape.changed).toBe(true);
    });

    it("確定した図形では、確定を外して持ち主に変更を伝え、キャッシュの鍵を捨てる", () =>
    {
        const shape = new Shape();
        shape.uniqueKey = "test-key";
        shape.graphics.isConfirmed = true;
        shape.changed = false;

        execute(shape.graphics);

        expect(shape.graphics.isConfirmed).toBe(false);
        expect(shape.changed).toBe(true);
        expect(shape.uniqueKey).toBe("");
    });

    it("変更を伝えるのは、確定後の最初の 1 回だけ", () =>
    {
        const shape = new Shape();
        shape.graphics.isConfirmed = true;
        execute(shape.graphics);
        shape.changed = false;

        execute(shape.graphics);

        expect(shape.changed).toBe(false);
    });
});
