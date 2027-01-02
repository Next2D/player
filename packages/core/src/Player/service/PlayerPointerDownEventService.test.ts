import { execute } from "./PlayerPointerDownEventService";
import { $hitObject } from "../../CoreUtil";
import { FocusEvent, PointerEvent } from "@next2d/events";
import { TextField, $getSelectedTextField } from "@next2d/text";
import { DisplayObject, stage } from "@next2d/display";
import { describe, expect, it } from "vitest";

describe("PlayerPointerDownEventService.js test", () =>
{
    it("execute test case1", () =>
    {
        let state = "none";
        stage.addEventListener(PointerEvent.POINTER_DOWN, () =>
        {
            state = "pointerdown";
        });

        $hitObject.hit = null;

        expect($hitObject.hit).toBe(null);
        expect(state).toBe("none");
        execute();
        expect(state).toBe("pointerdown");
    });

    it("execute test case2", () =>
    {
        const displayObject = new DisplayObject();
        
        let state = "none";
        displayObject.addEventListener(PointerEvent.POINTER_DOWN, () =>
        {
            state = "pointerdown";
        });

        $hitObject.hit = displayObject;

        expect(state).toBe("none");
        execute();
        expect(state).toBe("pointerdown");

        $hitObject.hit = null;
    });

    it("execute test case3", () =>
    {
        const textField = new TextField();
        textField.type = "input";

        $hitObject.hit = textField;

        expect(textField.focus).toBe(false);
        execute();
        expect(textField.focus).toBe(true);
        execute();
        expect(textField.focus).toBe(true);

        $hitObject.hit = null;
        execute();
        expect(textField.focus).toBe(false);

        $hitObject.hit = textField;
        execute();
        expect(textField.focus).toBe(true);

        $hitObject.hit = new DisplayObject();
        execute();
        expect(textField.focus).toBe(false);

        $hitObject.hit = null;
        execute();
        expect(textField.focus).toBe(false);
    });

    it("入力欄を切り替えると、FocusEvent の relatedTarget に相手が入る", () =>
    {
        const a = new TextField();
        const b = new TextField();
        a.type = b.type = "input";
        const logs: any[] = [];
        for (const field of [a, b]) {
            for (const type of [FocusEvent.FOCUS_IN, FocusEvent.FOCUS_OUT]) {
                field.addEventListener(type, (event: FocusEvent) => { logs.push([type, field, event.relatedTarget]) });
            }
        }

        for (const hit of [a, b, null]) {
            $hitObject.hit = hit;
            execute();
        }
        expect(logs.map((log) => log.map((value: any) => value === a ? "a" : value === b ? "b" : value))).toEqual([
            ["focusin", "a", null],
            ["focusout", "a", "b"],
            ["focusin", "b", "a"],
            ["focusout", "b", null]
        ]);

        // プログラムから変えたときは、前の切り替えの相手が残らない
        a.focus = true;
        a.focus = false;
        expect(logs.slice(4).map((log) => log[2])).toEqual([null, null]);
    });

    it("入力欄ではない文字は、relatedTarget に入らない", () =>
    {
        const label = new TextField();
        const input = new TextField();
        input.type = "input";
        const related: any[] = [];
        input.addEventListener(FocusEvent.FOCUS_IN, (event: FocusEvent) => { related.push(event.relatedTarget) });
        for (const hit of [label, input, null]) {
            $hitObject.hit = hit;
            execute();
        }
        expect(related).toEqual([null]);
    });

    it("フォーカスのイベントの中で切り替えても、自分自身は relatedTarget に入らない", () =>
    {
        const a = new TextField();
        const b = new TextField();
        a.type = b.type = "input";
        const related: any[] = [];
        a.addEventListener(FocusEvent.FOCUS_OUT, () => { b.focus = true });
        b.addEventListener(FocusEvent.FOCUS_IN, (event: FocusEvent) => { related.push(event.relatedTarget === b) });
        for (const hit of [a, b, null]) {
            $hitObject.hit = hit;
            execute();
        }
        expect(related).toEqual([false]);
    });

    it("入力欄ではない文字をクリックしても、選択中の入力欄として扱わない", () =>
    {
        const label = new TextField();
        const input = new TextField();
        input.type = "input";
        for (const [hit, selected] of [[label, null], [input, input], [label, null], [null, null]]) {
            $hitObject.hit = hit as any;
            execute();
            expect($getSelectedTextField() === selected).toBe(true);
        }
    });
});
