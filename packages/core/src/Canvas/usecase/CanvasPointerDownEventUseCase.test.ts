import { execute } from "./CanvasPointerDownEventUseCase";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { $hitObject } from "../../CoreUtil";
import { DisplayObject, MovieClip, Sprite, stage } from "@next2d/display";

describe("CanvasPointerDownEventUseCase.js test", () =>
{
    it("execute test case1", () =>
    {
        const canvas = document.createElement("canvas");

        let pointerId = 0;
        canvas.setPointerCapture = vi.fn((pointer_id) => pointerId = pointer_id);

        let preventDefault = false;
        const mockEvent = {
            "target": canvas,
            "pointerId": 1,
            "preventDefault": vi.fn(() => preventDefault = true)
        } as unknown as PointerEvent;
        
        expect(preventDefault).toBe(false);
        expect(pointerId).toBe(0);

        $hitObject.hit = new DisplayObject();
        execute(mockEvent);
        
        expect(preventDefault).toBe(true);
        expect(pointerId).toBe(1);
        $hitObject.hit = null;
    });
});

describe("続けて押したときの扱い", () =>
{
    const logs: string[] = [];
    const root = new MovieClip();

    const press = (hit: DisplayObject | null): void =>
    {
        const canvas = document.createElement("canvas");
        canvas.setPointerCapture = vi.fn();
        $hitObject.hit = hit;
        execute({ "target": canvas, "pointerId": 1, "preventDefault": vi.fn() } as unknown as PointerEvent);
    };

    const create = (name: string, parent: Sprite = root): Sprite =>
    {
        const sprite = parent.addChild(new Sprite()) as Sprite;
        for (const type of ["pointerdown", "dblclick"]) {
            sprite.addEventListener(type, () => { logs.push(`${name}:${type}`) });
        }
        return sprite;
    };

    beforeEach(() =>
    {
        vi.useFakeTimers();
        stage.addChild(root);
        logs.length = 0;
    });

    afterEach(() =>
    {
        vi.advanceTimersByTime(300);
        vi.useRealTimers();
        $hitObject.hit = null;
        root.removeAllEventListener("dblclick");
        stage.removeAllEventListener("dblclick");
    });

    it("別の対象なら、どれにも pointerdown が届く", () =>
    {
        const a = create("a");
        const b = create("b");
        press(a);
        press(b);
        press(null);
        press(a);
        expect(logs).toEqual(["a:pointerdown", "b:pointerdown", "a:pointerdown"]);
    });

    it("root や stage がダブルクリックを待っていても、別の対象なら pointerdown が届く", () =>
    {
        const a = create("a");
        const b = create("b");
        root.addEventListener("dblclick", () => { logs.push("root") });
        stage.addEventListener("dblclick", () => { logs.push("stage") });
        press(a);
        press(b);
        expect(logs).toEqual(["a:pointerdown", "b:pointerdown"]);
    });

    it("別の対象を押した後、同じ対象を 300 ミリ秒以内に押すとダブルクリックになる", () =>
    {
        const a = create("a");
        const b = create("b");
        press(a);
        vi.advanceTimersByTime(200);
        press(b);
        vi.advanceTimersByTime(200);
        press(b);
        press(b);
        expect(logs).toEqual(["a:pointerdown", "b:pointerdown", "b:dblclick", "b:pointerdown"]);
    });

    it("300 ミリ秒を過ぎると、同じ対象でも pointerdown になる", () =>
    {
        const a = create("a");
        press(a);
        vi.advanceTimersByTime(300);
        press(a);
        expect(logs).toEqual(["a:pointerdown", "a:pointerdown"]);
    });

    it("ダブルクリックを受け取る親が同じなら、中の部品が違ってもダブルクリックになる", () =>
    {
        const button = create("button");
        const label = button.addChild(new Sprite()) as Sprite;
        const icon = button.addChild(new Sprite()) as Sprite;
        press(label);
        press(icon);
        press(button);
        press(label);
        expect(logs).toEqual(["button:pointerdown", "button:dblclick", "button:pointerdown", "button:dblclick"]);
    });
});
