# 滤镜

Next2D Player 提供各种可应用于 DisplayObject 的视觉滤镜。

## 应用滤镜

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

使用 `filters = null` 清除代码中设置的滤镜后，如果时间轴上设置了滤镜，就会恢复时间轴上的效果。要同时清除时间轴上的效果，请指定 `filters = []`。

为 Sprite 和 MovieClip 设置 `cacheAsBitmap` 后，对象自身的滤镜效果将不会显示。在 Shape 和 TextField 上，两者可以同时使用。要为 ShapeBatch 添加效果，请在父级 Sprite 上设置滤镜。

## 可用滤镜

| 滤镜 | 说明 |
|-----------|------|
| BlurFilter | 模糊效果 |
| DropShadowFilter | 投影效果 |
| GlowFilter | 发光效果 |
| BevelFilter | 斜角效果 |
| ColorMatrixFilter | 颜色矩阵变换 |
| ConvolutionFilter | 卷积效果 |
| DisplacementMapFilter | 位移贴图效果 |
| GradientBevelFilter | 渐变斜角效果 |
| GradientGlowFilter | 渐变发光效果 |

### 通用方法

| 方法 | 说明 |
|---------|------|
| `canApplyFilter()` | 返回当前设置下能否应用滤镜 |
| `clone()` | 复制滤镜 |
| `getBounds(bounds: Float32Array)` | 返回包含滤镜效果的绘制范围。传入的数组（左、上、右、下）可能会被更新 |

对于使用模糊效果的滤镜，只要 `blurX`、`blurY` 或 `quality` 中有一项为 0，整个滤镜效果就会失效。如果有 `strength` 属性，请将其设为至少 1。`quality` 和 `strength` 均按整数处理，例如将 `strength` 设为 0.5 时，实际值为 0。

---

## BlurFilter

应用模糊效果。请将 `blurX`、`blurY` 和 `quality` 均设为正值。

```typescript
const { BlurFilter } = next2d.filters;

const filter = new BlurFilter(4, 4, 1);
```

### 属性

| 属性 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| blurX | number | 4 | 水平模糊量（0-255） |
| blurY | number | 4 | 垂直模糊量（0-255） |
| quality | IFilterQuality | 1 | 执行模糊的次数（0～15 的整数） |

---

## DropShadowFilter

应用投影效果。`alpha` 为 0 时无效。

```typescript
const { DropShadowFilter } = next2d.filters;

const filter = new DropShadowFilter(
    4, 45, 0x000000, 0.8, // distance, angle, color, alpha
    4, 4, 1, 1,           // blurX, blurY, strength, quality
    false, false, false   // inner, knockout, hideObject
);
```

### 属性

| 属性 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| alpha | number | 1 | 阴影的 Alpha 值（0-1） |
| angle | number | 45 | 阴影的角度（度），取除以 360 的余数 |
| blurX | number | 4 | 水平模糊量（0-255） |
| blurY | number | 4 | 垂直模糊量（0-255） |
| color | number | 0 | 阴影的颜色（0x000000-0xFFFFFF） |
| distance | number | 4 | 阴影的偏移距离（-255 到 255 像素） |
| hideObject | boolean | false | 指示对象是否被隐藏 |
| inner | boolean | false | 指定阴影是否为内阴影 |
| knockout | boolean | false | 指定对象是否具有挖空效果 |
| quality | IFilterQuality | 1 | 执行模糊的次数（0～15 的整数） |
| strength | number | 1 | 效果强度（0～255 的整数） |

---

## GlowFilter

应用发光效果。`alpha` 为 0 时无效。

```typescript
const { GlowFilter } = next2d.filters;

const filter = new GlowFilter(
    0xff8800, 1, 8, 8, // color, alpha, blurX, blurY
    2, 1, false, false // strength, quality, inner, knockout
);
```

### 属性

| 属性 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| alpha | number | 1 | 发光的 Alpha 值（0-1） |
| blurX | number | 4 | 水平模糊量（0-255） |
| blurY | number | 4 | 垂直模糊量（0-255） |
| color | number | 0 | 发光的颜色（0x000000-0xFFFFFF） |
| inner | boolean | false | 指定发光是否为内发光 |
| knockout | boolean | false | 指定对象是否具有挖空效果 |
| quality | IFilterQuality | 1 | 执行模糊的次数（0～15 的整数） |
| strength | number | 1 | 效果强度（0～255 的整数） |

---

## BevelFilter

应用斜角效果。`distance` 为 0 时无效。给 `highlightColor` 和 `shadowColor` 属性赋值时也可以使用字符串。

```typescript
const { BevelFilter } = next2d.filters;

const filter = new BevelFilter(
    4, 45, 0xffffff, 1,    // distance, angle, highlightColor, highlightAlpha
    0x000000, 1, 4, 4,     // shadowColor, shadowAlpha, blurX, blurY
    1, 1, "inner", false   // strength, quality, type, knockout
);
```

### 属性

| 属性 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| angle | number | 45 | 斜角的角度（度），取除以 360 的余数 |
| blurX | number | 4 | 水平模糊量（0-255） |
| blurY | number | 4 | 垂直模糊量（0-255） |
| distance | number | 4 | 斜角的偏移距离（-255 到 255 像素） |
| highlightAlpha | number | 1 | 高光的 Alpha 值（0-1） |
| highlightColor | number | 0xFFFFFF | 斜角的高光颜色（0x000000-0xFFFFFF） |
| knockout | boolean | false | 指定对象是否具有挖空效果 |
| quality | IFilterQuality | 1 | 执行模糊的次数（0～15 的整数） |
| shadowAlpha | number | 1 | 阴影的 Alpha 值（0-1） |
| shadowColor | number | 0 | 斜角的阴影颜色（0x000000-0xFFFFFF） |
| strength | number | 1 | 效果强度（0～255 的整数） |
| type | string | "inner" | 斜角的位置（"inner"、"outer"、"full"） |

---

## ColorMatrixFilter

应用 4x5 颜色矩阵变换。可以调整亮度、对比度、饱和度、色调等。

```typescript
const { ColorMatrixFilter } = next2d.filters;

const filter = new ColorMatrixFilter([
    1, 0, 0, 0, 40,
    0, 1, 0, 0, 40,
    0, 0, 1, 0, 40,
    0, 0, 0, 1, 0
]);
```

### 属性

| 属性 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| matrix | number[] | 单位矩阵 | 包含 20 个元素的数组，用于 4x5 颜色变换 |

### 默认矩阵值（单位矩阵）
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

应用矩阵卷积滤镜效果。可以实现模糊、边缘检测、锐化、浮雕、斜角等效果。请为 `matrix` 指定包含 `matrixX × matrixY` 个元素的数组。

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

### 属性

| 属性 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| alpha | number | 0 | 超出边界的像素的 Alpha 值（0-1） |
| bias | number | 0 | 添加到矩阵变换结果的偏移量（32 位整数） |
| clamp | boolean | true | 指示图像是否应被钳位 |
| color | number | 0 | 超出边界的像素的替换颜色（0x000000-0xFFFFFF） |
| divisor | number | 1 | 矩阵变换期间使用的除数（32 位整数） |
| matrix | number[] \| null | null | 用于矩阵变换的值数组 |
| matrixX | number | 0 | 矩阵的 x 维度（列数，0-15） |
| matrixY | number | 0 | 矩阵的 y 维度（行数，0-15） |
| preserveAlpha | boolean | true | 是否保留 Alpha 通道 |

---

## DisplacementMapFilter

使用 RGBA 像素值使图像变形。使用 [BitmapData](/cn/reference/player/shape#bitmapdata) 时，请分别传入像素数组、宽度和高度。

当 `bitmapBuffer` 为 null，或 `componentX`、`componentY`、`scaleX`、`scaleY` 中任意一项为 0 时，滤镜无效。通道值 1 表示红色，2 表示绿色，4 表示蓝色，8 表示 Alpha。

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

### 属性

| 属性 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| alpha | number | 0 | 位移超出边界时使用的 Alpha 值（0-1） |
| bitmapBuffer | Uint8Array \| null | null | 包含位移贴图数据的缓冲区 |
| bitmapHeight | number | 0 | 位移贴图图像的高度 |
| bitmapWidth | number | 0 | 位移贴图图像的宽度 |
| color | number | 0 | 用于超出边界位移的颜色（0x000000-0xFFFFFF） |
| componentX | 0 \| 1 \| 2 \| 4 \| 8 | 0 | 用于 X 方向位移的颜色通道 |
| componentY | 0 \| 1 \| 2 \| 4 \| 8 | 0 | 用于 Y 方向位移的颜色通道 |
| mapPointX | number | 0 | 贴图点的 X 偏移 |
| mapPointY | number | 0 | 贴图点的 Y 偏移 |
| mode | string | "wrap" | 滤镜的模式（"wrap"、"clamp"、"ignore"、"color"） |
| scaleX | number | 0 | 缩放 x 位移结果的乘数（-65535 到 65535） |
| scaleY | number | 0 | 缩放 y 位移结果的乘数（-65535 到 65535） |

---

## GradientBevelFilter

应用渐变斜角效果。请将 `distance` 设为正值，并同时指定 `colors`、`alphas` 和 `ratios` 三个数组。

```typescript
const { GradientBevelFilter } = next2d.filters;

const filter = new GradientBevelFilter(
    4, 45, [0x003366, 0xffffff], [1, 1], [0, 255], // distance, angle, colors, alphas, ratios
    4, 4, 1, 1, "inner", false                    // blurX, blurY, strength, quality, type, knockout
);
```

### 属性

| 属性 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| alphas | number[] \| null | null | 与颜色数组中各颜色对应的 Alpha 值数组（每个值 0-1） |
| angle | number | 45 | 斜角的角度（度），取除以 360 的余数 |
| blurX | number | 4 | 水平模糊量（0-255） |
| blurY | number | 4 | 垂直模糊量（0-255） |
| colors | number[] \| null | null | 用于渐变的 RGB 十六进制颜色值数组 |
| distance | number | 4 | 斜角的偏移距离（-255 到 255 像素） |
| knockout | boolean | false | 指定对象是否具有挖空效果 |
| quality | IFilterQuality | 1 | 执行模糊的次数（0～15 的整数） |
| ratios | number[] \| null | null | 相应颜色的颜色分布比例数组（每个值 0-255） |
| strength | number | 1 | 效果强度（0～255 的整数） |
| type | string | "inner" | 斜角的位置（"inner"、"outer"、"full"） |

---

## GradientGlowFilter

应用渐变发光效果。请将 `distance` 设为正值，并同时指定 `colors`、`alphas` 和 `ratios` 三个数组。

```typescript
const { GradientGlowFilter } = next2d.filters;

const filter = new GradientGlowFilter(
    4, 45, [0x003366, 0xffffff], [1, 1], [0, 255], // distance, angle, colors, alphas, ratios
    4, 4, 1, 1, "outer", false                    // blurX, blurY, strength, quality, type, knockout
);
```

### 属性

| 属性 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| alphas | number[] \| null | null | 与颜色数组中各颜色对应的 Alpha 值数组（每个值 0-1） |
| angle | number | 45 | 发光的角度（度），取除以 360 的余数 |
| blurX | number | 4 | 水平模糊量（0-255） |
| blurY | number | 4 | 垂直模糊量（0-255） |
| colors | number[] \| null | null | 用于渐变的 RGB 十六进制颜色值数组 |
| distance | number | 4 | 发光的偏移距离（-255 到 255 像素） |
| knockout | boolean | false | 指定对象是否具有挖空效果 |
| quality | IFilterQuality | 1 | 执行模糊的次数（0～15 的整数） |
| ratios | number[] \| null | null | 相应颜色的颜色分布比例数组（每个值 0-255） |
| strength | number | 1 | 效果强度（0～255 的整数） |
| type | string | "outer" | 发光的位置（"inner"、"outer"、"full"） |

---

## 使用示例

### 按钮悬停效果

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

### 带阴影的文本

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

### 组合滤镜

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { GlowFilter, DropShadowFilter, BlurFilter } = next2d.filters;

const sprite = stage.addChild(new Sprite());
const shape = sprite.addChild(new Shape());
shape.graphics.beginFill(0x3498db).drawRect(30, 30, 120, 60).endFill();

sprite.filters = [
    // 外发光
    new GlowFilter(0x0088ff, 0.8, 15, 15, 2, 1, false),
    // 投影
    new DropShadowFilter(4, 45, 0x000000, 0.6, 4, 4),
    // 轻微模糊
    new BlurFilter(1, 1, 1)
];
```

### 使用 ColorMatrixFilter 实现灰度

```typescript
const { Shape, stage } = next2d.display;
const { ColorMatrixFilter } = next2d.filters;

const shape = stage.addChild(new Shape());
shape.graphics.beginFill(0xff8800).drawCircle(80, 80, 50).endFill();

// 灰度转换矩阵
const grayscaleMatrix = [
    0.299, 0.587, 0.114, 0, 0,
    0.299, 0.587, 0.114, 0, 0,
    0.299, 0.587, 0.114, 0, 0,
    0,     0,     0,     1, 0
];

shape.filters = [new ColorMatrixFilter(grayscaleMatrix)];
```

### 渐变发光效果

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

## 相关

- [DisplayObject](/cn/reference/player/display-object)
- [MovieClip](/cn/reference/player/movie-clip)
