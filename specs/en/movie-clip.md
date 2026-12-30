# MovieClip

MovieClip is a DisplayObjectContainer with timeline animation. Animations created with Open Animation Tool are played as MovieClips.

## Inheritance

```mermaid
classDiagram
    DisplayObject <|-- InteractiveObject
    InteractiveObject <|-- DisplayObjectContainer
    DisplayObjectContainer <|-- Sprite
    Sprite <|-- MovieClip

    class DisplayObject {
        +x: Number
        +y: Number
        +visible: Boolean
    }
    class MovieClip {
        +currentFrame: Number
        +totalFrames: Number
        +play()
        +stop()
        +gotoAndPlay()
    }
```

## Properties

### MovieClip-Specific Properties

| Property | Type | Description |
|-----------|------|------|
| `currentFrame` | `number` | Current frame number (initial value: 1, read-write). Assigning a value directly skips the usual processing for moving to a frame |
| `totalFrames` | `number` | The total number of frames in the MovieClip instance (initial value: 1, read-write) |
| `currentFrameLabel` | `FrameLabel \| null` | The label at the current frame in the timeline of the MovieClip instance (read-only) |
| `currentLabels` | `FrameLabel[] \| null` | Array of labels on the timeline, or null if there are no labels (read-only) |
| `isPlaying` | `boolean` | Indicates whether the MovieClip is playing (read-only). Initially true, even though the playhead stays in place if there is only one frame |
| `isTimelineEnabled` | `boolean` | Returns whether the display object has MovieClip functionality (read-only) |

### Properties Inherited from DisplayObjectContainer

| Property | Type | Description |
|-----------|------|------|
| `children` | `DisplayObject[]` | Array of direct children on the current frame (read-only) |
| `numChildren` | `number` | Returns the number of children of this object (read-only) |
| `mouseChildren` | `boolean` | Determines whether children respond to mouse or other user input |
| `mask` | `DisplayObject \| null` | A Shape, Sprite, or MovieClip used as a mask in this MovieClip's local coordinates |
| `isContainerEnabled` | `boolean` | Returns whether the display object has container functionality (read-only) |

## Methods

### MovieClip-Specific Methods

| Method | Return Type | Description |
|---------|--------|------|
| `play()` | `void` | Resumes playback. The playhead advances on the next frame update |
| `stop()` | `void` | Stops the playhead in the movie clip |
| `gotoAndPlay(frame: string \| number)` | `void` | Starts playback at the specified frame |
| `gotoAndStop(frame: string \| number)` | `void` | Brings the playhead to the specified frame and stops it there |
| `nextFrame()` | `void` | Sends the playhead to the next frame and stops it. Does nothing on the last frame |
| `prevFrame()` | `void` | Sends the playhead to the previous frame and stops it. Does nothing on the first frame |
| `addFrameLabel(frame_label: FrameLabel)` | `void` | Adds a label, replacing any existing label on the same frame. The total frame count stays the same |

`gotoAndPlay()` and `gotoAndStop()` accept a frame number or a label name. Strings that convert to numbers are treated as frame numbers. If the label is missing, the playhead moves to the first frame. If the number exceeds the total frame count, it moves to the last frame.

### Methods Inherited from DisplayObjectContainer

`D` is DisplayObject or one of its subclasses.

| Method | Return Type | Description |
|---------|--------|------|
| `addChild<D>(child: D)` | `D` | Adds a child and returns it |
| `addChildAt<D>(child: D, index: number)` | `D` | Adds a child at the specified index and returns it |
| `removeChild(display_object: DisplayObject)` | `void` | Removes the specified child DisplayObject instance from the child list |
| `removeChildAt(index: number)` | `void` | Removes a child DisplayObject from the specified index position in the child list |
| `removeChildren(...indexes: number[])` | `void` | Pass the indices as separate arguments, as in `removeChildren(0, 2)`. Calling it without arguments removes nothing |
| `getChildAt<D>(index: number)` | `D \| null` | Returns the child at the specified index, or null if none exists |
| `getChildByName<D>(name: string)` | `D \| null` | Returns the direct child with the specified name, or null if none exists |
| `getChildIndex(display_object: DisplayObject)` | `number` | Returns the child's index, or -1 if the object is not a child |
| `contains(display_object: DisplayObject)` | `boolean` | Returns true if the specified object is the container itself or one of its descendants |
| `setChildIndex(display_object: DisplayObject, index: number)` | `void` | Changes the position of an existing child in the display object container |
| `swapChildren(display_object1: DisplayObject, display_object2: DisplayObject)` | `void` | Swaps the z-order (front-to-back order) of the two specified child objects |
| `swapChildrenAt(index1: number, index2: number)` | `void` | Swaps the z-order (front-to-back order) of the child objects at the two specified index positions |

Removing a child clears all non-capture listeners (`useCapture = false`) for `enterFrame`, `keydown`, and `keyup` throughout the player, including those registered on other objects and on `stage`.

## Events

### enterFrame

The player dispatches this event after running frame scripts on every frame update, even when the MovieClip is stopped.

```typescript
const { MovieClip, stage } = next2d.display;
const { Event } = next2d.events;
const mc = stage.addChild(new MovieClip());
mc.stop();

mc.addEventListener(Event.ENTER_FRAME, () => {
    console.log(mc.currentFrame);
});
```

### frameLabel

When the playhead reaches a labeled frame, the corresponding `FrameLabel` dispatches the event. Register the listener on the label.

```typescript
const { FrameLabel, MovieClip } = next2d.display;
const { Event } = next2d.events;
const mc = new MovieClip();
mc.totalFrames = 10;
const label = new FrameLabel("attack", 5);
mc.addFrameLabel(label);
label.addEventListener(Event.FRAME_LABEL, () => {
    console.log(label.name); // "attack"
});
mc.gotoAndStop("attack");
```

### exitFrame

Once the player finishes processing a frame, including sending the rendering data, only listeners registered on `stage` receive this event. Listeners on a MovieClip never receive it. `removeChild()` leaves these listeners in place, so call `removeEventListener()` when you no longer need them.

```typescript
const { stage } = next2d.display;
const { Event } = next2d.events;
const onExitFrame = () => {
    console.log("Frame processing complete");
    stage.removeEventListener(Event.EXIT_FRAME, onExitFrame);
};
stage.addEventListener(Event.EXIT_FRAME, onExitFrame);
```

## Usage Examples

### Basic Animation Control

Place `animation.json` exported from Open Animation Tool in the same directory as the HTML file and load it into a running player. Press the blue button to toggle between playback and pause.

```typescript
const { Loader, MovieClip, Shape, Sprite, stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { URLRequest } = next2d.net;

const loader = new Loader();
await loader.load(new URLRequest("animation.json"));

// Control playback only if the loaded content is a MovieClip
const mc = loader.content;
if (mc instanceof MovieClip) {
    stage.addChild(mc);
    mc.stop();

    const button = stage.addChild(new Sprite());
    const bg = button.addChild(new Shape());
    bg.graphics.beginFill(0x3498db).drawRoundRect(10, 10, 100, 40, 8, 8).endFill();
    button.buttonMode = true;
    button.addEventListener(PointerEvent.POINTER_DOWN, () => {
        if (mc.isPlaying) {
            mc.stop();
        } else {
            mc.play();
        }
    });
}
```

### Control with Frame Labels

```typescript
const { FrameLabel, MovieClip } = next2d.display;
const mc = new MovieClip();
mc.totalFrames = 30;
mc.addFrameLabel(new FrameLabel("idle", 1));
mc.addFrameLabel(new FrameLabel("walk", 11));

mc.gotoAndStop("idle");
mc.gotoAndPlay("walk");
console.log(mc.currentFrame); // 11
```

### Controlling Nested MovieClips

Use `getChildByName()` to look up named children one level at a time. It returns `null` if no matching child exists.

```typescript
const { MovieClip } = next2d.display;
const mc = new MovieClip();
const character = mc.addChild(new MovieClip());
character.name = "character";
character.addChild(new MovieClip()).name = "arm";

const child = mc.getChildByName("character");
if (child instanceof MovieClip) {
    const arm = child.getChildByName("arm");
    if (arm instanceof MovieClip) {
        arm.stop();
        console.log(arm.isPlaying); // false
    }
}
```

### Child Object Operations

```typescript
const { MovieClip, Sprite } = next2d.display;
const mc = new MovieClip();
const sprite = mc.addChild(new Sprite());
sprite.name = "myChild";
const front = mc.addChild(new Sprite());
mc.addChildAt(new Sprite(), 0);

console.log(mc.getChildIndex(sprite)); // 1
mc.setChildIndex(sprite, 2);
console.log(mc.getChildAt(2) === mc.getChildByName("myChild")); // true
mc.swapChildren(sprite, front);
mc.swapChildrenAt(0, 1);

mc.removeChild(sprite);
console.log(mc.getChildIndex(sprite)); // -1
mc.removeChildren(0, 1);
console.log(mc.numChildren); // 0
```

### Dynamically Adding Frame Labels

```typescript
const { FrameLabel, MovieClip } = next2d.display;
const mc = new MovieClip();
mc.totalFrames = 10;
mc.addFrameLabel(new FrameLabel("finish", 10));
mc.gotoAndStop("finish");
console.log(mc.currentFrameLabel?.name); // "finish"
```

### Changing Frame Rate

Specify the frame rate when starting the player. Changing `stage.frameRate` alone during playback leaves the update interval unchanged.

```typescript
// Start the entire stage at 30 fps
await next2d.createRootMovieClip(800, 600, 30);
```

## FrameLabel

Use `new FrameLabel(name, frame)` to specify the label name and frame number.

```typescript
const { FrameLabel, MovieClip } = next2d.display;
const mc = new MovieClip();
mc.addFrameLabel(new FrameLabel("idle", 1));
mc.currentLabels?.forEach((label) => {
    console.log(label.name, label.frame);
});
```

## Related

- [Sprite](/en/reference/player/sprite)
- [Event System](/en/reference/player/events)
