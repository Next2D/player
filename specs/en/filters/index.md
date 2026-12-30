# Filters

Next2D Player provides various visual filters that can be applied to DisplayObjects.

## Applying Filters

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { DropShadowFilter, GlowFilter } = next2d.filters;

const sprite = new Sprite();
const shape = sprite.addChild(new Shape());
shape.graphics.beginFill(0x3498db).drawRect(30, 30, 120, 60).endFill();

sprite.filters = [
    new DropShadowFilter(4, 45, 0x000000, 0.5),
    new GlowFilter(0xff0000, 1, 8, 8)
];
stage.addChild(sprite);
```

Set `filters = null` to clear filters assigned in code and restore any filters set on the timeline. To remove the timeline effects as well, set `filters = []`.

When you set `cacheAsBitmap` on a Sprite or MovieClip, its own filters have no visible effect. Shape and TextField support both features together. To apply an effect to a ShapeBatch, set the filters on its parent Sprite.

## Available Filters

| Filter | Description |
|-----------|------|
| BlurFilter | Blur effect |
| DropShadowFilter | Drop shadow effect |
| GlowFilter | Glow effect |
| BevelFilter | Bevel effect |
| ColorMatrixFilter | Color matrix transformation |
| ConvolutionFilter | Convolution effect |
| DisplacementMapFilter | Displacement map effect |
| GradientBevelFilter | Gradient bevel effect |
| GradientGlowFilter | Gradient glow effect |

### Common Methods

| Method | Description |
|---------|------|
| `canApplyFilter()` | Returns whether the filter can be applied with the current settings |
| `clone()` | Creates a copy of the filter |
| `getBounds(bounds: Float32Array)` | Returns the drawing bounds including the effect. May modify the supplied array (left, top, right, bottom) |

For filters that use blur, setting any of `blurX`, `blurY`, or `quality` to 0 disables the entire effect. If the filter has a `strength` property, set it to at least 1. The player treats `quality` and `strength` as integers. For example, a `strength` of 0.5 becomes 0.

---

## BlurFilter

Applies a blur effect. Set `blurX`, `blurY`, and `quality` to positive values.

```typescript
const { BlurFilter } = next2d.filters;

const filter = new BlurFilter(4, 4, 1);
```

### Properties

| Property | Type | Default | Description |
|-----------|------|----------|------|
| blurX | number | 4 | The amount of horizontal blur (0-255) |
| blurY | number | 4 | The amount of vertical blur (0-255) |
| quality | IFilterQuality | 1 | The number of times to perform the blur (integer from 0 to 15) |

---

## DropShadowFilter

Applies a drop shadow effect. Setting `alpha` to 0 disables the effect.

```typescript
const { DropShadowFilter } = next2d.filters;

const filter = new DropShadowFilter(
    4, 45, 0x000000, 0.8, // distance, angle, color, alpha
    4, 4, 1, 1,           // blurX, blurY, strength, quality
    false, false, false   // inner, knockout, hideObject
);
```

### Properties

| Property | Type | Default | Description |
|-----------|------|----------|------|
| alpha | number | 1 | The alpha transparency value for the shadow (0-1) |
| angle | number | 45 | The angle of the shadow in degrees, using the remainder after division by 360 |
| blurX | number | 4 | The amount of horizontal blur (0-255) |
| blurY | number | 4 | The amount of vertical blur (0-255) |
| color | number | 0 | The color of the shadow (0x000000-0xFFFFFF) |
| distance | number | 4 | The offset distance for the shadow (-255 to 255 pixels) |
| hideObject | boolean | false | Indicates whether or not the object is hidden |
| inner | boolean | false | Specifies whether the shadow is an inner shadow |
| knockout | boolean | false | Specifies whether the object has a knockout effect |
| quality | IFilterQuality | 1 | The number of times to perform the blur (integer from 0 to 15) |
| strength | number | 1 | Effect strength (integer from 0 to 255) |

---

## GlowFilter

Applies a glow effect. Setting `alpha` to 0 disables the effect.

```typescript
const { GlowFilter } = next2d.filters;

const filter = new GlowFilter(
    0xff8800, 1, 8, 8, // color, alpha, blurX, blurY
    2, 1, false, false // strength, quality, inner, knockout
);
```

### Properties

| Property | Type | Default | Description |
|-----------|------|----------|------|
| alpha | number | 1 | The alpha transparency value for the glow (0-1) |
| blurX | number | 4 | The amount of horizontal blur (0-255) |
| blurY | number | 4 | The amount of vertical blur (0-255) |
| color | number | 0 | The color of the glow (0x000000-0xFFFFFF) |
| inner | boolean | false | Specifies whether the glow is an inner glow |
| knockout | boolean | false | Specifies whether the object has a knockout effect |
| quality | IFilterQuality | 1 | The number of times to perform the blur (integer from 0 to 15) |
| strength | number | 1 | Effect strength (integer from 0 to 255) |

---

## BevelFilter

Applies a bevel effect. Setting `distance` to 0 disables the effect. You can also assign strings to the `highlightColor` and `shadowColor` properties.

```typescript
const { BevelFilter } = next2d.filters;

const filter = new BevelFilter(
    4, 45, 0xffffff, 1,    // distance, angle, highlightColor, highlightAlpha
    0x000000, 1, 4, 4,     // shadowColor, shadowAlpha, blurX, blurY
    1, 1, "inner", false   // strength, quality, type, knockout
);
```

### Properties

| Property | Type | Default | Description |
|-----------|------|----------|------|
| angle | number | 45 | The angle of the bevel in degrees, using the remainder after division by 360 |
| blurX | number | 4 | The amount of horizontal blur (0-255) |
| blurY | number | 4 | The amount of vertical blur (0-255) |
| distance | number | 4 | The offset distance for the bevel (-255 to 255 pixels) |
| highlightAlpha | number | 1 | The alpha transparency value for the highlight color (0-1) |
| highlightColor | number | 0xFFFFFF | The highlight color of the bevel (0x000000-0xFFFFFF) |
| knockout | boolean | false | Specifies whether the object has a knockout effect |
| quality | IFilterQuality | 1 | The number of times to perform the blur (integer from 0 to 15) |
| shadowAlpha | number | 1 | The alpha transparency value for the shadow color (0-1) |
| shadowColor | number | 0 | The shadow color of the bevel (0x000000-0xFFFFFF) |
| strength | number | 1 | Effect strength (integer from 0 to 255) |
| type | string | "inner" | The placement of the bevel ("inner", "outer", "full") |

---

## ColorMatrixFilter

Applies a 4x5 color matrix transformation. Can adjust brightness, contrast, saturation, hue, and more.

```typescript
const { ColorMatrixFilter } = next2d.filters;

const filter = new ColorMatrixFilter([
    1, 0, 0, 0, 40,
    0, 1, 0, 0, 40,
    0, 0, 1, 0, 40,
    0, 0, 0, 1, 0
]);
```

### Properties

| Property | Type | Default | Description |
|-----------|------|----------|------|
| matrix | number[] | Identity matrix | An array of 20 items for 4x5 color transform |

### Default Matrix Value (Identity Matrix)
```typescript
[
    1, 0, 0, 0, 0,
    0, 1, 0, 0, 0,
    0, 0, 1, 0, 0,
    0, 0, 0, 1, 0
]
```

---

## ConvolutionFilter

Applies a matrix convolution filter for effects such as blur, edge detection, sharpening, embossing, and beveling. Supply an array of `matrixX × matrixY` elements for `matrix`.

```typescript
const { ConvolutionFilter } = next2d.filters;

const filter = new ConvolutionFilter(
    3, 3, [             // matrixX, matrixY, matrix
         0, -1,  0,
        -1,  5, -1,
         0, -1,  0
    ], 1, 0,            // divisor, bias
    true, true, 0, 0    // preserveAlpha, clamp, color, alpha
);
```

### Properties

| Property | Type | Default | Description |
|-----------|------|----------|------|
| alpha | number | 0 | The alpha transparency value for out-of-bounds pixels (0-1) |
| bias | number | 0 | The amount of bias to add to the result of the matrix transformation (32-bit integer) |
| clamp | boolean | true | Indicates whether the image should be clamped |
| color | number | 0 | The hexadecimal color to substitute for out-of-bounds pixels (0x000000-0xFFFFFF) |
| divisor | number | 1 | The divisor used during matrix transformation (32-bit integer) |
| matrix | number[] \| null | null | An array of values used for matrix transformation |
| matrixX | number | 0 | The x dimension of the matrix (number of columns, 0-15) |
| matrixY | number | 0 | The y dimension of the matrix (number of rows, 0-15) |
| preserveAlpha | boolean | true | Indicates if the alpha channel is preserved without the filter effect |

---

## DisplacementMapFilter

Distorts an image using RGBA pixel values. When using [BitmapData](/en/reference/player/shape#bitmapdata), pass the pixel array, width, and height separately.

The effect is disabled if `bitmapBuffer` is null or any of `componentX`, `componentY`, `scaleX`, or `scaleY` is 0. The channel values are 1 for red, 2 for green, 4 for blue, and 8 for alpha.

```typescript
const { BitmapData } = next2d.display;
const { DisplacementMapFilter } = next2d.filters;

const map = new BitmapData(2, 2);
map.buffer = new Uint8Array([
    0,   0,   0, 255, 255, 0,   0, 255,
    0,   255, 0, 255, 255, 255, 0, 255
]);

const filter = new DisplacementMapFilter(
    map.buffer, map.width, map.height,
    0, 0, 1, 2,          // mapPointX, mapPointY, componentX, componentY
    16, 16, "wrap", 0, 0 // scaleX, scaleY, mode, color, alpha
);
```

### Properties

| Property | Type | Default | Description |
|-----------|------|----------|------|
| alpha | number | 0 | The alpha transparency value for out-of-bounds displacements (0-1) |
| bitmapBuffer | Uint8Array \| null | null | A buffer containing the displacement map data |
| bitmapHeight | number | 0 | The height of the displacement map image |
| bitmapWidth | number | 0 | The width of the displacement map image |
| color | number | 0 | The color to use for out-of-bounds displacements (0x000000-0xFFFFFF) |
| componentX | 0 \| 1 \| 2 \| 4 \| 8 | 0 | The color channel to use in the map image to displace the x result |
| componentY | 0 \| 1 \| 2 \| 4 \| 8 | 0 | The color channel to use in the map image to displace the y result |
| mapPointX | number | 0 | The X offset of the map point |
| mapPointY | number | 0 | The Y offset of the map point |
| mode | string | "wrap" | The mode for the filter ("wrap", "clamp", "ignore", "color") |
| scaleX | number | 0 | The multiplier to scale the x displacement result (-65535 to 65535) |
| scaleY | number | 0 | The multiplier to scale the y displacement result (-65535 to 65535) |

---

## GradientBevelFilter

Applies a gradient bevel effect. Set `distance` to a positive value and supply all three arrays (`colors`, `alphas`, and `ratios`).

```typescript
const { GradientBevelFilter } = next2d.filters;

const filter = new GradientBevelFilter(
    4, 45, [0x003366, 0xffffff], [1, 1], [0, 255], // distance, angle, colors, alphas, ratios
    4, 4, 1, 1, "inner", false                    // blurX, blurY, strength, quality, type, knockout
);
```

### Properties

| Property | Type | Default | Description |
|-----------|------|----------|------|
| alphas | number[] \| null | null | An array of alpha transparency values for the corresponding colors (each value 0-1) |
| angle | number | 45 | The angle of the bevel in degrees, using the remainder after division by 360 |
| blurX | number | 4 | The amount of horizontal blur (0-255) |
| blurY | number | 4 | The amount of vertical blur (0-255) |
| colors | number[] \| null | null | An array of RGB hexadecimal color values to use in the gradient |
| distance | number | 4 | The offset distance for the bevel (-255 to 255 pixels) |
| knockout | boolean | false | Specifies whether the object has a knockout effect |
| quality | IFilterQuality | 1 | The number of times to perform the blur (integer from 0 to 15) |
| ratios | number[] \| null | null | An array of color distribution ratios for the corresponding colors (each value 0-255) |
| strength | number | 1 | Effect strength (integer from 0 to 255) |
| type | string | "inner" | The placement of the bevel ("inner", "outer", "full") |

---

## GradientGlowFilter

Applies a gradient glow effect. Set `distance` to a positive value and supply all three arrays (`colors`, `alphas`, and `ratios`).

```typescript
const { GradientGlowFilter } = next2d.filters;

const filter = new GradientGlowFilter(
    4, 45, [0x003366, 0xffffff], [1, 1], [0, 255], // distance, angle, colors, alphas, ratios
    4, 4, 1, 1, "outer", false                    // blurX, blurY, strength, quality, type, knockout
);
```

### Properties

| Property | Type | Default | Description |
|-----------|------|----------|------|
| alphas | number[] \| null | null | An array of alpha transparency values for the corresponding colors (each value 0-1) |
| angle | number | 45 | The angle of the glow in degrees, using the remainder after division by 360 |
| blurX | number | 4 | The amount of horizontal blur (0-255) |
| blurY | number | 4 | The amount of vertical blur (0-255) |
| colors | number[] \| null | null | An array of RGB hexadecimal color values to use in the gradient |
| distance | number | 4 | The offset distance for the glow (-255 to 255 pixels) |
| knockout | boolean | false | Specifies whether the object has a knockout effect |
| quality | IFilterQuality | 1 | The number of times to perform the blur (integer from 0 to 15) |
| ratios | number[] \| null | null | An array of color distribution ratios for the corresponding colors (each value 0-255) |
| strength | number | 1 | Effect strength (integer from 0 to 255) |
| type | string | "outer" | The placement of the glow ("inner", "outer", "full") |

---

## Usage Examples

### Button Hover Effect

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { GlowFilter } = next2d.filters;

const button = new Sprite();
const bg = button.addChild(new Shape());
bg.graphics.beginFill(0x3498db).drawRoundRect(20, 20, 120, 40, 8, 8).endFill();
button.buttonMode = true;
stage.addChild(button);

button.addEventListener(PointerEvent.POINTER_OVER, () => {
    button.filters = [
        new GlowFilter(0x00ff00, 0.8, 10, 10)
    ];
});

button.addEventListener(PointerEvent.POINTER_OUT, () => {
    button.filters = null;
});
```

### Text with Shadow

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;
const { DropShadowFilter } = next2d.filters;

const textField = stage.addChild(new TextField());
textField.width = 180;
textField.height = 40;
textField.text = "Hello World";
textField.filters = [
    new DropShadowFilter(2, 45, 0x000000, 0.5, 2, 2)
];
```

### Combined Filters

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { GlowFilter, DropShadowFilter, BlurFilter } = next2d.filters;

const sprite = stage.addChild(new Sprite());
const shape = sprite.addChild(new Shape());
shape.graphics.beginFill(0x3498db).drawRect(30, 30, 120, 60).endFill();

sprite.filters = [
    // Outer glow
    new GlowFilter(0x0088ff, 0.8, 15, 15, 2, 1, false),
    // Drop shadow
    new DropShadowFilter(4, 45, 0x000000, 0.6, 4, 4),
    // Slight blur
    new BlurFilter(1, 1, 1)
];
```

### Grayscale with ColorMatrixFilter

```typescript
const { Shape, stage } = next2d.display;
const { ColorMatrixFilter } = next2d.filters;

const shape = stage.addChild(new Shape());
shape.graphics.beginFill(0xff8800).drawCircle(80, 80, 50).endFill();

// Grayscale transformation matrix
const grayscaleMatrix = [
    0.299, 0.587, 0.114, 0, 0,
    0.299, 0.587, 0.114, 0, 0,
    0.299, 0.587, 0.114, 0, 0,
    0,     0,     0,     1, 0
];

shape.filters = [new ColorMatrixFilter(grayscaleMatrix)];
```

### Gradient Glow Effect

```typescript
const { Shape, stage } = next2d.display;
const { GradientGlowFilter } = next2d.filters;

const shape = stage.addChild(new Shape());
shape.graphics.beginFill(0xff8800).drawCircle(80, 80, 50).endFill();

shape.filters = [
    new GradientGlowFilter(
        4, 45,
        [0xff0000, 0x00ff00, 0x0000ff], // colors
        [1, 1, 1],                       // alphas
        [0, 128, 255],                   // ratios
        10, 10, 2, 1, "outer", false
    )
];
```

---

## Related

- [DisplayObject](/en/reference/player/display-object)
- [MovieClip](/en/reference/player/movie-clip)
