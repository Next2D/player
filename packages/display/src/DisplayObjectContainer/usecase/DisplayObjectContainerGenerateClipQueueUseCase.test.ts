import { execute } from "./DisplayObjectContainerGenerateClipQueueUseCase";
import { describe, expect, it } from "vitest";
import { renderQueue } from "@next2d/render-queue";
import { MovieClip } from "../../MovieClip";
import { Shape } from "../../Shape";
import { TextField } from "@next2d/text";
import { $RENDERER_CONTAINER_TYPE } from "../../DisplayObjectUtil";

describe("DisplayObjectContainerGenerateClipQueueUseCase.js test", () =>
{
    it("execute test", () =>
    {
        const movieClip = new MovieClip();
        const matrix = new Float32Array(6);

        renderQueue.offset = 0;
        expect(renderQueue.offset).toBe(0);
        renderQueue.buffer.fill(0);
        expect(renderQueue.buffer.length).toBe(256);

        execute(movieClip, matrix);

        expect(renderQueue.buffer[0]).toBe($RENDERER_CONTAINER_TYPE);
        expect(renderQueue.buffer[1]).toBe(movieClip.children.length);
        expect(renderQueue.offset).toBe(2);

        renderQueue.buffer.fill(0);
        renderQueue.offset = 0;
    });

    it("マスクにできない子は積まず、積んだ数だけを子の数として書く", () =>
    {
        const container = new MovieClip();
        const shape = (): Shape =>
        {
            const object = new Shape();
            object.graphics.beginFill(0).drawRect(0, 0, 10, 10).endFill();
            return object;
        };
        container.addChild(shape());
        container.addChild(new TextField());
        container.addChild(shape()).isMask = true;
        container.addChild(new MovieClip()).addChild(shape());

        renderQueue.offset = 0;
        execute(container, new Float32Array([1, 0, 0, 1, 0, 0]));
        const queue = Array.from(renderQueue.buffer.subarray(0, renderQueue.offset));
        renderQueue.buffer.fill(0);
        renderQueue.offset = 0;

        // 受け手と同じ読み方で、最後まで過不足なく読めること
        let shapes = 0;
        const read = (index: number): number =>
        {
            const length = queue[index++];
            for (let idx = 0; idx < length; ++idx) {
                if (queue[index++] === $RENDERER_CONTAINER_TYPE) {
                    index = read(index);
                } else {
                    shapes++;
                    expect(queue[index + 6]).toBe(0);
                    index += 8 + queue[index + 7];
                }
            }
            return index;
        };
        expect(queue[1]).toBe(2);
        expect(read(1)).toBe(queue.length);
        expect(shapes).toBe(2);
    });
});
