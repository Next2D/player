# Sprite

Sprite is a DisplayObjectContainer. It is the base class of MovieClip and is used for dynamic object management without a timeline.

## Inheritance

```mermaid
classDiagram
    DisplayObject <|-- InteractiveObject
    InteractiveObject <|-- DisplayObjectContainer
    DisplayObjectContainer <|-- Sprite
    Sprite <|-- MovieClip

    class Sprite {
        +buttonMode: Boolean
        +useHandCursor: Boolean
    }
```

## Properties

### Sprite-specific Properties

| Property | Type | Read-only | Default | Description |
|-----------|------|:--------:|------------|------|
| `isSprite` | boolean | Yes | true | Returns whether the display object has Sprite functionality |
| `buttonMode` | boolean | No | false | Specifies the button mode of this sprite |
| `useHandCursor` | boolean | No | true | Whether to display hand cursor when buttonMode is true |
| `hitArea` | Sprite \| null | No | null | Specifies another Sprite to use for pointer hit testing. The Sprite you assign `hitArea` to must also have a child |
| `soundTransform` | SoundTransform \| null | No | null | Controls sounds on the MovieClip's own frames. Children do not inherit this setting from a parent Sprite |

### Properties Inherited from DisplayObjectContainer

| Property | Type | Read-only | Default | Description |
|-----------|------|:--------:|------------|------|
| `isContainerEnabled` | boolean | Yes | true | Returns whether the display object has container functionality |
| `mouseChildren` | boolean | No | true | Determines whether children respond to mouse or other user input |
| `children` | DisplayObject[] | Yes | [] | Array of direct children in display order. Use the container's methods to add or remove children |
| `numChildren` | number | Yes | - | Returns the number of children of this object |
| `mask` | DisplayObject \| null | No | null | A Shape, Sprite, or MovieClip to use as a mask |

### Properties Inherited from InteractiveObject

| Property | Type | Read-only | Default | Description |
|-----------|------|:--------:|------------|------|
| `isInteractive` | boolean | Yes | true | Returns whether the display object has InteractiveObject functionality |
| `mouseEnabled` | boolean | No | true | Specifies whether this object receives mouse or other user input messages |

### Properties Inherited from DisplayObject

| Property | Type | Read-only | Default | Description |
|-----------|------|:--------:|------------|------|
| `instanceId` | number | Yes | - | Unique instance ID of DisplayObject |
| `name` | string | No | "" | Returns the name. Used by getChildByName() |
| `parent` | DisplayObjectContainer \| null | No | null | Parent container. For a direct child of the stage, this is `stage` |
| `x` | number | No | 0 | x coordinate relative to the local coordinates of the parent DisplayObjectContainer |
| `y` | number | No | 0 | y coordinate relative to the local coordinates of the parent DisplayObjectContainer |
| `width` | number | No | - | Width of the display object in pixels |
| `height` | number | No | - | Height of the display object in pixels |
| `scaleX` | number | No | 1 | Horizontal scale value of the object applied from the reference point |
| `scaleY` | number | No | 1 | Vertical scale value of the object applied from the reference point |
| `rotation` | number | No | 0 | Rotation of the DisplayObject instance in degrees from its original orientation |
| `alpha` | number | No | 1 | Opacity. Assigned values are clamped to the range 0–1 |
| `visible` | boolean | No | true | Whether the display object is visible |
| `blendMode` | IBlendMode | No | "normal" | A value from the BlendMode class that specifies which blend mode to use |
| `filters` | IFilterArray \| null | No | null | An array of filter objects currently associated with the display object |
| `cacheAsBitmap` | Matrix \| null | No | null | Caches the entire Sprite, including its children. While caching is enabled, the Sprite's own `filters` have no visible effect |
| `matrix` | Matrix | No | - | Returns the Matrix of the display object |
| `colorTransform` | ColorTransform | No | - | Returns the ColorTransform of the display object |
| `concatenatedMatrix` | Matrix | Yes | - | Combined Matrix of this display object and all parent objects |
| `scale9Grid` | Rectangle \| null | No | null | Set nine-slice scaling on a child Shape. It has no effect on the Sprite itself |
| `loaderInfo` | LoaderInfo \| null | Yes | null | Loading information for the file to which this display object belongs |
| `root` | MovieClip \| Sprite \| null | Yes | null | The root object directly under the stage. For a Sprite added directly with `stage.addChild()`, this is the Sprite itself |
| `mouseX` | number | Yes | - | x-axis position in pixels relative to the reference point of the DisplayObject |
| `mouseY` | number | Yes | - | y-axis position in pixels relative to the reference point of the DisplayObject |
| `dropTarget` | Sprite \| null | Yes | null | The Sprite currently being dragged. Returns null when the drag ends |
| `isMask` | boolean | No | false | Indicates whether the DisplayObject is set as a mask |

## Methods

### Sprite-specific Methods

| Method | Return Type | Description |
|---------|--------|------|
| `startDrag(lockCenter: boolean = false, bounds: Rectangle \| null = null)` | void | Starts dragging. If `lockCenter` is true, the point offset by half the width and height follows the pointer. This is the center when the top-left of the drawn area is at (0, 0). Use `bounds` to limit the movement of the reference point |
| `stopDrag()` | void | Stops dragging |

### Methods Inherited from DisplayObjectContainer

`D` is DisplayObject or one of its subclasses.

| Method | Return Type | Description |
|---------|--------|------|
| `addChild<D>(child: D)` | D | Adds a child and returns it |
| `addChildAt<D>(child: D, index: number)` | D | Adds a child at the specified index and returns it |
| `removeChild(child: DisplayObject)` | void | Removes the specified child DisplayObject instance |
| `removeChildAt(index: number)` | void | Removes a child DisplayObject from the specified index position |
| `removeChildren(...indexes: number[])` | void | Pass the indices as separate arguments, as in `removeChildren(0, 2)`. Calling it without arguments removes nothing |
| `getChildAt<D>(index: number)` | D \| null | Returns the child at the specified index, or null if none exists |
| `getChildByName<D>(name: string)` | D \| null | Returns the direct child with the specified name, or null if none exists |
| `getChildIndex(child: DisplayObject)` | number | Returns the child's index, or -1 if the object is not a child |
| `setChildIndex(child: DisplayObject, index: number)` | void | Changes the position of an existing child in the display object container |
| `contains(child: DisplayObject)` | boolean | Returns true if the specified object is the container itself or one of its descendants |
| `swapChildren(child1: DisplayObject, child2: DisplayObject)` | void | Swaps the z-order of the two specified child objects |
| `swapChildrenAt(index1: number, index2: number)` | void | Swaps the z-order of the child objects at the two specified index positions |

Removing a child clears all non-capture listeners (`useCapture = false`) for `enterFrame`, `keydown`, and `keyup` throughout the player, including those registered on other objects and on `stage`.

### Methods Inherited from DisplayObject

| Method | Return Type | Description |
|---------|--------|------|
| `getBounds(targetDisplayObject: DisplayObject \| null = null)` | Rectangle | Returns the bounding box in the specified coordinate system. Defaults to stage coordinates |
| `globalToLocal(point: Point)` | Point | Converts the point object from Stage (global) coordinates to the display object's (local) coordinates |
| `localToGlobal(point: Point)` | Point | Converts the point object from the display object's (local) coordinates to Stage (global) coordinates |
| `hitTestObject(target: DisplayObject)` | boolean | Checks whether the bounding boxes of two display objects intersect |
| `hitTestPoint(x: number, y: number, shapeFlag: boolean = false)` | boolean | Tests a point in stage coordinates against the bounding box. Pass true to test against the actual shape |
| `remove()` | void | Removes the parent-child relationship |
| `getLocalVariable(key: any)` | any | Gets a value from the local variable space of the class |
| `setLocalVariable(key: any, value: any)` | void | Stores a value in the local variable space of the class |
| `hasLocalVariable(key: any)` | boolean | Determines if there is a value in the local variable space of the class |
| `deleteLocalVariable(key: any)` | void | Removes a value from the local variable space of the class |
| `getGlobalVariable(key: any)` | any | Gets a value from the global variable space |
| `setGlobalVariable(key: any, value: any)` | void | Stores a value in the global variable space |
| `hasGlobalVariable(key: any)` | boolean | Determines if there is a value in the global variable space |
| `deleteGlobalVariable(key: any)` | void | Removes a value from the global variable space |
| `clearGlobalVariable()` | void | Clears all values in the global variable space |

## Usage Examples

### Use as Button

```typescript
const { Sprite, Shape, stage } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();

// Enable button mode
button.buttonMode = true;
button.useHandCursor = true;

// Create background Shape
const bg = new Shape();
bg.graphics.beginFill(0x3498db);
bg.graphics.drawRoundRect(0, 0, 120, 40, 8, 8);
bg.graphics.endFill();
button.addChild(bg);

// Respond as soon as the pointer goes down
button.addEventListener(PointerEvent.POINTER_DOWN, () => {
    console.log("Button pressed");
});

stage.addChild(button);
```

### Use as Mask

Position the mask in the local coordinates of the object whose `mask` property you set. In this example, moving the container 100 pixels to the right also moves the mask, placing the center of the circle at (200, 100) in stage coordinates.

```typescript
const { Sprite, Shape, stage } = next2d.display;

const container = new Sprite();

// Content Shape
const content = new Shape();
content.graphics.beginFill(0xFF0000);
content.graphics.drawRect(0, 0, 200, 200);
content.graphics.endFill();
container.addChild(content);

// Mask Shape
const maskShape = new Shape();
maskShape.graphics.beginFill(0xFFFFFF);
maskShape.graphics.drawCircle(100, 100, 50);
maskShape.graphics.endFill();

// Apply mask
container.mask = maskShape;

container.x = 100;
stage.addChild(container);
```

### Drag and Drop

```typescript
const { Sprite, Shape, stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Rectangle } = next2d.geom;

const draggable = new Sprite();

// Create background Shape
const bg = new Shape();
bg.graphics.beginFill(0x3498db);
bg.graphics.drawRect(0, 0, 100, 100);
bg.graphics.endFill();
draggable.addChild(bg);

// Start drag
draggable.addEventListener(PointerEvent.POINTER_DOWN, () => {
    // Start dragging (lock center, specify bounds)
    draggable.startDrag(true, new Rectangle(0, 0, 400, 300));
});

// Stop drag
draggable.addEventListener(PointerEvent.POINTER_UP, () => {
    draggable.stopDrag();
});

stage.addChild(draggable);
```

### Managing Child Objects

```typescript
const { Sprite, Shape, stage } = next2d.display;

const container = new Sprite();

// Add multiple Shapes as children
for (let i = 0; i < 5; i++) {
    const shape = new Shape();
    shape.graphics.beginFill(0xFF0000 + i * 0x003300);
    shape.graphics.drawCircle(0, 0, 20);
    shape.graphics.endFill();
    shape.x = 25 + i * 50;
    shape.y = 25;
    shape.name = "circle" + i;
    container.addChild(shape);
}

// Get child object by name
const circle2 = container.getChildByName("circle2");
if (circle2) {
    circle2.alpha = 0.5;
}

// Get number of children
console.log(container.numChildren); // 5

stage.addChild(container);
```

## Related

- [DisplayObject](/en/reference/player/display-object)
- [MovieClip](/en/reference/player/movie-clip)
- [Shape](/en/reference/player/shape)
