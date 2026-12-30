import { execute } from "./ShapeGenerateRenderQueueUseCase";
import * as moveService from "../service/ShapeRenderRecordMoveService";
import { Shape } from "../../Shape";
import { renderQueue } from "@next2d/render-queue";
import { Matrix } from "@next2d/geom";
import { describe, expect, it, vi } from "vitest";

const color = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

const generate = (shape: Shape, matrix: Float32Array): number[] =>
{
    renderQueue.offset = 0;
    execute(shape, matrix, color, 800, 600);
    return Array.from(renderQueue.buffer.subarray(0, renderQueue.offset));
};

/** 覚えた描画データを使わずに、すべて作り直した結果 */
const generateAll = (shape: Shape, matrix: Float32Array): number[] =>
{
    const valid = shape.$renderRecordValid;
    const skip  = shape.$renderRecordSkip;
    shape.$renderRecordValid = false;
    shape.$renderRecordSkip  = 1;
    const result = generate(shape, matrix);
    shape.$renderRecordValid = valid;
    shape.$renderRecordSkip  = skip;
    return result;
};

const setups: Record<string, (shape: Shape) => void> = {
    "plain": () => undefined,
    "scaled and rotated": (shape) => { shape.scaleX = 1.37; shape.scaleY = -0.71; shape.rotation = 33 },
    "stroke": (shape) => { shape.graphics.lineStyle(7, 0xff).drawRect(1, 2, 30, 20).endLine() },
    "alpha": (shape) => { shape.alpha = 0.4 },
    "cacheAsBitmap": (shape) => { shape.cacheAsBitmap = new Matrix(2, 0, 0, 3, 0, 0) },
    "blend": (shape) => { shape.blendMode = "multiply" }
};

describe("the render record of a shape that only moves", () =>
{
    for (const [name, setup] of Object.entries(setups)) {
        it(`is the same as generating everything again (${name})`, () =>
        {
            const spy = vi.spyOn(moveService, "execute");
            const shape = new Shape();
            shape.graphics.beginFill(0xff0000).drawRect(0.3, 0.7, 41.1, 23.9).endFill();
            shape.x = 1;
            setup(shape);

            const matrix = new Float32Array([1.1, 0.2, -0.3, 0.9, 50, 60]);
            for (let idx = 0; idx < 3; ++idx) {
                generate(shape, matrix);
            }
            expect(shape.$renderRecordValid).toBe(true);

            for (let idx = 0; idx < 40; ++idx) {
                shape.x = 100 + idx * 3.37;
                shape.y = 80 - idx * 1.13;
                matrix[4] += 0.77;
                const expected = generateAll(shape, matrix);
                expect(expected.length).toBeGreaterThan(30);
                spy.mockClear();
                expect(generate(shape, matrix)).toEqual(expected);
                expect(spy).toHaveBeenCalledTimes(1);
                expect(spy).toHaveReturnedWith(true);
            }
        });
    }

    it("draws nothing outside the screen, and comes back at the right place", () =>
    {
        const shape = new Shape();
        shape.graphics.beginFill(0xff0000).drawRect(0, 0, 10, 10).endFill();
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        for (let idx = 0; idx < 3; ++idx) {
            generate(shape, matrix);
        }
        for (const x of [799, 801, -9, -11, 5000, 20]) {
            shape.x = x;
            const expected = generateAll(shape, matrix);
            expect(generate(shape, matrix)).toEqual(expected);
            expect(expected.length === 1).toBe(x === 801 || x === -11 || x === 5000);
        }
    });

    it("notices a change other than the position made while moving", () =>
    {
        const shape = new Shape();
        shape.graphics.beginFill(0xff0000).drawRect(0, 0, 10, 10).endFill();
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        for (let idx = 0; idx < 3; ++idx) {
            shape.x = idx;
            generate(shape, matrix);
        }
        shape.x = 50;
        shape.rotation = 45;
        shape.alpha = 0.5;
        const expected = generateAll(shape, matrix);
        expect(generate(shape, matrix)).toEqual(expected);
    });
});
