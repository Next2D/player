import { execute } from "./DisplayObjectContainerRenderRecordStoreService";
import { execute as displayObjectContainerRenderRecordStoreInputService } from "./DisplayObjectContainerRenderRecordStoreInputService";
import { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { Shape } from "../../Shape";
import { BlurFilter } from "@next2d/filters";
import { renderQueue } from "@next2d/render-queue";
import {
    $renderRecordState,
    $RENDER_RECORD_BACKOFF
} from "../../DisplayObjectUtil";
import { describe, expect, it, beforeEach } from "vitest";

describe("DisplayObjectContainerRenderRecordStoreService.js test", () =>
{
    const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
    const color  = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

    let container: DisplayObjectContainer;
    let shape: Shape;
    beforeEach(() =>
    {
        container = new DisplayObjectContainer();
        shape = new Shape();
        $renderRecordState.block = 0;
        $renderRecordState.hitShapes.length = 0;
    });

    /**
     * 入れ物の中を作ったことにして、記録を呼ぶ
     * Pretends the children were generated, then calls the service
     */
    const store = (): void =>
    {
        renderQueue.offset = 0;
        const blockBefore = $renderRecordState.block;
        const hitShapesStart = $renderRecordState.hitShapes.length;
        renderQueue.push(1, 2, 3);
        $renderRecordState.hitShapes.push(shape);
        execute(container, 0, blockBefore, hitShapesStart, matrix, color, 800, 600, false);
    };

    it("stores only the inputs the first time", () =>
    {
        store();
        expect(container.$renderRecordValid).toBe(false);
        expect(container.$renderRecordInput).not.toBe(null);
        expect(container.$renderRecordSkip).toBe(0);
    });

    it("stores the record and the Shapes inside when the inputs are the same again", () =>
    {
        store();
        store();
        expect(container.$renderRecordValid).toBe(true);
        expect(container.$renderRecordLength).toBe(3);
        expect(Array.from((container.$renderRecord as Float32Array).subarray(0, 3))).toEqual([1, 2, 3]);
        expect(container.$renderRecordShapes).toEqual([shape]);
    });

    it("waits before storing again after the inputs changed", () =>
    {
        displayObjectContainerRenderRecordStoreInputService(container, matrix, color, 800, 600, false);
        container.$renderRecordStale = true;

        store();
        expect(container.$renderRecordValid).toBe(false);
        expect(container.$renderRecordSkip).toBe($RENDER_RECORD_BACKOFF);
        expect(container.$renderRecordStale).toBe(false);
    });

    it("does not store when something inside cannot be reused", () =>
    {
        renderQueue.offset = 0;
        const blockBefore = $renderRecordState.block;
        $renderRecordState.block++;
        execute(container, 0, blockBefore, 0, matrix, color, 800, 600, false);

        expect(container.$renderRecordValid).toBe(false);
        expect(container.$renderRecordBlocked).toBe(true);
    });

    it("does not store a container with filters, and keeps its parent from being stored", () =>
    {
        container.filters = [new BlurFilter()];
        const blockBefore = $renderRecordState.block;
        store();

        expect(container.$renderRecordValid).toBe(false);
        expect(container.$renderRecordBlocked).toBe(true);
        expect($renderRecordState.block).toBe(blockBefore + 1);
    });
});
