import { execute } from "./DisplayObjectContainerRenderRecordIsSameInputService";
import { execute as displayObjectContainerRenderRecordStoreInputService } from "./DisplayObjectContainerRenderRecordStoreInputService";
import { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { stage } from "../../Stage";
import { describe, expect, it, beforeEach } from "vitest";

describe("DisplayObjectContainerRenderRecordIsSameInputService.js test", () =>
{
    const matrix = new Float32Array([1, 0, 0, 1, 10, 20]);
    const color  = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

    let container: DisplayObjectContainer;
    beforeEach(() =>
    {
        stage.rendererScale = 1;
        container = new DisplayObjectContainer();
        container.x = 5;
    });

    it("returns false before any input is stored", () =>
    {
        expect(execute(container, matrix, color, 800, 600, false)).toBe(false);
    });

    it("returns true for the same inputs", () =>
    {
        displayObjectContainerRenderRecordStoreInputService(container, matrix, color, 800, 600, false);
        expect(execute(container, matrix, color, 800, 600, false)).toBe(true);
    });

    it("returns false when an input differs", () =>
    {
        displayObjectContainerRenderRecordStoreInputService(container, matrix, color, 800, 600, false);

        expect(execute(container, new Float32Array([1, 0, 0, 1, 10, 21]), color, 800, 600, false)).toBe(false);
        expect(execute(container, matrix, new Float32Array([1, 1, 1, 0.5, 0, 0, 0, 0]), 800, 600, false)).toBe(false);
        expect(execute(container, matrix, color, 640, 600, false)).toBe(false);
        expect(execute(container, matrix, color, 800, 480, false)).toBe(false);
        expect(execute(container, matrix, color, 800, 600, true)).toBe(false);

        stage.rendererScale = 2;
        expect(execute(container, matrix, color, 800, 600, false)).toBe(false);
    });

    it("returns false when its own matrix or color differs", () =>
    {
        displayObjectContainerRenderRecordStoreInputService(container, matrix, color, 800, 600, false);
        container.y = 3;
        expect(execute(container, matrix, color, 800, 600, false)).toBe(false);

        displayObjectContainerRenderRecordStoreInputService(container, matrix, color, 800, 600, false);
        container.alpha = 0.5;
        expect(execute(container, matrix, color, 800, 600, false)).toBe(false);
    });
});
