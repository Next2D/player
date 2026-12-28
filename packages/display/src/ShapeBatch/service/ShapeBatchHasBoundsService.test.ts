import { execute } from "./ShapeBatchHasBoundsService";
import { ShapeBatch } from "../../ShapeBatch";
import { Shape } from "../../Shape";
import { Sprite } from "../../Sprite";
import { describe, expect, it } from "vitest";

describe("ShapeBatchHasBoundsService.js test", () =>
{
    const pixels = (): Uint8Array => new Uint8Array(10 * 10 * 4).fill(255);

    it("表示中の画像があるときだけ true", () =>
    {
        const batch = new ShapeBatch();
        expect(execute(batch)).toBe(false);

        const source = batch.addBitmapSource(10, 10, pixels());
        expect(execute(batch)).toBe(false);

        const index = batch.addInstance(source);
        expect(execute(batch)).toBe(true);

        batch.setVisible(index, false);
        expect(execute(batch)).toBe(false);
    });

    it("空の ShapeBatch は、親の範囲を原点まで広げない", () =>
    {
        const sprite = new Sprite();
        const shape = sprite.addChild(new Shape());
        shape.graphics.beginFill(0).drawRect(100, 100, 50, 40).endFill();
        const batch = sprite.addChild(new ShapeBatch());
        expect([sprite.width, sprite.height]).toEqual([50, 40]);

        batch.setMatrix(batch.addInstance(batch.addBitmapSource(10, 10, pixels())), 1, 0, 0, 1, 0, 0);
        expect([sprite.width, sprite.height]).toEqual([150, 140]);
    });

    it("空の ShapeBatch だけの入れ物は、大きさ 0", () =>
    {
        const sprite = new Sprite();
        sprite.addChild(new ShapeBatch());
        expect([sprite.width, sprite.height]).toEqual([0, 0]);
    });
});
