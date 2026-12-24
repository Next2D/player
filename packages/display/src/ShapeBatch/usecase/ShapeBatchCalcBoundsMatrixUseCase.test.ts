import { describe, expect, it } from "vitest";
import { Graphics } from "../../Graphics";
import { Sprite } from "../../Sprite";
import { ShapeBatch } from "../../ShapeBatch";
import { execute } from "./ShapeBatchCalcBoundsMatrixUseCase";
import { execute as displayObjectGetCalcBoundsUseCase } from "../../DisplayObject/usecase/DisplayObjectGetCalcBoundsUseCase";
import { execute as displayObjectGetRawBoundsUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawBoundsUseCase";
import { execute as displayObjectContainerCalcBoundsMatrixUseCase } from "../../DisplayObjectContainer/usecase/DisplayObjectContainerCalcBoundsMatrixUseCase";

describe("ShapeBatchCalcBoundsMatrixUseCase.js test", () =>
{
    const makeBatch = (): ShapeBatch => {
        const batch = new ShapeBatch();
        const graphics = new Graphics();
        graphics.beginFill(0xff0000).drawRect(0, 0, 10, 20).endFill();
        const source = batch.addSource(graphics, 3);
        batch.addInstance(source);
        const second = batch.addInstance(source);
        batch.setMatrix(second, 2, 0, 0, 2, 50, 30);
        const hidden = batch.addInstance(source);
        batch.setMatrix(hidden, 1, 0, 0, 1, -500, -500);
        batch.setVisible(hidden, false);
        return batch;
    };

    it("returns the union of the visible images", () =>
    {
        const batch = makeBatch();
        expect(Array.from(execute(batch))).toEqual([0, 0, 70, 70]);
    });

    it("applies its own matrix and then the given matrix", () =>
    {
        const batch = makeBatch();
        batch.x = 5;
        expect(Array.from(execute(batch))).toEqual([5, 0, 75, 70]);
        expect(Array.from(execute(batch, new Float32Array([2, 0, 0, 2, 0, 0])))).toEqual([10, 0, 150, 140]);
        expect(Array.from(execute(batch, null, false))).toEqual([0, 0, 70, 70]);
    });

    it("returns zero bounds when nothing is visible", () =>
    {
        const batch = new ShapeBatch();
        expect(Array.from(execute(batch))).toEqual([0, 0, 0, 0]);
    });

    it("is dispatched by the bounds use cases", () =>
    {
        const batch = makeBatch();
        batch.x = 5;
        expect(Array.from(displayObjectGetCalcBoundsUseCase(batch))).toEqual([5, 0, 75, 70]);
        expect(Array.from(displayObjectGetRawBoundsUseCase(batch))).toEqual([0, 0, 70, 70]);

        const sprite = new Sprite();
        sprite.addChild(batch);
        sprite.y = 100;
        expect(Array.from(displayObjectContainerCalcBoundsMatrixUseCase(sprite))).toEqual([5, 100, 75, 170]);
    });
});
