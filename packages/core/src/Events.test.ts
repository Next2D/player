import { events } from "./Events";
import { KeyboardEvent, WheelEvent } from "@next2d/events";
import { describe, expect, it } from "vitest";

describe("Events.js test", () =>
{
    it("キーボードとホイールのイベントを取り出せる", () =>
    {
        expect(events.KeyboardEvent).toBe(KeyboardEvent);
        expect(events.WheelEvent).toBe(WheelEvent);
    });
});
