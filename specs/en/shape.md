# Shape

Shape is a lightweight display object for drawing vector shapes and bitmap images. It cannot hold child objects. To handle pointer input, add the Shape to a Sprite.

## Inheritance

```mermaid
classDiagram
    DisplayObject <|-- Shape

    class Shape {
        +graphics: Graphics
    }
```

## Properties

| Property | Type | Description |
|-----------|------|------|
| `graphics` | Graphics | The Graphics object that holds the vector drawing commands for this Shape (read-only) |
| `isShape` | boolean | Returns whether the display object has Shape functionality (read-only) |
| `isBitmap` | boolean | Indicates whether the Shape draws a bitmap |
| `src` | string | Loads an image from the specified URL and displays it as a bitmap |
| `bitmapData` | BitmapData | Returns a BitmapData object created with the current width and height (read-only) |
| `namespace` | string | The fully qualified class name `"next2d.display.Shape"` (read-only) |

## Methods

| Method | Return Type | Description |
|---------|--------|------|
| `load(url: string)` | Promise\<void\> | Loads an image from the specified URL and displays it as a bitmap |
| `clearBitmapBuffer()` | void | Clears the bitmap and any existing Graphics drawing |
| `setBitmapBuffer(width: number, height: number, buffer: Uint8Array)` | void | Clears the existing drawing and sets the RGBA pixel data |

## Difference Between Sprite and Shape

| Feature | Shape | Sprite |
|------|-------|--------|
| Child objects | No | Yes |
| Interaction | None | Clicks and other input |
| Performance | Lightweight | Slightly heavier |
| Use cases | Static backgrounds, decorations | Buttons, containers |

## Loading Images (Recommended)

Use `await shape.load(url)` to load an image. Whether you assign a URL to `src` or call `load()`, the Shape dispatches `Event.COMPLETE` (`complete`) when the image finishes loading.

| Use case | Recommended API | Notes |
|------|---------|------|
| Load a single image | `shape.load(url)` | Loads an image from the specified URL and displays it as a bitmap |
| Tile an image | `graphics.beginBitmapFill(bitmapData, matrix?, repeat?, smooth?)` | Set `repeat` to `true` to tile the image |
| Fill a shape with an image | `graphics.beginBitmapFill(bitmapData, ...)` | Fills a rectangle, circle, or other shape with a bitmap |

Each time you read `shape.bitmapData`, you get a new object that shares the original image's pixel array. For a Shape containing only vector graphics, `bitmapData.buffer` is `null`.

### BitmapData

Create a bitmap with `new next2d.display.BitmapData(width, height)`. Both dimensions default to 0. You can use pixels from an image or a canvas for a [bitmap fill](/en/reference/player/shape#bitmap-fill).

| Property | Type | Description |
|-----------|------|------|
| `width`, `height` | number | Width and height of the image in pixels |
| `buffer` | Uint8Array \| null | Pixel data in RGBA order. Initially null |
| `image` | HTMLImageElement \| null | Copies the pixels and dimensions from a loaded image (write-only) |
| `canvas` | HTMLCanvasElement \| null | Copies the pixels and dimensions from a canvas (write-only) |

Use `bitmapData.clone()` to copy the pixel array as well.

## Usage Examples

### Basic Drawing

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();

// Filled rectangle
shape.graphics.beginFill(0x3498db);
shape.graphics.drawRect(0, 0, 150, 100);
shape.graphics.endFill();

stage.addChild(shape);
```

### Compound Shape Drawing

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

// Background
g.beginFill(0xecf0f1);
g.drawRoundRect(0, 0, 200, 150, 10, 10);
g.endFill();

// Border
g.lineStyle(2, 0x2c3e50);
g.drawRoundRect(0, 0, 200, 150, 10, 10);
g.endLine();

// Inner decoration
g.beginFill(0xe74c3c);
g.drawCircle(100, 75, 30);
g.endFill();

stage.addChild(shape);
```

### Path Drawing

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

g.beginFill(0x9b59b6);

// Draw star shape
g.moveTo(50, 0);
g.lineTo(61, 35);
g.lineTo(98, 35);
g.lineTo(68, 57);
g.lineTo(79, 91);
g.lineTo(50, 70);
g.lineTo(21, 91);
g.lineTo(32, 57);
g.lineTo(2, 35);
g.lineTo(39, 35);
g.lineTo(50, 0);

g.endFill();

stage.addChild(shape);
```

### Bezier Curves

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

g.lineStyle(3, 0x1abc9c);

// Quadratic Bezier curve
g.moveTo(0, 100);
g.curveTo(50, 0, 100, 100);  // control point, end point

g.curveTo(150, 200, 200, 100);
g.endLine();

stage.addChild(shape);
```

### Gradient Background

```typescript
const { Shape, stage } = next2d.display;
const { Matrix } = next2d.geom;

const shape = new Shape();
const g = shape.graphics;

// Matrix for gradient
const matrix = new Matrix();
matrix.createGradientBox(
    stage.stageWidth,
    stage.stageHeight,
    Math.PI / 2,  // 90 degrees (vertical)
    0, 0
);

// Radial gradient
g.beginGradientFill(
    "radial",
    [0x667eea, 0x764ba2],
    [1, 1],
    [0, 255],
    matrix
);
g.drawRect(0, 0, stage.stageWidth, stage.stageHeight);
g.endFill();

// Place at back
stage.addChildAt(shape, 0);
```

### Dynamic Redrawing

```typescript
const { Shape, stage } = next2d.display;
const { Event } = next2d.events;

const shape = stage.addChild(new Shape());
let angle = 0;

// Redraw each frame
stage.addEventListener(Event.ENTER_FRAME, () => {
    const g = shape.graphics;

    // Clear previous drawing
    g.clear();

    // Draw at new position
    const x = 200 + Math.cos(angle) * 100;
    const y = 150 + Math.sin(angle) * 100;

    g.beginFill(0xe74c3c);
    g.drawCircle(x, y, 20);
    g.endFill();

    angle += 0.05;
});
```

### Composed of Multiple Shapes

```typescript
const { Shape, stage } = next2d.display;

// Background layer
const bgShape = new Shape();
bgShape.graphics.beginFill(0x2c3e50);
bgShape.graphics.drawRect(0, 0, 400, 300);
bgShape.graphics.endFill();

// Decoration layer
const decorShape = new Shape();
decorShape.graphics.beginFill(0x3498db, 0.5);
decorShape.graphics.drawCircle(100, 100, 80);
decorShape.graphics.drawCircle(300, 200, 60);
decorShape.graphics.endFill();

// Front layer
const frontShape = new Shape();
frontShape.graphics.lineStyle(2, 0xecf0f1);
frontShape.graphics.drawRect(50, 50, 300, 200);
frontShape.graphics.endLine();

stage.addChild(bgShape);
stage.addChild(decorShape);
stage.addChild(frontShape);
```

## Performance Tips

- If only the position changes, draw the shape once and update `x` and `y`. When redrawing, use `graphics.clear()` to clear the previous shape.
- Use `beginBitmapFill()` to fill an area by repeating a single image.
- To display many copies of a shape or image at different positions or angles, such as bullets or particles, draw them together with [ShapeBatch](/en/reference/player/shape-batch).

### Path Caching in graphics

Separate Shape objects can reuse a cache entry when their drawing commands (including fills and strokes), rendering scale, and other settings match. Changing the fill color produces a different drawing even if the path is identical. The GPU still draws the shape when the player reuses a cache entry.

Changing `x`, `y`, `rotation`, or `alpha` preserves the cache. Changing `scaleX` or `scaleY` creates a new cache entry for that scale.

```typescript
const { Shape, stage } = next2d.display;
const { Matrix } = next2d.geom;

for (const x of [50, 150]) {
    const shape = new Shape();
    shape.graphics.beginFill(0x3498db).drawCircle(0, 0, 40).endFill();
    shape.x = x;
    shape.y = 50;
    shape.cacheAsBitmap = new Matrix();
    stage.addChild(shape);
}
```

In most cases, use [`cacheAsBitmap`](/en/reference/player/display-object#cacheasbitmap-example) at 1× scale. The matrix scale also affects the display size. Setting the matrix scale to 2 and both `scaleX` and `scaleY` to 0.5 restores the original display size and cache resolution.

## Graphics Class

The Graphics class provides a drawing API for rendering vector graphics. Access it through the Shape.graphics property.

| Property | Type | Description |
|-----------|------|------|
| `isDrawable` | boolean | Whether there is a shape to draw (read-only) |
| `xMin`, `yMin` | number | Coordinates of the left and top edges of the drawing bounds |
| `xMax`, `yMax` | number | Coordinates of the right and bottom edges of the drawing bounds |

### Fill Methods

| Method | Description |
|---------|------|
| `beginFill(color: string \| number = 0, alpha = 1)` | Starts a solid color fill. Specify the color as a number or string |
| `beginGradientFill(type, colors, alphas, ratios, matrix?, spreadMethod?, interpolationMethod?, focalPointRatio?)` | Starts a gradient fill |
| `beginBitmapFill(bitmapData, matrix?, repeat?, smooth?)` | Starts a bitmap fill |
| `endFill()` | Ends the current fill |

#### beginGradientFill Parameters

| Parameter | Type | Description |
|-----------|------|------|
| `type` | string | "linear" or "radial" |
| `colors` | number[] \| string[] | Array of colors (numbers or strings) |
| `alphas` | number[] | Alpha value for each color (0-1) |
| `ratios` | number[] | Position of each color (0-255) |
| `matrix` | Matrix \| null | Transformation matrix for the gradient (default: null) |
| `spreadMethod` | string | "pad", "reflect", "repeat" (default: "pad") |
| `interpolationMethod` | string | "rgb" or "linearRGB" (default: "rgb") |
| `focalPointRatio` | number | Focal point position for radial gradients (-1 to 1) |

### Line Style Methods

| Method | Description |
|---------|------|
| `lineStyle(thickness?, color?, alpha?, caps?, joints?, miterLimit?)` | Sets the line style |
| `lineGradientStyle(type, colors, alphas, ratios, matrix?, spreadMethod?, interpolationMethod?, focalPointRatio?)` | Sets a gradient line style |
| `lineBitmapStyle(bitmapData, matrix?, repeat?, smooth?)` | Sets a bitmap line style |
| `endLine()` | Ends the line style |

Before calling `lineGradientStyle()` or `lineBitmapStyle()`, use `lineStyle()` to set the line thickness and other stroke properties.

#### lineStyle Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|------|
| `thickness` | number | 1 | Line thickness in pixels. 0 or less means no line |
| `color` | string \| number | 0 | Line color |
| `alpha` | number | 1 | Alpha transparency (0-1) |
| `caps` | string | "round" | "none", "round", "square" |
| `joints` | string | "round" | "bevel", "miter", "round" |
| `miterLimit` | number | 3 | Miter joint limit |

### Path Methods

| Method | Description |
|---------|------|
| `moveTo(x: number, y: number)` | Moves the drawing position |
| `lineTo(x: number, y: number)` | Draws a line from current position to specified coordinates |
| `curveTo(controlX, controlY, anchorX, anchorY)` | Draws a quadratic Bezier curve |
| `cubicCurveTo(controlX1, controlY1, controlX2, controlY2, anchorX, anchorY)` | Draws a cubic Bezier curve |

### Shape Methods

| Method | Description |
|---------|------|
| `drawRect(x, y, width, height)` | Draws a rectangle |
| `drawRoundRect(x, y, width, height, ellipseWidth, ellipseHeight?)` | Draws a rounded rectangle |
| `drawCircle(x, y, radius)` | Draws a circle |
| `drawEllipse(x, y, width, height)` | Draws an ellipse |

### Utility Methods

| Method | Description |
|---------|------|
| `clear()` | Clears all drawing commands |
| `clone()` | Clones the Graphics object |
| `copyFrom(source: Graphics)` | Copies drawing commands from another Graphics |

Use `clone()` and `copyFrom()` to duplicate shapes drawn with Graphics methods. For shapes from loaded animations, these methods may fail to copy the drawing.

### Detailed Usage Examples

#### Linear Gradient

```typescript
const { Shape, stage } = next2d.display;
const { Matrix } = next2d.geom;

const shape = new Shape();
const g = shape.graphics;

const matrix = new Matrix();
matrix.createGradientBox(200, 100, 0, 0, 0);  // width, height, rotation, x, y

g.beginGradientFill(
    "linear",                    // type
    [0xff0000, 0x00ff00, 0x0000ff],  // colors
    [1, 1, 1],                   // alphas
    [0, 127, 255],               // ratios
    matrix
);
g.drawRect(0, 0, 200, 100);
g.endFill();

stage.addChild(shape);
```

#### Cubic Bezier Curve

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

g.lineStyle(2, 0x3498db);

// Smooth S-curve
g.moveTo(0, 100);
g.cubicCurveTo(
    50, 0,     // control point 1
    150, 200,  // control point 2
    200, 100   // end point
);
g.endLine();

stage.addChild(shape);
```

#### Bitmap Fill

```typescript
const { Shape, stage } = next2d.display;

// Create a sample tile image
const tile = document.createElement("canvas");
tile.width = tile.height = 32;
const ctx = tile.getContext("2d");
if (ctx) {
    ctx.fillStyle = "#3498db";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillRect(16, 16, 16, 16);
}

const textureShape = new Shape();
await textureShape.load(tile.toDataURL());

// Use the loaded bitmapData for bitmap fill
const shape = new Shape();
const g = shape.graphics;

g.beginBitmapFill(textureShape.bitmapData, null, true, true);
g.drawRect(0, 0, 400, 300);
g.endFill();

stage.addChild(shape);
```

#### Gradient Line

```typescript
const { Shape, stage } = next2d.display;
const { Matrix } = next2d.geom;

const shape = new Shape();
const g = shape.graphics;

const matrix = new Matrix();
matrix.createGradientBox(200, 200, 0, 0, 0);

g.lineStyle(5);
g.lineGradientStyle(
    "linear",
    [0xff0000, 0x0000ff],
    [1, 1],
    [0, 255],
    matrix
);

g.moveTo(10, 10);
g.lineTo(190, 10);
g.lineTo(190, 190);
g.lineTo(10, 190);
g.lineTo(10, 10);
g.endLine();

stage.addChild(shape);
```

#### Complex Shape Composition

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

// Outer rectangle (filled)
g.beginFill(0x2c3e50);
g.drawRoundRect(0, 0, 200, 150, 15, 15);
g.endFill();

// Inner circle (different color fill)
g.beginFill(0xe74c3c);
g.drawCircle(100, 75, 40);
g.endFill();

// Decorative lines
g.lineStyle(2, 0xecf0f1);
g.moveTo(20, 20);
g.lineTo(180, 20);
g.moveTo(20, 130);
g.lineTo(180, 130);
g.endLine();

stage.addChild(shape);
```

## Related

- [DisplayObject](/en/reference/player/display-object)
- [ShapeBatch](/en/reference/player/shape-batch)
- [Sprite](/en/reference/player/sprite)
- [Filters](/en/reference/player/filters)
