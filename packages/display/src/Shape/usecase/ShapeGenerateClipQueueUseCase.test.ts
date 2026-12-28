import { execute } from "./ShapeGenerateClipQueueUseCase";
import { Shape } from "../../Shape";
import { describe, expect, it } from "vitest";
import { renderQueue } from "@next2d/render-queue";
import { Rectangle } from "@next2d/geom";
import { $RENDERER_SHAPE_TYPE } from "../../DisplayObjectUtil";

describe("ShapeGenerateClipQueueUseCase.js test", () =>
{
    it("execute test case1", () =>
    {
        const shape = new Shape();
        shape.graphics.buffer = new Float32Array(8);
        shape.graphics.buffer[0] = 1;
        shape.graphics.buffer[1] = 0;
        shape.graphics.buffer[2] = 0;
        shape.graphics.buffer[3] = 1;
        shape.graphics.buffer[4] = 0;
        shape.graphics.buffer[5] = 0;
        shape.graphics.buffer[6] = 0;
        shape.graphics.buffer[7] = 0;

        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);

        renderQueue.offset = 0;
        renderQueue.buffer.fill(0);

        execute(shape, matrix);

        expect(renderQueue.buffer[0]).toBe($RENDERER_SHAPE_TYPE);
        expect(renderQueue.buffer[1]).toBe(1);
        expect(renderQueue.buffer[2]).toBe(0);
        expect(renderQueue.buffer[3]).toBe(0);
        expect(renderQueue.buffer[4]).toBe(1);
        expect(renderQueue.buffer[5]).toBe(0);
        expect(renderQueue.buffer[6]).toBe(0);
        expect(renderQueue.buffer[7]).toBe(0);
        expect(renderQueue.buffer[8]).toBe(8);
        expect(renderQueue.buffer[9]).toBe(1);
        expect(renderQueue.buffer[10]).toBe(0);
        expect(renderQueue.buffer[11]).toBe(0);
        expect(renderQueue.buffer[12]).toBe(1);
        expect(renderQueue.buffer[13]).toBe(0);
        expect(renderQueue.buffer[14]).toBe(0);
        expect(renderQueue.buffer[15]).toBe(0);
        expect(renderQueue.buffer[16]).toBe(0);

        renderQueue.offset = 0;
        renderQueue.buffer.fill(0);
    });

    it("scale9Grid の印を立てるときは、受け手が読む 24 語も積む", () =>
    {
        const shape = new Shape();
        shape.graphics.beginFill(0).drawRect(0, 0, 50, 50).endFill();
        shape.scale9Grid = new Rectangle(10, 10, 30, 30);
        shape.scaleX = 2;

        renderQueue.offset = 0;
        execute(shape, new Float32Array([1, 0, 0, 1, 0, 0]));
        const useGrid = renderQueue.buffer[7];
        const length  = renderQueue.offset;
        renderQueue.offset = 0;
        renderQueue.buffer.fill(0);

        // 種別 1 + 行列 6 + 印 1 + 長さ 1 + 命令
        expect(length).toBe(9 + shape.graphics.buffer.length + (useGrid ? 24 : 0));
    });
});
