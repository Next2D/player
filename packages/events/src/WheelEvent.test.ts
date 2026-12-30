import { WheelEvent } from "./WheelEvent";
import { $setEvent } from "./EventUtil";
import { describe, expect, it } from "vitest";

describe("WheelEvent.js property test", () =>
{
    it("WHEEL test", () => {
        expect(WheelEvent.WHEEL).toBe("wheel");
    });
});

describe("WheelEvent.js ブラウザのイベントの値", () =>
{
    it("処理中のブラウザのイベントの値を読める", () =>
    {
        for (const type of [WheelEvent.WHEEL]) {
            $setEvent({ "type": type, "deltaY": -120 } as any);
            const event = new WheelEvent(type) as any;
            expect(event.deltaY).toBe(-120);
            expect(event.unknown).toBeUndefined();
        }
        $setEvent(null);
        expect((new WheelEvent(WheelEvent.WHEEL) as any).deltaY).toBeUndefined();
    });
});
