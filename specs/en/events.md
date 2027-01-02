# Event System

Next2D Player uses a three-phase event flow mechanism similar to the W3C DOM event model.

## EventDispatcher

The base class for all event-capable objects.

### addEventListener(type, listener, useCapture, priority)

Registers an event listener. `useCapture` defaults to `false` and `priority` defaults to `0`. Listeners with higher priority run first.

```typescript
const { Sprite, Shape, stage } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();
const shape = new Shape();
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 120, 48).endFill();
button.addChild(shape);
stage.addChild(button);

stage.addEventListener(PointerEvent.POINTER_DOWN, () => {
    console.log("Capture");
}, true);

button.addEventListener(PointerEvent.POINTER_DOWN, () => {
    console.log("Button pressed");
}, false, 10);
```

### removeEventListener(type, listener, useCapture)

Removes an event listener. Pass the same function and `useCapture` value you used when registering it.

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;

const handler = () => console.log("Pressed");
stage.addEventListener(PointerEvent.POINTER_DOWN, handler);
stage.removeEventListener(PointerEvent.POINTER_DOWN, handler);
```

### removeAllEventListener(type, useCapture)

Removes all listeners matching the event type and `useCapture` value. If you omit the second argument, capture listeners remain registered.

```typescript
const { Sprite } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();
button.addEventListener(PointerEvent.POINTER_DOWN, () => console.log("Pressed"));
button.removeAllEventListener(PointerEvent.POINTER_DOWN);
```

### hasEventListener(type)

Checks if a listener of the specified type is registered.

```typescript
const { Sprite } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();
button.addEventListener(PointerEvent.POINTER_DOWN, () => console.log("Pressed"));
if (button.hasEventListener(PointerEvent.POINTER_DOWN)) {
    console.log("Pointer down listener is registered");
}
```

### willTrigger(type)

Checks if this object or any ancestor has a listener for the event type.

```typescript
const { Sprite } = next2d.display;
const { PointerEvent } = next2d.events;

const container = new Sprite();
const button = new Sprite();
container.addChild(button);
container.addEventListener(PointerEvent.POINTER_DOWN, () => console.log("Pressed"));
if (button.willTrigger(PointerEvent.POINTER_DOWN)) {
    console.log("This object or an ancestor has a listener");
}
```

### dispatchEvent(event)

Dispatches an event synchronously and returns a `boolean`. Returns `false` if there are no matching listeners or a listener throws an exception.

```typescript
const { Event, EventDispatcher } = next2d.events;

const dispatcher = new EventDispatcher();
dispatcher.addEventListener(Event.CHANGE, () => console.log("Changed"));
const dispatched = dispatcher.dispatchEvent(new Event(Event.CHANGE));
console.log(dispatched); // true
```

## Event Class

Create an event with `new Event(type, bubbles)`. The default value of `bubbles` is `false`.

### Properties

| Property | Type | Description |
|-----------|------|------|
| `type` | String | Event type |
| `target` | EventDispatcher \| null | Event source |
| `currentTarget` | EventDispatcher \| null | Object on which the current listener is registered |
| `eventPhase` | Number | Event phase |
| `bubbles` | Boolean | Whether the event bubbles |

Both `target` and `currentTarget` are `null` when the event is created.

### Methods

| Method | Description |
|----------|------|
| `stopPropagation()` | Continues processing the current phase and stops propagation to the next phase |
| `stopImmediatePropagation()` | Stops propagation immediately, skipping any remaining listeners in the same phase (has no effect on broadcast events) |

## Standard Event Types

### Display List Related

| Event | Constant | Description |
|----------|------|------|
| `added` | `Event.ADDED` | Added to a parent container |
| `addedToStage` | `Event.ADDED_TO_STAGE` | Added to the stage, either directly or along with a parent container |
| `removed` | `Event.REMOVED` | Removed from a parent container |
| `removedFromStage` | `Event.REMOVED_FROM_STAGE` | Removed from the stage, either directly or along with a parent container |
| `resize` | `Event.RESIZE` | Rendering area resized (dispatched to `stage`) |

```typescript
const { Sprite, stage } = next2d.display;
const { Event } = next2d.events;

const sprite = new Sprite();
sprite.addEventListener(Event.ADDED_TO_STAGE, () => {
    console.log("Added to stage");
});
stage.addChild(sprite);
```

### Timeline Related

| Event | Constant | Description |
|----------|------|------|
| `enterFrame` | `Event.ENTER_FRAME` | Dispatched every frame before the player sends the rendering data |
| `frameLabel` | `Event.FRAME_LABEL` | Dispatched to the corresponding `FrameLabel` in `movieClip.currentLabels` when the playhead reaches a labeled frame |
| `exitFrame` | `Event.EXIT_FRAME` | Dispatched only to `stage` when the player finishes processing a frame, including sending the rendering data |

Register `exitFrame` listeners on `stage`. Listeners on a MovieClip never receive this event. Removing a child with `removeChild()` leaves `exitFrame` listeners on `stage` in place.

```typescript
const { stage } = next2d.display;
const { Event } = next2d.events;

let frames = 0;
const countFrame = () => {
    if (++frames === 60) {
        console.log("60 frames elapsed");
        stage.removeEventListener(Event.EXIT_FRAME, countFrame);
    }
};
stage.addEventListener(Event.EXIT_FRAME, countFrame);
```

### Broadcast Events and removeChild

`enterFrame` (`Event.ENTER_FRAME`), `keydown` (`KeyboardEvent.KEY_DOWN`), and `keyup` (`KeyboardEvent.KEY_UP`) are broadcast events. The player manages their listeners globally. Each listener runs in the target phase, with both `target` and `currentTarget` set to the object on which the listener was registered.

Removing a child with `removeChild`, `removeChildAt`, or `removeChildren` clears all listeners for these events with `useCapture` set to `false`, including those on `stage` and other objects. This happens even if the removed child had no listeners.

`hasEventListener` and `removeAllEventListener` also operate across the entire player. `removeEventListener` removes the first registration that matches the function and `useCapture` value, regardless of the object it was registered on.

```typescript
const { Sprite, stage } = next2d.display;
const { Event } = next2d.events;

const container = new Sprite();
const update = () => console.log("Frame update");
stage.addEventListener(Event.ENTER_FRAME, update);
stage.hasEventListener(Event.ENTER_FRAME); // true

const child = new Sprite();
container.addChild(child);
container.removeChild(child);

stage.hasEventListener(Event.ENTER_FRAME); // false (if there are no capture listeners)
```

To keep running code every frame after removing a child, register the `enterFrame` listener again. If the code can run at the end of the frame, use `exitFrame` on `stage`. You can also use `requestAnimationFrame` to synchronize updates with the browser's rendering cycle.

```typescript
const { Shape, stage } = next2d.display;
const shape = new Shape();
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 24, 24).endFill();
stage.addChild(shape);

const start = performance.now();
const tick = (time: number) => {
    shape.x = Math.min(200, (time - start) / 10);
    if (shape.x < 200) {
        requestAnimationFrame(tick);
    }
};
requestAnimationFrame(tick);
```

### Load Related

Register Loader event listeners on `loader.contentLoaderInfo`. The `loader.loaderInfo` property returns the same LoaderInfo instance.

| Event | Constant | Description |
|----------|------|------|
| `open` | `Event.OPEN` | Loading started |
| `progress` | `ProgressEvent.PROGRESS` | Loading progress (`bytesLoaded`, `bytesTotal`) |
| `httpStatus` | `HTTPStatusEvent.HTTP_STATUS` | HTTP response received (`status`, `responseURL`, `responseHeaders`) |
| `complete` | `Event.COMPLETE` | Loading complete |
| `ioError` | `IOErrorEvent.IO_ERROR` | Loading failed (`text` contains the error details) |

To receive progress events, register the listener before calling `load()`. Execution continues after `await` even on HTTP errors, so check `content` before adding it to the stage. `content` keeps the previous result, so create a new `Loader` for each load.

```typescript
const { Loader, stage } = next2d.display;
const { ProgressEvent } = next2d.events;
const { URLRequest } = next2d.net;

const loader = new Loader();
const onProgress = (event: InstanceType<typeof ProgressEvent>) => {
    if (event.bytesTotal > 0) {
        const percent = Math.floor(event.bytesLoaded / event.bytesTotal * 100);
        console.log(`${percent}% loaded`);
    }
};
loader.contentLoaderInfo.addEventListener(ProgressEvent.PROGRESS, onProgress);

await loader.load(new URLRequest("animation.json"));
const content = loader.content;
if (content) {
    stage.addChild(content);
}
```

When you load data you already have with `loadJSON()`, the player skips the network events `open`, `progress`, and `httpStatus`.

## Pointer Events

PointerEvent handles pointer device interactions (mouse, pen, touch) in a unified way.

| Event | Constant | Description |
|----------|------|------|
| `pointerdown` | `PointerEvent.POINTER_DOWN` | Pointer button pressed |
| `pointerup` | `PointerEvent.POINTER_UP` | Pointer button released |
| `pointermove` | `PointerEvent.POINTER_MOVE` | Pointer position changed |
| `pointerover` | `PointerEvent.POINTER_OVER` | Pointer entered the hit test area |
| `pointerout` | `PointerEvent.POINTER_OUT` | Pointer left the hit test area |
| `pointerleave` | `PointerEvent.POINTER_LEAVE` | When the pointer leaves the canvas, dispatched to the last target under the pointer |
| `pointercancel` | `PointerEvent.POINTER_CANCEL` | Constant for cancellation. When a pointer action is canceled, the player dispatches `pointerup` |
| `dblclick` | `PointerEvent.DOUBLE_CLICK` | Two presses on the same target within 300 ms cause the second press to dispatch `dblclick` instead of `pointerdown`. Presses on different targets each dispatch `pointerdown` |

Use `mouseX` and `mouseY` for coordinates local to the display object, or `stage.pointer.x` and `stage.pointer.y` for stage coordinates.

PointerEvent provides the pointer ID (`pointerId`), device type (`pointerType`), pressure (`pressure`), button state (`button` and `buttons`), and browser coordinates (`clientX` and `clientY`), among other properties. These values are `undefined` if there is no corresponding browser event.

```typescript
const { Sprite, Shape, stage } = next2d.display;
const { PointerEvent } = next2d.events;

const sprite = new Sprite();
const shape = new Shape();
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 160, 100).endFill();
sprite.addChild(shape);
sprite.x = 50;
stage.addChild(sprite);

sprite.addEventListener(PointerEvent.POINTER_DOWN, () => {
    console.log("Local coordinates", sprite.mouseX, sprite.mouseY);
});

sprite.addEventListener(PointerEvent.POINTER_MOVE, () => {
    console.log("Stage coordinates", stage.pointer.x, stage.pointer.y);
});

sprite.addEventListener(PointerEvent.DOUBLE_CLICK, () => {
    console.log("Double click");
});
```

## Keyboard Events

| Event | Constant | Description |
|----------|------|------|
| `keydown` | `KeyboardEvent.KEY_DOWN` | Key pressed |
| `keyup` | `KeyboardEvent.KEY_UP` | Key released |

For how listeners are handled on `removeChild`, see [Broadcast Events and removeChild](/en/reference/player/events#broadcast-events-and-removechild).

```typescript
const { Shape, stage } = next2d.display;
const { KeyboardEvent } = next2d.events;

const player = stage.addChild(new Shape());
player.graphics.beginFill(0x3498db).drawRect(0, 0, 32, 32).endFill();
player.x = 100;

stage.addEventListener(KeyboardEvent.KEY_DOWN, (event) => {
    console.log("Key code:", event.keyCode);

    switch (event.keyCode) {
        case 37: // Left arrow
            player.x -= 10;
            break;
        case 39: // Right arrow
            player.x += 10;
            break;
    }
});
```

## Gamepad Events

Handles game controller input through the Web Gamepad API. All gamepad events are dispatched to `stage`.

> **Browser requirement**: A gamepad is recognized when the user presses a button on the controller while the page has focus (browser security requirement).

| Event | Constant | Description |
|----------|------|------|
| `gamepadconnected` | `GamepadEvent.GAMEPAD_CONNECTED` | Gamepad connected and recognized |
| `gamepaddisconnected` | `GamepadEvent.GAMEPAD_DISCONNECTED` | Gamepad disconnected |
| `gamepadbuttondown` | `GamepadEvent.BUTTON_DOWN` | Button pressed |
| `gamepadbuttonup` | `GamepadEvent.BUTTON_UP` | Button released |
| `gamepadaxesmotion` | `GamepadEvent.AXES_MOTION` | Stick (axis) changed (threshold 0.1) |

### GamepadEvent Properties

| Property | Type | Description |
|-----------|------|------|
| `gamepadIndex` | number | Gamepad index number |
| `buttonIndex` | number \| undefined | Button number (on BUTTON_DOWN/UP) |
| `buttonValue` | number \| undefined | Degree of button press 0.0–1.0 (on BUTTON_DOWN/UP) |
| `axisIndex` | number \| undefined | Axis number (on AXES_MOTION) |
| `axisValue` | number \| undefined | Axis value -1.0–1.0 (on AXES_MOTION) |

```typescript
const { stage } = next2d.display;
const { GamepadEvent } = next2d.events;
type PadEvent = InstanceType<typeof GamepadEvent>;

// Connect / disconnect
stage.addEventListener(GamepadEvent.GAMEPAD_CONNECTED, (event: PadEvent) => {
    console.log(`Gamepad ${event.gamepadIndex} connected`);
});

stage.addEventListener(GamepadEvent.GAMEPAD_DISCONNECTED, (event: PadEvent) => {
    console.log(`Gamepad ${event.gamepadIndex} disconnected`);
});

// Button input
stage.addEventListener(GamepadEvent.BUTTON_DOWN, (event: PadEvent) => {
    console.log(`Button ${event.buttonIndex} pressed (value: ${event.buttonValue})`);
});

stage.addEventListener(GamepadEvent.BUTTON_UP, (event: PadEvent) => {
    console.log(`Button ${event.buttonIndex} released`);
});

// Stick input
stage.addEventListener(GamepadEvent.AXES_MOTION, (event: PadEvent) => {
    console.log(`Axis ${event.axisIndex}: ${event.axisValue}`);
});
```

## Focus Events

| Event | Constant | Description |
|----------|------|------|
| `focusin` | `FocusEvent.FOCUS_IN` | Focus gained |
| `focusout` | `FocusEvent.FOCUS_OUT` | Focus lost |

When focus moves between input fields, the event's `relatedTarget` holds the other field: the one that lost focus for `focusin`, and the one receiving it for `focusout`. Otherwise it is `null`.

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;
const { FocusEvent } = next2d.events;

const textField = new TextField();
textField.type = "input";
textField.border = true;
textField.height = 30;
textField.addEventListener(FocusEvent.FOCUS_IN, () => {
    console.log("Received focus");
});
stage.addChild(textField);
```

## Wheel Events

| Event | Constant | Description |
|----------|------|------|
| `wheel` | `WheelEvent.WHEEL` | Mouse wheel rotated |

```typescript
const { stage } = next2d.display;
const { WheelEvent } = next2d.events;

stage.addEventListener(WheelEvent.WHEEL, (event) => {
    console.log("Wheel rotated");
});
```

## Video Events

| Event | Constant | Description |
|----------|------|------|
| `play` | `VideoEvent.PLAY` | Play requested |
| `playing` | `VideoEvent.PLAYING` | Playback started |
| `pause` | `VideoEvent.PAUSE` | Paused |
| `seek` | `VideoEvent.SEEK` | Immediately after `seek()` sets the playback position |
| `ended` | `VideoEvent.ENDED` | Video playback reached the end, including the end of each loop |

For loading progress and completion events, see [Video](/en/reference/player/video).

## Job Events

For [Tween](/en/reference/player/tween) animations, register listeners on the Job returned by `Tween.add()`.

| Event | Constant | Description |
|----------|------|------|
| `jobupdate` | `JobEvent.UPDATE` | Properties updated |
| `jobstop` | `JobEvent.STOP` | `stop()` called |
| `complete` | `JobEvent.COMPLETE` | Job completed |

## Custom Events

Register the listener before calling `dispatchEvent()`.

```typescript
const { Event, EventDispatcher } = next2d.events;

const GAME_OVER = "gameOver";
const gameManager = new EventDispatcher();
gameManager.addEventListener(GAME_OVER, () => {
    console.log("Game over");
});

gameManager.dispatchEvent(new Event(GAME_OVER));
```

## Event Propagation

Ordinary display list events pass through the following phases in order.

1. During the **capture phase** (`eventPhase = 1`), the player calls listeners with `useCapture` set to `true`, starting at the root and ending at the target's parent.
2. During the **target phase** (`eventPhase = 2`), the player calls only listeners on the target with `useCapture` set to `false`.
3. During the **bubbling phase** (`eventPhase = 3`), the player calls listeners with `useCapture` set to `false`, starting at the target's parent and ending at the root. This phase occurs only if `bubbles` is `true`.

```typescript
const { Sprite } = next2d.display;
const { Event } = next2d.events;

const container = new Sprite();
const child = new Sprite();
container.addChild(child);

const HIT = "hit";
container.addEventListener(HIT, () => console.log("1. Capture"), true);
child.addEventListener(HIT, () => console.log("2. Target"));
container.addEventListener(HIT, () => console.log("3. Bubbling"));

child.dispatchEvent(new Event(HIT, true));
```

## Related

- [DisplayObject](/en/reference/player/display-object)
- [MovieClip](/en/reference/player/movie-clip)
