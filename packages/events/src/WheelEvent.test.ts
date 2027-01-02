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

    it("保存したイベントの値は、次の入力があっても変わらない", () =>
    {
        $setEvent({ "type": WheelEvent.WHEEL, "deltaY": -120 } as any);
        const first = new WheelEvent(WheelEvent.WHEEL) as any;
        $setEvent({ "type": WheelEvent.WHEEL, "deltaY": 120 } as any);
        expect(first.deltaY).toBe(-120);
        expect((new WheelEvent(WheelEvent.WHEEL) as any).deltaY).toBe(120);
        $setEvent(null);
        expect(first.deltaY).toBe(-120);
    });
});
