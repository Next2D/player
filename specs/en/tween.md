# Tween Animation

Next2D Player allows you to implement programmatic animations using the Tween system from the `@next2d/ui` package. You can smoothly animate properties like position, size, and transparency.

## Basic Tween Concepts

```mermaid
flowchart LR
    Start["Start Value"] -->|Easing Function| Progress["Progress 0→1"]
    Progress --> End["End Value"]

    subgraph Easing["Easing"]
        Linear["linear"]
        InQuad["inQuad"]
        OutQuad["outQuad"]
        InOutQuad["inOutQuad"]
    end
```

## Tween.add()

Use the `Tween.add()` method to create a `Job` instance for animation.

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

const job = Tween.add(
    shape,
    { x: 0 },
    { x: 200 },
    0,              // Delay in seconds
    1,              // Duration in seconds
    Easing.outQuad
);

// Start the animation
job.start();
```

### Parameters

| Parameter | Type | Default | Description |
|-----------|------|----------|------|
| `target` | any | - | Target object to animate |
| `from` | IObject | - | Starting property values |
| `to` | IObject | - | Ending property values |
| `delay` | number | 0 | Delay before animation starts (seconds) |
| `duration` | number | 1 | Animation duration (seconds) |
| `ease` | Function \| null | null | Easing function (defaults to linear) |

Each property of an `IObject` can be a number or another object of the same form. Of the properties listed in `from`, only those that also exist in both `target` and `to` are updated.

### Return Value

`Job` - Animation job instance

## Job Class

The Job class manages individual animation jobs. It extends EventDispatcher.

### Methods

| Method | Return Type | Description |
|---------|--------|------|
| `start()` | void | Starts the animation |
| `stop()` | void | Stops the animation |
| `chain(nextJob: Job \| null)` | Job \| null | Sets the job to run after this one completes and returns the specified job. Pass `null` to break the chain |

### Properties

| Property | Type | Description |
|-----------|------|------|
| `target` | any | Target object (read-only) |
| `from` | IObject | Starting values |
| `to` | IObject | Ending values |
| `delay` | number | Delay in seconds |
| `duration` | number | Duration in seconds |
| `ease` | Function | Easing function |
| `currentTime` | number | Elapsed time in seconds, excluding the delay. May exceed `duration` on the final update |
| `nextJob` | Job \| null | Next chained job |

### Events

Register listeners on the Job returned by `Tween.add()`.

| Event | Constant | Description |
|----------|------|------|
| `jobupdate` | `JobEvent.UPDATE` | Dispatched on every property update, including the first and last |
| `complete` | `JobEvent.COMPLETE` | Dispatched after the final update and before the next chained job starts |
| `jobstop` | `JobEvent.STOP` | Dispatched every time `stop()` is called |

With no delay, the first update occurs during the call to `start()`. If you specify a delay, the player applies the starting values once the delay ends. Stopping an animation early prevents both the `complete` event and the start of the next chained job.

## Easing Functions

The `Easing` class provides 31 easing functions across 11 easing types with In, Out, and InOut variants.

### Linear
- `Easing.linear` - Constant speed

### Quadratic (Quad)
- `Easing.inQuad` - Accelerating from zero velocity
- `Easing.outQuad` - Decelerating to zero velocity
- `Easing.inOutQuad` - Acceleration until halfway, then deceleration

### Cubic
- `Easing.inCubic` / `Easing.outCubic` / `Easing.inOutCubic`

### Quartic (Quart)
- `Easing.inQuart` / `Easing.outQuart` / `Easing.inOutQuart`

### Quintic (Quint)
- `Easing.inQuint` / `Easing.outQuint` / `Easing.inOutQuint`

### Sinusoidal (Sine)
- `Easing.inSine` / `Easing.outSine` / `Easing.inOutSine`

### Exponential (Expo)
- `Easing.inExpo` / `Easing.outExpo` / `Easing.inOutExpo`

### Circular (Circ)
- `Easing.inCirc` / `Easing.outCirc` / `Easing.inOutCirc`

### Elastic
- `Easing.inElastic` / `Easing.outElastic` / `Easing.inOutElastic`

### Back
- `Easing.inBack` / `Easing.outBack` / `Easing.inOutBack`

### Bounce
- `Easing.inBounce` / `Easing.outBounce` / `Easing.inOutBounce`

### Easing Function Parameters

All easing functions take four numbers in the order `ease(t, b, c, d)` and return the numeric value at time `t`.

```typescript
const { Easing } = next2d.ui;

// Position after 0.5 seconds when moving from 0 to 100 in 1 second
const x = Easing.outQuad(0.5, 0, 100, 1);
console.log(x);
```

- `t` - Elapsed time (0 to d)
- `b` - Beginning value
- `c` - Change in value (end value - beginning value)
- `d` - Duration

## Usage Examples

### Basic Movement Animation

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// Move x from 0 to 400 over 1 second
const job = Tween.add(
    shape,
    { x: 0, y: 100 },
    { x: 400, y: 100 },
    0,
    1,
    Easing.outQuad
);

job.start();
```

### Simultaneous Multi-Property Animation

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// Move + Scale + Fade in
const job = Tween.add(
    shape,
    { x: 0, y: 0, scaleX: 1, scaleY: 1, alpha: 0 },
    { x: 200, y: 150, scaleX: 2, scaleY: 2, alpha: 1 },
    0,
    0.5,
    Easing.outCubic
);

job.start();
```

### Chaining Animations

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// First animation
const job1 = Tween.add(
    shape,
    { x: 0 },
    { x: 100 },
    0, 1,
    Easing.outQuad
);

// Second animation
const job2 = Tween.add(
    shape,
    { x: 100 },
    { x: 200 },
    0, 1,
    Easing.inQuad
);

// Chain and start
job1.chain(job2);
job1.start();
```

### Delayed Animation

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// Fade out over 1 second after 0.5 second delay
const job = Tween.add(
    shape,
    { alpha: 1 },
    { alpha: 0 },
    0.5,
    1,
    Easing.inQuad
);

job.start();
```

### Using Events

```typescript
const { Shape, stage } = next2d.display;
const { JobEvent } = next2d.events;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

const job = Tween.add(
    shape,
    { x: 0 },
    { x: 300 },
    0, 2,
    Easing.inOutQuad
);

// Per-frame processing
job.addEventListener(JobEvent.UPDATE, () => {
    console.log("Progress:", job.currentTime);
});

// On completion
job.addEventListener(JobEvent.COMPLETE, () => {
    console.log("Animation complete!");
});

job.start();
```

### Game Examples

#### Character Jump

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const character = new Shape();
character.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(character);

const startY = 160;
character.y = startY;

function jump() {
    const jumpHeight = 100;

    // Ascend
    const upJob = Tween.add(
        character,
        { y: startY },
        { y: startY - jumpHeight },
        0, 0.3,
        Easing.outQuad
    );

    // Descend
    const downJob = Tween.add(
        character,
        { y: startY - jumpHeight },
        { y: startY },
        0, 0.3,
        Easing.inQuad
    );

    // Chain ascend -> descend
    upJob.chain(downJob);
    upJob.start();
}

jump();
```

#### UI Animation

```typescript
const { Shape, stage } = next2d.display;
const { JobEvent } = next2d.events;
const { Tween, Easing } = next2d.ui;

const popup = new Shape();
popup.graphics.beginFill(0x2879be).drawRect(-80, -40, 160, 80).endFill();
popup.x = 140;
popup.y = 100;
stage.addChild(popup);

function showPopup() {
    popup.visible = true;
    popup.scaleX = 0;
    popup.scaleY = 0;
    popup.alpha = 0;

    const job = Tween.add(
        popup,
        { scaleX: 0, scaleY: 0, alpha: 0 },
        { scaleX: 1, scaleY: 1, alpha: 1 },
        0, 0.4,
        Easing.outBack
    );

    job.start();
}

function hidePopup() {
    const job = Tween.add(
        popup,
        { scaleX: 1, scaleY: 1, alpha: 1 },
        { scaleX: 0, scaleY: 0, alpha: 0 },
        0, 0.2,
        Easing.inQuad
    );

    job.addEventListener(JobEvent.COMPLETE, () => {
        popup.visible = false;
    });

    job.start();
}

showPopup();
setTimeout(hidePopup, 1500);
```

#### Coin Collect Effect

```typescript
const { Shape, stage } = next2d.display;
const { JobEvent } = next2d.events;
const { Tween, Easing } = next2d.ui;

const coin = new Shape();
coin.graphics.beginFill(0xffb300).drawRect(-9, -14, 18, 28).endFill();
stage.addChild(coin);

coin.x = 100;
coin.y = 120;

function coinCollectEffect() {
    const job = Tween.add(
        coin,
        { y: coin.y, alpha: 1, scaleX: 1, scaleY: 1 },
        { y: coin.y - 50, alpha: 0, scaleX: 0.5, scaleY: 0.5 },
        0, 0.5,
        Easing.outQuad
    );

    job.addEventListener(JobEvent.UPDATE, () => {
        coin.rotation += 15;
    });

    job.addEventListener(JobEvent.COMPLETE, () => {
        coin.visible = false; // Hide it instead of removing it, then reuse it for the next pickup
    });

    job.start();
}

coinCollectEffect();
```

This example hides the coin because removing it with `removeChild()` also removes `enterFrame` listeners registered on `stage` and other objects. For details, see [Broadcast Events and removeChild](/en/reference/player/events#broadcast-events-and-removechild).

### Stopping and Control

```typescript
const { Shape, stage } = next2d.display;
const { JobEvent, PointerEvent } = next2d.events;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

const job = Tween.add(
    shape,
    { x: 0 },
    { x: 400 },
    0, 2,
    Easing.linear
);

// Press the stage to stop the animation early
const stopJob = () => job.stop();
const removeListener = () => stage.removeEventListener(PointerEvent.POINTER_DOWN, stopJob);
stage.addEventListener(PointerEvent.POINTER_DOWN, stopJob);
job.addEventListener(JobEvent.STOP, removeListener);
job.addEventListener(JobEvent.COMPLETE, removeListener);
job.start();
```

## Related

- [DisplayObject](/en/reference/player/display-object)
- [Event System](/en/reference/player/events)
