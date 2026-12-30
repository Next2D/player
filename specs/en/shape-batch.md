# ShapeBatch

ShapeBatch draws many copies of the same shape or image as a single display object. Using a ShapeBatch in place of a separate Shape for each copy reduces the number of display objects the player processes each frame, lowering CPU usage.

> Available in Player 3.36.0 and later. The pixel data methods `addBitmapSource()` and `setSourceBitmap()` require 3.37.0 or later.

## Inheritance

```mermaid
classDiagram
    DisplayObject <|-- ShapeBatch

    class ShapeBatch {
        +numInstances: number
        +matrices: Float32Array
        +addSource() number
        +addBitmapSource() number
        +addInstance() number
        +setMatrix() void
        +setVisible() void
    }
```

## How It Works

A ShapeBatch consists of sources and instances.

| Term | Description |
|------|------|
| Source | The content to draw, supplied as `Graphics` drawing commands or RGBA pixel data. The cache is reused as long as the drawing conditions stay the same |
| Instance | One copy of a source on screen. Each instance has its own transform matrix (position, scale, and rotation) and visibility setting |

You can create any number of instances from a single source. Each instance has an index. Higher indices correspond to instances added later, which appear in front of earlier ones.

## Properties

| Property | Type | Description |
|-----------|------|------|
| `isShapeBatch` | boolean | Returns whether the display object has ShapeBatch functionality (read-only) |
| `numInstances` | number | Number of instances (read-only) |
| `matrices` | Float32Array | Transform matrices, with six values per instance in the order `a, b, c, d, tx, ty`. Call `invalidate()` after editing the values directly (read-only property) |

## Methods

### Working with Sources

| Method | Return Type | Description |
|---------|--------|------|
| `addSource(graphics: Graphics, resolutionX?: number, resolutionY?: number)` | number | Adds drawing commands as a source and returns its index. The default resolution is 1. If omitted, `resolutionY` defaults to `resolutionX` |
| `addBitmapSource(width: number, height: number, pixels: Uint8Array)` | number | Adds RGBA pixel data (width × height × 4 bytes) as a source and returns its index |
| `setSourceResolution(index: number, resolutionX: number, resolutionY?: number)` | void | Changes the resolution of a source added with `addSource()` |
| `setSourceBitmap(index: number, width: number, height: number, pixels: Uint8Array)` | void | Replaces the pixel data of a source added with `addBitmapSource()` |
| `invalidateSource(index: number)` | void | Call after redrawing the source `Graphics` to rebuild the cache |

### Working with Instances

| Method | Return Type | Description |
|---------|--------|------|
| `addInstance(sourceIndex: number)` | number | Adds an instance and returns its index. The instance starts out visible, with no scaling, rotation, or translation |
| `setMatrix(index: number, a: number, b: number, c: number, d: number, tx: number, ty: number)` | void | Sets the instance's transform matrix |
| `setVisible(index: number, visible: boolean)` | void | Shows or hides the instance |
| `setSourceIndex(index: number, sourceIndex: number)` | void | Changes the source used by the instance |
| `invalidate()` | void | Call after editing `matrices` directly to apply the changes |
| `clear()` | void | Removes all sources and instances and releases the cache |

There is no method for removing a single instance. Hide unused instances with `setVisible(index, false)` and reuse them when needed.

## Usage Examples

### Drawing Many Copies of a Shape

```typescript
const { ShapeBatch, Graphics, stage } = next2d.display;

const graphics = new Graphics();
graphics.beginFill(0x3498db).drawCircle(0, 0, 8).endFill();

const batch = new ShapeBatch();
const source = batch.addSource(graphics);

for (let i = 0; i < 1000; ++i) {
    const index = batch.addInstance(source);
    batch.setMatrix(index, 1, 0, 0, 1, Math.random() * 800, Math.random() * 600);
}

stage.addChild(batch);
```

### Moving Instances Together Each Frame

To move many instances, edit `matrices` directly and call `invalidate()` once at the end.

```typescript
const { ShapeBatch, Graphics, stage } = next2d.display;
const { Event } = next2d.events;

const graphics = new Graphics();
graphics.beginFill(0x3498db).drawCircle(0, 0, 8).endFill();

const batch  = new ShapeBatch();
const source = batch.addSource(graphics);
for (let i = 0; i < 500; ++i) {
    const index = batch.addInstance(source);
    batch.setMatrix(index, 1, 0, 0, 1, Math.random() * 800, Math.random() * 600);
}
stage.addChild(batch);

stage.addEventListener(Event.ENTER_FRAME, () => {
    const matrices = batch.matrices;
    for (let i = 0; i < batch.numInstances; ++i) {
        const ty = i * 6 + 5;
        matrices[ty] = (matrices[ty] + 2) % 600; // Move down and wrap to the top when reaching the bottom
    }
    batch.invalidate();
});
```

`addInstance()` may replace `matrices` with a new array. Read `batch.matrices` each time you need it instead of keeping a reference across updates. The array may have room for extra instances, so use `numInstances` as the loop limit.

### Scaling Up an Instance

Resolution controls only the level of detail in the cached image. `setMatrix()` determines the display size. To keep an enlarged instance sharp, increase the resolution to match the display scale.

```typescript
const { ShapeBatch, Graphics, stage } = next2d.display;

const graphics = new Graphics();
graphics.beginFill(0x3498db).drawCircle(0, 0, 8).endFill();

const batch  = new ShapeBatch();
const source = batch.addSource(graphics, 3); // Cache at 3× resolution
const index  = batch.addInstance(source);
batch.setMatrix(index, 3, 0, 0, 3, 100, 100); // Display at 3× scale

stage.addChild(batch);
```

### Using Pixel Data

```typescript
const { ShapeBatch, stage } = next2d.display;

const width  = 16;
const height = 16;
const pixels = new Uint8Array(width * height * 4).fill(255); // White square

const batch  = new ShapeBatch();
const source = batch.addBitmapSource(width, height, pixels);
batch.addInstance(source);

stage.addChild(batch);
```

Sources with the same width, height, and pixel contents share a single image in the renderer.

## Limitations

- ShapeBatch does not support `filters`, `mask`, `scale9Grid`, or `cacheAsBitmap`. Leave these properties unset. To apply filters or a mask, put the ShapeBatch in a `Sprite` and set them on that `Sprite`.
- A ShapeBatch cannot serve as a mask for another display object.
- Color (`colorTransform` / `alpha`) and `blendMode` apply to the whole batch. Individual instances cannot override them. The player composites each instance separately, so the effects also apply where instances overlap.
- ShapeBatch does not dispatch pointer events. To handle clicks and other pointer input, register a listener on the parent `Sprite`.
- `hitTestPoint(x, y, true)` tests each instance individually but does not identify which one was hit. For sources added with `addBitmapSource()`, the test covers the entire rectangle, including transparent areas. `hitTestPoint(x, y)` and `hitTestObject()` use the bounding box of the entire batch.

## Choosing Between Shape and ShapeBatch

| Use case | Recommendation |
|------|------|
| A few objects, or objects that need individual colors, filters, or event handling | `Shape` / `Sprite` |
| Hundreds or thousands of copies of the same shape or image, such as bullets, particles, or tiles | `ShapeBatch` |

## Related

- [Shape](/en/reference/player/shape)
- [DisplayObject](/en/reference/player/display-object)
