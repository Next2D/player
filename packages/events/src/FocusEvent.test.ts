import { FocusEvent } from "./FocusEvent";
import { EventDispatcher } from "./EventDispatcher";
import { describe, expect, it } from "vitest";

describe("FocusEvent.js property test", () =>
{
    it("FOCUS_IN test", () =>
    {
        expect(FocusEvent.FOCUS_IN).toBe("focusin");
    });

    it("FOCUS_OUT test", () =>
    {
        expect(FocusEvent.FOCUS_OUT).toBe("focusout");
    });
});

describe("FocusEvent.js relatedTarget", () =>
{
    it("切り替えの相手を持ち、指定しなければ null になる", () =>
    {
        const target = new EventDispatcher();
        expect(new FocusEvent(FocusEvent.FOCUS_IN, true, target).relatedTarget).toBe(target);
        expect(new FocusEvent(FocusEvent.FOCUS_IN).relatedTarget).toBeNull();
        expect(new FocusEvent(FocusEvent.FOCUS_IN).bubbles).toBe(true);
    });
});
