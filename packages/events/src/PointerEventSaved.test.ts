import { PointerEvent } from "./PointerEvent";
import { $setEvent } from "./EventUtil";
import { expect, it } from "vitest";

it("保存した PointerEvent の値は、次の入力があっても変わらない", () =>
{
    $setEvent({ "type": PointerEvent.POINTER_DOWN, "pageX": 10 } as any);
    const first = new PointerEvent(PointerEvent.POINTER_DOWN);
    $setEvent({ "type": PointerEvent.POINTER_MOVE, "pageX": 90 } as any);
    expect(first.pageX).toBe(10);
    $setEvent(null);
    expect(first.pageX).toBe(10);
});
