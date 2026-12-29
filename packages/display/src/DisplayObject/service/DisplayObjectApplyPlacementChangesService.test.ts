import { execute as applyPlacementChanges } from "./DisplayObjectApplyPlacementChangesService";
import { execute as applyChanges } from "./DisplayObjectApplyChangesService";
import { Sprite } from "../../Sprite";
import { Shape } from "../../Shape";
import { TextField } from "@next2d/text";
import { Video } from "@next2d/media";
import { ColorTransform } from "@next2d/geom";
import { beforeEach, describe, expect, it } from "vitest";

describe("DisplayObjectApplyPlacementChangesService.js test", () =>
{
    let root: Sprite;
    let container: Sprite;
    let inner: Sprite;
    let shape: Shape;
    let text: TextField;
    let video: Video;

    beforeEach(() =>
    {
        root = new Sprite();
        container = root.addChild(new Sprite());
        inner = container.addChild(new Sprite());
        shape = inner.addChild(new Shape());
        text  = inner.addChild(new TextField());
        video = inner.addChild(new Video(10, 10));
        for (const object of [root, container, inner, shape, text, video]) {
            object.changed = object.$contentChanged = false;
        }
    });

    it("marks the object as changed without its content, and the parents with their content", () =>
    {
        applyPlacementChanges(container);
        expect(container.changed).toBe(true);
        expect(container.$contentChanged).toBe(false);
        expect(root.changed).toBe(true);
        expect(root.$contentChanged).toBe(true);
    });

    it("keeps the content mark that was already there", () =>
    {
        applyChanges(container);
        applyPlacementChanges(container);
        expect(container.$contentChanged).toBe(true);
    });

    it("is used by the position, alpha, blend mode and color transform", () =>
    {
        container.x = 10;
        container.y = 20;
        container.alpha = 0.5;
        container.blendMode = "add";
        container.colorTransform = new ColorTransform(0.5);
        expect(container.changed).toBe(true);
        expect(container.$contentChanged).toBe(false);
    });

    it("treats changed = true written from outside as a content change, even after moving", () =>
    {
        container.x += 1;
        expect(container.$contentChanged).toBe(false);
        container.changed = true;
        expect(container.$contentChanged).toBe(true);

        container.changed = false;
        expect(container.changed).toBe(false);
        expect(container.$contentChanged).toBe(true);
    });

    it("is not used by changes that need drawing the content again", () =>
    {
        for (const change of [
            () => { container.scaleX = 2 },
            () => { container.rotation = 30 },
            () => { container.filters = [] },
            () => { container.addChild(new Shape()) },
            () => { container.mask = new Shape() }
        ]) {
            container.$contentChanged = false;
            change();
            expect(container.$contentChanged).toBe(true);
        }
    });

    it("a change inside reaches a container that has moved in the same frame", () =>
    {
        for (const change of [
            () => { shape.x += 1 },
            () => { shape.graphics.beginFill(1).drawRect(0, 0, 9, 9) },
            () => { text.text += "a" },
            () => { video.smoothing = !video.smoothing; video.x += 1 }
        ]) {
            root.$contentChanged = container.$contentChanged = inner.$contentChanged = false;
            inner.x += 1;
            container.$contentChanged = false;
            container.x += 1;
            expect(container.$contentChanged).toBe(false);
            change();
            expect(inner.$contentChanged).toBe(true);
            expect(container.$contentChanged).toBe(true);
            expect(root.$contentChanged).toBe(true);
        }
    });
});
