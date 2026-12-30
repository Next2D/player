import { execute } from "./DisplayObjectContainerGenerateRenderQueueUseCase";
import * as compareService from "../../Shape/service/ShapeRenderRecordCompareInputService";
import * as shapeUseCase from "../../Shape/usecase/ShapeGenerateRenderQueueUseCase";
import { Shape } from "../../Shape";
import { Sprite } from "../../Sprite";
import { renderQueue } from "@next2d/render-queue";
import { BlurFilter } from "@next2d/filters";
import { Matrix } from "@next2d/geom";
import { afterEach, describe, expect, it, vi } from "vitest";

const color = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

const generate = (container: Sprite): void =>
{
    renderQueue.offset = 0;
    execute(container, [], new Float32Array([1, 0, 0, 1, 0, 0]), color, 480, 320);
    container.changed = false;
};

const createShape = (x: number): Shape =>
{
    const shape = new Shape();
    shape.graphics.beginFill(0xff0000).drawRect(0, 0, 40, 40).endFill();
    shape.x = x;
    return shape;
};

const layers: Record<string, (container: Sprite) => void> = {
    "blend": (container) => { container.blendMode = "layer" },
    "filter": (container) => { container.filters = [new BlurFilter(4, 4)] },
    "cacheAsBitmap": (container) => { container.cacheAsBitmap = new Matrix() },
    "disabled filter and blend": (container) => {
        container.filters = [new BlurFilter(0, 0)];
        container.blendMode = "layer";
    }
};

describe("culling of children inside a layer", () =>
{
    afterEach(() => { vi.restoreAllMocks() });

    for (const [name, setup] of Object.entries(layers)) {

        it(`sends a visible child farther than the screen size from the layer origin (${name})`, () =>
        {
            const container = new Sprite();
            container.addChild(createShape(0));
            const child = container.addChild(createShape(600));
            container.x = -400;
            setup(container);

            const spy = vi.spyOn(shapeUseCase, "execute");
            generate(container);
            expect(spy).toHaveBeenCalledTimes(2);
            expect(child.uniqueKey).not.toBe("");
        });

        // cacheAsBitmap は 1 枚の絵として使い回すので、中の子は毎フレーム作られない
        // A cacheAsBitmap container is reused as one image, so its children are not generated every frame
        if (name === "cacheAsBitmap") {
            continue;
        }

        it(`keeps reusing the records of still children while the layer grows (${name})`, () =>
        {
            const container = new Sprite();
            container.addChild(createShape(0));
            const mover = container.addChild(createShape(10));
            setup(container);
            for (let idx = 0; idx < 4; ++idx) {
                mover.x += 50;
                generate(container);
            }

            const spy = vi.spyOn(compareService, "execute");
            mover.x += 50;
            generate(container);
            expect(spy.mock.results[0].value).toBe(compareService.$INPUT_SAME);
        });
    }

    it("still culls children by the screen size without a layer", () =>
    {
        const container = new Sprite();
        const child = container.addChild(createShape(600));
        generate(container);
        expect(child.uniqueKey).toBe("");
    });
});
