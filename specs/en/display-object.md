# DisplayObject

DisplayObject is the base class for all display objects in Next2D Player.

## Properties

### Read-only Properties

| Property | Type | Description |
|-----------|------|------|
| `instanceId` | number | Unique instance ID of DisplayObject |
| `isSprite` | boolean | Returns whether the display object has Sprite functionality |
| `isInteractive` | boolean | Returns whether the display object has InteractiveObject functionality |
| `isContainerEnabled` | boolean | Returns whether the display object has container functionality |
| `isTimelineEnabled` | boolean | Returns whether the display object has MovieClip functionality |
| `isShape` | boolean | Returns whether the display object has Shape functionality |
| `isShapeBatch` | boolean | Returns true for a ShapeBatch and false otherwise |
| `isVideo` | boolean | Returns whether the display object has Video functionality |
| `isText` | boolean | Returns whether the display object has Text functionality |
| `concatenatedMatrix` | Matrix | Combined transformation matrix up to root level |
| `dropTarget` | Sprite \| null | The Sprite currently being dragged. Returns null when the drag ends |
| `loaderInfo` | LoaderInfo \| null | Loading information for the file to which this display object belongs |
| `mouseX` | number | X coordinate of the mouse relative to the DisplayObject's reference point (pixels) |
| `mouseY` | number | Y coordinate of the mouse relative to the DisplayObject's reference point (pixels) |
| `root` | MovieClip \| Sprite \| null | The root object directly under the stage. For example, if you call `stage.addChild(shape)`, `shape.root` is the Shape itself, despite the declared type |

### Read-write Properties

| Property | Type | Description |
|-----------|------|------|
| `name` | string | Name. Used by getChildByName() (default: "") |
| `startFrame` | number | Start frame when placed on a timeline (default: 1) |
| `endFrame` | number | End frame when placed on a timeline (default: 0) |
| `isMask` | boolean | Indicates whether the DisplayObject is set as a mask (default: false) |
| `parent` | DisplayObjectContainer \| null | Parent container. For a direct child of the stage, this is `stage` |
| `alpha` | number | Opacity (default: 1). Assigned values are clamped to the range 0–1. Depending on the ColorTransform, the returned value can fall outside this range |
| `blendMode` | IBlendMode | Blend mode to use (default: BlendMode.NORMAL) |
| `filters` | IFilterArray \| null | Array of [filters](/en/reference/player/filters) (nine types available), or null |
| `height` | number | Height of the display object (in pixels) |
| `width` | number | Width of the display object (in pixels) |
| `colorTransform` | ColorTransform | ColorTransform of the display object |
| `matrix` | Matrix | Matrix of the display object |
| `rotation` | number | Rotation angle of the DisplayObject instance (in degrees) |
| `scale9Grid` | Rectangle \| null | Center region for nine-slice scaling of a Shape. Ignored when the Shape itself is rotated, skewed, or drawn as a mask |
| `scaleX` | number | Horizontal scale value of the object applied from the reference point |
| `scaleY` | number | Vertical scale value of the object applied from the reference point |
| `visible` | boolean | Whether the display object is visible (default: true) |
| `cacheAsBitmap` | Matrix \| null | Caches the rendered content as a bitmap. The specified scale also affects the display size (default: null) |
| `x` | number | X coordinate relative to the local coordinates of the parent DisplayObjectContainer |
| `y` | number | Y coordinate relative to the local coordinates of the parent DisplayObjectContainer |

## Methods

| Method | Return Type | Description |
|---------|--------|------|
| `getBounds(targetDisplayObject = null)` | Rectangle | Returns the bounding box in the specified coordinate system. Defaults to stage coordinates |
| `globalToLocal(point)` | Point | Converts the point object from Stage (global) coordinates to the display object's (local) coordinates |
| `localToGlobal(point)` | Point | Converts the point object from the display object's (local) coordinates to Stage (global) coordinates |
| `hitTestObject(targetDisplayObject)` | boolean | Checks whether the bounding boxes of two display objects intersect |
| `hitTestPoint(x, y, shapeFlag = false)` | boolean | Tests a point in stage coordinates against the bounding box. Pass true to test against the actual shape |
| `getLocalVariable(key)` | any | Get a value from the local variable space of the class |
| `setLocalVariable(key, value)` | void | Store values in the local variable space of the class |
| `hasLocalVariable(key)` | boolean | Determines if there is a value in the local variable space of the class |
| `deleteLocalVariable(key)` | void | Remove values from the local variable space of the class |
| `getGlobalVariable(key)` | any | Get a value from the global variable space |
| `setGlobalVariable(key, value)` | void | Save values to global variable space |
| `hasGlobalVariable(key)` | boolean | Determines if there is a value in the global variable space |
| `deleteGlobalVariable(key)` | void | Remove values from global variable space |
| `clearGlobalVariable()` | void | Clear all values in the global variable space |
| `remove()` | void | Removes the parent-child relationship |

## Blend Modes

| Constant | Description |
|------|------|
| `BlendMode.NORMAL` | Normal display |
| `BlendMode.LAYER` | Composites all children as a single layer |
| `BlendMode.SUBTRACT` | Subtract |
| `BlendMode.ADD` | Additive |
| `BlendMode.MULTIPLY` | Multiply |
| `BlendMode.SCREEN` | Screen |
| `BlendMode.DARKEN` | Darken |
| `BlendMode.LIGHTEN` | Lighten |
| `BlendMode.DIFFERENCE` | Difference |
| `BlendMode.OVERLAY` | Overlay |
| `BlendMode.HARDLIGHT` | Hard light |
| `BlendMode.INVERT` | Invert |
| `BlendMode.ALPHA` | Alpha |
| `BlendMode.ERASE` | Erase |

Set the blend mode to the string `"copy"` to replace the destination color with the source color.

## Usage Example

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { BlurFilter } = next2d.filters;

const sprite = new Sprite();
const shape = sprite.addChild(new Shape());
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 100, 60).endFill();

// Position, scale, and rotation
sprite.x = 100;
sprite.y = 200;
sprite.scaleX = 1.5;
sprite.scaleY = 1.5;
sprite.rotation = 30;

// Display control
sprite.alpha = 0.8;
sprite.visible = true;
sprite.blendMode = "normal";

// Filters
sprite.filters = [
    new BlurFilter(4, 4)
];

// Add to stage
stage.addChild(sprite);
```

### Coordinate Transformation Example

```typescript
const { Shape } = next2d.display;
const { Point } = next2d.geom;
const displayObject = new Shape();
displayObject.x = 40;
displayObject.y = 20;

// Convert global coordinates to local coordinates
const globalPoint = new Point(100, 100);
const localPoint = displayObject.globalToLocal(globalPoint); // (60, 80)

// Convert local coordinates to global coordinates
const localPos = new Point(0, 0);
const globalPos = displayObject.localToGlobal(localPos); // (40, 20)
```

### Collision Detection Example

```typescript
const { Shape } = next2d.display;
const circle = new Shape();
circle.graphics.beginFill(0x3498db).drawCircle(50, 50, 50).endFill();

console.log(circle.hitTestPoint(5, 5));       // true (inside the bounding box)
console.log(circle.hitTestPoint(5, 5, true)); // false (outside the circle)

const box = new Shape();
box.graphics.beginFill(0xff0000).drawRect(40, 40, 20, 20).endFill();
console.log(circle.hitTestObject(box)); // true
```

`hitTestPoint(x, y, true)` tests the fill of a Shape. It ignores stroke width, so a shape with only a stroke never registers a hit. For a loaded image, the test covers the entire rectangle, including transparent areas.

### Variable Operations Example

```typescript
const { Sprite } = next2d.display;
const displayObject = new Sprite();

// Local variable operations
displayObject.setLocalVariable("score", 100);
const score = displayObject.getLocalVariable("score");
if (displayObject.hasLocalVariable("score")) {
    displayObject.deleteLocalVariable("score");
}

// Global variable operations
displayObject.setGlobalVariable("gameState", "playing");
const state = displayObject.getGlobalVariable("gameState");
displayObject.deleteGlobalVariable("gameState");
```

### cacheAsBitmap Example

`cacheAsBitmap` lets the player reuse vector graphics in a Shape, text in a TextField, or the contents of a Sprite or MovieClip as a bitmap. It has no effect on Video or ShapeBatch.

Caching can reduce rendering costs for objects whose contents stay the same. Common examples include the following.

- Static backgrounds and UI elements such as panels and icons
- Complex shapes with many paths
- Objects animated by changing only their position or opacity

If you change the object's own scale every frame, the player rebuilds the cache every frame, eliminating the benefit of caching.

In most cases, use `new Matrix()` for a scale of 1. **The matrix scale affects both the cache resolution and the display size.** For `new Matrix(a, b, c, d, tx, ty)`, the horizontal scale is `√(a² + b²)` and the vertical scale is `√(c² + d²)`. The player ignores the translation values `tx` and `ty`.

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { Matrix } = next2d.geom;

const parent = stage.addChild(new Sprite());
const shape = parent.addChild(new Shape());
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 100, 80).endFill();
shape.cacheAsBitmap = new Matrix(2, 0, 0, 2, 0, 0);

console.log(shape.width, shape.height);       // 200, 160
console.log(shape.scaleX, shape.scaleY);       // 2, 2
console.log(shape.hitTestPoint(150, 40));      // true
console.log(shape.getBounds(shape).width);    // 100
console.log(shape.getBounds(parent).width);   // 100

// Restore the original display size
shape.scaleX = 0.5;
shape.scaleY = 0.5;
console.log(shape.width, shape.height);       // 100, 80
```

- `width` and `height` include the cache scale. For example, a 100 × 80 shape displays at 200 × 160 with a cache scale of 2.
- Reading `scaleX` or `scaleY` returns a value that includes the cache scale. The player applies the scale again to any value you assign, so avoid assignments like `shape.scaleX = shape.scaleX`.
- `hitTestPoint()` accounts for the object's own cache scale in both bounding box and shape tests. `getBounds()` and `hitTestObject()` ignore that scale, so their results may differ from what you see on screen.
- `matrix`, `concatenatedMatrix`, `localToGlobal()`, and `globalToLocal()` exclude the cache scale.

On each axis, the cache resolution depends on the matrix scale × the absolute value of the object's assigned scale × the stage scale. In the example above, setting the object's scale to 0.5 brings the resolution back to its original value (`2 × 0.5`).

### cacheAsBitmap on DisplayObjectContainer

You can also set `cacheAsBitmap` on `DisplayObjectContainer` subclasses such as `Sprite` and `MovieClip`.
The player renders all children into a single texture and reuses it on subsequent frames.

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { Matrix } = next2d.geom;

// Sprite with multiple children
const sprite = new Sprite();
const rect = new Shape();
rect.graphics.beginFill(0xFF0000).drawRect(0, 0, 100, 80).endFill();
sprite.addChild(rect);
const circle = new Shape();
circle.graphics.beginFill(0x00FF00).drawCircle(50, 40, 30).endFill();
sprite.addChild(circle);

// Cache the entire container as a bitmap
sprite.cacheAsBitmap = new Matrix();
stage.addChild(sprite);
```

The player reuses the cache when you move the container or change the scale of a parent or other ancestor. It rebuilds the cache when the container's own scale or the stage's rendering scale changes.

While the player reuses the cache, changes to children may be missing from the display. Disable caching with `sprite.cacheAsBitmap = null` while the contents are changing.

**When you set `cacheAsBitmap` on a Sprite or MovieClip, its own `filters` have no visible effect.** Shape and TextField support both features together.

## Class Identification (namespace)

Use flags such as `isSprite`, `isShape`, `isShapeBatch`, and `isTimelineEnabled` to check a display object's capabilities. For example, both `isSprite` and `isTimelineEnabled` are true for a MovieClip.

Use `namespace` to compare class names because `constructor.name` can change during the build. DisplayObject and ShapeBatch have no `namespace`. Access the stage through `next2d.display.stage`.

```typescript
const { MovieClip, stage } = next2d.display;
const mc = new MovieClip();
console.log(mc.isTimelineEnabled); // true
console.log(mc.namespace === MovieClip.namespace); // true
console.log(stage.namespace); // "next2d.display.Stage"
```

| Class | namespace value |
|--------|----------------|
| `Stage` | `"next2d.display.Stage"` |
| `Sprite` | `"next2d.display.Sprite"` |
| `MovieClip` | `"next2d.display.MovieClip"` |
| `Shape` | `"next2d.display.Shape"` |
| `Loader` | `"next2d.display.Loader"` |
| `TextField` | `"next2d.display.TextField"` |
| `Video` | `"next2d.media.Video"` |

## Related

- [MovieClip](/en/reference/player/movie-clip)
- [Sprite](/en/reference/player/sprite)
