import { KeyboardEvent } from "./KeyboardEvent";
import { $setEvent } from "./EventUtil";
import { describe, expect, it } from "vitest";

describe("KeyboardEvent.js property test", () =>
{
    it("KEY_DOWN test", () =>
    {
        expect(KeyboardEvent.KEY_DOWN).toBe("keydown");
    });

    it("KEY_UP test", () =>
    {
        expect(KeyboardEvent.KEY_UP).toBe("keyup");
    });
});

describe("KeyboardEvent.js ブラウザのイベントの値", () =>
{
    it("処理中のブラウザのイベントの値を読める", () =>
    {
        for (const type of [KeyboardEvent.KEY_DOWN, KeyboardEvent.KEY_UP]) {
            $setEvent({ "type": type, "keyCode": 37 } as any);
            const event = new KeyboardEvent(type) as any;
            expect(event.keyCode).toBe(37);
            expect(event.unknown).toBeUndefined();
        }
        $setEvent(null);
        expect((new KeyboardEvent(KeyboardEvent.KEY_DOWN) as any).keyCode).toBeUndefined();
    });

    it("保存したイベントの値は、次の入力があっても変わらない", () =>
    {
        $setEvent({ "type": KeyboardEvent.KEY_DOWN, "keyCode": 37 } as any);
        const first = new KeyboardEvent(KeyboardEvent.KEY_DOWN) as any;
        $setEvent({ "type": KeyboardEvent.KEY_DOWN, "keyCode": 39 } as any);
        expect(first.keyCode).toBe(37);
        expect((new KeyboardEvent(KeyboardEvent.KEY_DOWN) as any).keyCode).toBe(39);
        $setEvent(null);
        expect(first.keyCode).toBe(37);
    });
});
