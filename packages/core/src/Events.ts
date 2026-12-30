import type { IEvents } from "./interface/IEvents";
import {
    Event,
    EventDispatcher,
    EventPhase,
    FocusEvent,
    GamepadEvent,
    HTTPStatusEvent,
    IOErrorEvent,
    KeyboardEvent,
    PointerEvent,
    JobEvent,
    ProgressEvent,
    VideoEvent,
    WheelEvent
} from "@next2d/events";

const events: IEvents = {
    Event,
    EventDispatcher,
    EventPhase,
    FocusEvent,
    GamepadEvent,
    HTTPStatusEvent,
    IOErrorEvent,
    KeyboardEvent,
    PointerEvent,
    JobEvent,
    ProgressEvent,
    VideoEvent,
    WheelEvent
};

Object.entries(events).forEach(([key, EventClass]) =>
{
    Object.defineProperty(events, key, {
        get()
        {
            return EventClass;
        }
    });
});

export { events };