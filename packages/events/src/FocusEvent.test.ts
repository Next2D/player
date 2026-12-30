import { FocusEvent } from "./FocusEvent";
import { $setEvent } from "./EventUtil";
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

describe("FocusEvent.js ブラウザのイベントの値", () =>
{
    it("処理中のブラウザのイベントの値を読める", () =>
    {
        for (const type of [FocusEvent.FOCUS_IN, FocusEvent.FOCUS_OUT]) {
            $setEvent({ "type": type, "detail": 3 } as any);
            const event = new FocusEvent(type) as any;
            expect(event.detail).toBe(3);
            expect(event.unknown).toBeUndefined();
        }
        $setEvent(null);
        expect((new FocusEvent(FocusEvent.FOCUS_IN) as any).detail).toBeUndefined();
    });
});
