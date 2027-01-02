# Shape

Shape 是用于绘制矢量图形和位图的轻量级显示对象。它不能容纳子对象。要响应指针操作，请将其添加到 Sprite 中。

## 继承

```mermaid
classDiagram
    DisplayObject <|-- Shape

    class Shape {
        +graphics: Graphics
    }
```

## 属性

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `graphics` | Graphics | 保存此 Shape 对象的矢量绘制命令的 Graphics 对象（只读） |
| `isShape` | boolean | 返回显示对象是否具有 Shape 功能（只读） |
| `isBitmap` | boolean | 位图绘制判断标志 |
| `src` | string | 从指定 URL 加载图像并显示为位图 |
| `bitmapData` | BitmapData | 返回按当前宽度和高度创建的 BitmapData（只读） |
| `namespace` | string | 包含类命名空间的字符串 `"next2d.display.Shape"`（只读） |

## 方法

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `load(url: string)` | Promise\<void\> | 从指定 URL 异步加载图像并显示为位图 |
| `clearBitmapBuffer()` | void | 清除位图以及 Graphics 中已有的绘制内容 |
| `setBitmapBuffer(width: number, height: number, buffer: Uint8Array)` | void | 清除已有的绘制内容并设置 RGBA 格式的像素数据 |

## Sprite 和 Shape 的区别

| 功能 | Shape | Sprite |
|------|-------|--------|
| 子对象 | 不能容纳 | 可以容纳 |
| 交互 | 无 | 可点击等 |
| 性能 | 轻量级 | 稍重 |
| 使用场景 | 静态背景、装饰 | 按钮、容器 |

## 图像加载（推荐）

请使用 `await shape.load(url)` 加载图像。无论是给 `src` 赋值还是调用 `load()`，加载完成后 Shape 都会派发 `Event.COMPLETE`（`complete`）事件。

| 用途 | 推荐 API | 备注 |
|------|---------|------|
| 加载单个图像 | `shape.load(url)` | 从指定 URL 加载图像并显示为位图 |
| 重复绘制图像（平铺） | `graphics.beginBitmapFill(bitmapData, matrix?, repeat?, smooth?)` | `repeat: true` 时以平铺方式重复绘制 |
| 用图像填充 | `graphics.beginBitmapFill(bitmapData, ...)` | 用位图填充矩形、圆形等图形 |

每次读取 `shape.bitmapData` 都会返回一个新对象，其像素数组与原图共享。如果 Shape 仅包含矢量图形，`bitmapData.buffer` 为 `null`。

### BitmapData

使用 `new next2d.display.BitmapData(width, height)` 创建 BitmapData。省略宽度和高度时，两者均为 0。从图像或 Canvas 获取的像素可用于[位图填充](/cn/reference/player/shape#位图填充)。

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `width`, `height` | number | 图像的宽度和高度（像素） |
| `buffer` | Uint8Array \| null | 按 RGBA 顺序排列的像素数据。初始值为 null |
| `image` | HTMLImageElement \| null | 从已加载的图像中获取像素数据和尺寸（只写） |
| `canvas` | HTMLCanvasElement \| null | 从 Canvas 中获取像素数据和尺寸（只写） |

如需同时复制像素数组，请使用 `bitmapData.clone()`。

## 使用示例

### 基本绘制

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();

// 填充矩形
shape.graphics.beginFill(0x3498db);
shape.graphics.drawRect(0, 0, 150, 100);
shape.graphics.endFill();

stage.addChild(shape);
```

### 复合形状绘制

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

// 背景
g.beginFill(0xecf0f1);
g.drawRoundRect(0, 0, 200, 150, 10, 10);
g.endFill();

// 边框
g.lineStyle(2, 0x2c3e50);
g.drawRoundRect(0, 0, 200, 150, 10, 10);
g.endLine();

// 内部装饰
g.beginFill(0xe74c3c);
g.drawCircle(100, 75, 30);
g.endFill();

stage.addChild(shape);
```

### 路径绘制

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

g.beginFill(0x9b59b6);

// 绘制星形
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

### 贝塞尔曲线

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

g.lineStyle(3, 0x1abc9c);

// 二次贝塞尔曲线
g.moveTo(0, 100);
g.curveTo(50, 0, 100, 100);  // 控制点、终点

g.curveTo(150, 200, 200, 100);
g.endLine();

stage.addChild(shape);
```

### 渐变背景

```typescript
const { Shape, stage } = next2d.display;
const { Matrix } = next2d.geom;

const shape = new Shape();
const g = shape.graphics;

// 渐变用的矩阵
const matrix = new Matrix();
matrix.createGradientBox(
    stage.stageWidth,
    stage.stageHeight,
    Math.PI / 2,  // 90 度（垂直方向）
    0, 0
);

// 径向渐变
g.beginGradientFill(
    "radial",
    [0x667eea, 0x764ba2],
    [1, 1],
    [0, 255],
    matrix
);
g.drawRect(0, 0, stage.stageWidth, stage.stageHeight);
g.endFill();

// 置于最底层
stage.addChildAt(shape, 0);
```

### 动态重绘

```typescript
const { Shape, stage } = next2d.display;
const { Event } = next2d.events;

const shape = stage.addChild(new Shape());
let angle = 0;

// 每帧重绘
stage.addEventListener(Event.ENTER_FRAME, () => {
    const g = shape.graphics;

    // 清除之前的绘制内容
    g.clear();

    // 在新位置绘制
    const x = 200 + Math.cos(angle) * 100;
    const y = 150 + Math.sin(angle) * 100;

    g.beginFill(0xe74c3c);
    g.drawCircle(x, y, 20);
    g.endFill();

    angle += 0.05;
});
```

### 由多个 Shape 组成

```typescript
const { Shape, stage } = next2d.display;

// 背景层
const bgShape = new Shape();
bgShape.graphics.beginFill(0x2c3e50);
bgShape.graphics.drawRect(0, 0, 400, 300);
bgShape.graphics.endFill();

// 装饰层
const decorShape = new Shape();
decorShape.graphics.beginFill(0x3498db, 0.5);
decorShape.graphics.drawCircle(100, 100, 80);
decorShape.graphics.drawCircle(300, 200, 60);
decorShape.graphics.endFill();

// 前景层
const frontShape = new Shape();
frontShape.graphics.lineStyle(2, 0xecf0f1);
frontShape.graphics.drawRect(50, 50, 300, 200);
frontShape.graphics.endLine();

stage.addChild(bgShape);
stage.addChild(decorShape);
stage.addChild(frontShape);
```

## 性能提示

- 如果只有位置发生变化，只需绘制一次图形，然后更新 `x` 和 `y`。需要重绘时，请先用 `graphics.clear()` 清除之前的图形。
- 要用同一张图像平铺填充一个区域，请使用 `beginBitmapFill()`。
- 要在不同位置以不同角度显示大量相同的图形或图像（如子弹、粒子），可以使用 [ShapeBatch](/cn/reference/player/shape-batch) 批量绘制。

### graphics 的路径缓存

即使是不同的 Shape，只要绘制内容（包括填充和线条）、绘制倍率等一致，就可以复用缓存。即使路径相同，填充颜色不同也会被视为不同的绘制内容。复用缓存时，GPU 仍会执行绘制。

更改 `x`、`y`、`rotation` 或 `alpha` 时，缓存仍可复用。更改 `scaleX` 或 `scaleY` 时，会按新的缩放倍数创建缓存。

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

[`cacheAsBitmap`](/cn/reference/player/display-object#cacheasbitmap-示例) 通常使用原始倍率。Matrix 的缩放倍数也会影响显示大小。如果将 Matrix 设为 2 倍，将 `scaleX` 和 `scaleY` 设为 0.5，显示大小和缓存分辨率都会恢复到原始倍率。

## Graphics 类

Graphics 类提供用于渲染矢量图形的绘图 API。通过 Shape.graphics 属性访问。

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `isDrawable` | boolean | 是否有可绘制的图形（只读） |
| `xMin`, `yMin` | number | 绘制范围的左边界和上边界坐标 |
| `xMax`, `yMax` | number | 绘制范围的右边界和下边界坐标 |

### 填充方法

| 方法 | 说明 |
|---------|------|
| `beginFill(color: string \| number = 0, alpha = 1)` | 开始纯色填充。颜色可以用数值或字符串指定 |
| `beginGradientFill(type, colors, alphas, ratios, matrix?, spreadMethod?, interpolationMethod?, focalPointRatio?)` | 开始渐变填充 |
| `beginBitmapFill(bitmapData, matrix?, repeat?, smooth?)` | 开始位图填充 |
| `endFill()` | 结束当前填充 |

#### beginGradientFill 参数

| 参数 | 类型 | 说明 |
|-----------|------|------|
| `type` | string | "linear" 或 "radial" |
| `colors` | number[] \| string[] | 颜色数组（数值或字符串） |
| `alphas` | number[] | 每种颜色的 Alpha 值（0-1） |
| `ratios` | number[] | 每种颜色的位置（0-255） |
| `matrix` | Matrix \| null | 渐变的变换矩阵（默认：null） |
| `spreadMethod` | string | "pad"、"reflect"、"repeat"（默认："pad"） |
| `interpolationMethod` | string | "rgb" 或 "linearRGB"（默认："rgb"） |
| `focalPointRatio` | number | 径向渐变的焦点位置（-1 到 1） |

### 线条样式方法

| 方法 | 说明 |
|---------|------|
| `lineStyle(thickness?, color?, alpha?, caps?, joints?, miterLimit?)` | 设置线条样式 |
| `lineGradientStyle(type, colors, alphas, ratios, matrix?, spreadMethod?, interpolationMethod?, focalPointRatio?)` | 设置渐变线条样式 |
| `lineBitmapStyle(bitmapData, matrix?, repeat?, smooth?)` | 设置位图线条样式 |
| `endLine()` | 结束线条样式 |

调用 `lineGradientStyle()` 或 `lineBitmapStyle()` 前，请先用 `lineStyle()` 设置线条粗细等属性。

#### lineStyle 参数

| 参数 | 类型 | 默认值 | 说明 |
|-----------|------|---------|------|
| `thickness` | number | 1 | 线条粗细（像素）。小于等于 0 时不绘制线条 |
| `color` | string \| number | 0 | 线条颜色 |
| `alpha` | number | 1 | 不透明度（0-1） |
| `caps` | string | "round" | "none"、"round"、"square" |
| `joints` | string | "round" | "bevel"、"miter"、"round" |
| `miterLimit` | number | 3 | 斜接限制 |

### 路径方法

| 方法 | 说明 |
|---------|------|
| `moveTo(x: number, y: number)` | 移动绘制位置 |
| `lineTo(x: number, y: number)` | 从当前位置到指定坐标绘制线条 |
| `curveTo(controlX, controlY, anchorX, anchorY)` | 绘制二次贝塞尔曲线 |
| `cubicCurveTo(controlX1, controlY1, controlX2, controlY2, anchorX, anchorY)` | 绘制三次贝塞尔曲线 |

### 形状方法

| 方法 | 说明 |
|---------|------|
| `drawRect(x, y, width, height)` | 绘制矩形 |
| `drawRoundRect(x, y, width, height, ellipseWidth, ellipseHeight?)` | 绘制圆角矩形 |
| `drawCircle(x, y, radius)` | 绘制圆形 |
| `drawEllipse(x, y, width, height)` | 绘制椭圆 |

### 实用方法

| 方法 | 说明 |
|---------|------|
| `clear()` | 清除所有绘制命令 |
| `clone()` | 克隆 Graphics 对象 |
| `copyFrom(source: Graphics)` | 从另一个 Graphics 复制绘制命令 |

`clone()` 和 `copyFrom()` 用于复制通过 Graphics 方法绘制的图形。对于从动画中加载的图形，可能无法复制其绘制内容。

### 详细使用示例

#### 线性渐变

```typescript
const { Shape, stage } = next2d.display;
const { Matrix } = next2d.geom;

const shape = new Shape();
const g = shape.graphics;

const matrix = new Matrix();
matrix.createGradientBox(200, 100, 0, 0, 0);  // 宽度、高度、旋转角度、x、y

g.beginGradientFill(
    "linear",                    // 类型
    [0xff0000, 0x00ff00, 0x0000ff],  // 颜色
    [1, 1, 1],                   // 不透明度
    [0, 127, 255],               // 比例
    matrix
);
g.drawRect(0, 0, 200, 100);
g.endFill();

stage.addChild(shape);
```

#### 三次贝塞尔曲线

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

g.lineStyle(2, 0x3498db);

// 平滑的 S 形曲线
g.moveTo(0, 100);
g.cubicCurveTo(
    50, 0,     // 控制点 1
    150, 200,  // 控制点 2
    200, 100   // 终点
);
g.endLine();

stage.addChild(shape);
```

#### 位图填充

```typescript
const { Shape, stage } = next2d.display;

// 创建用于平铺的示例图像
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

// 使用加载的 bitmapData 进行位图填充
const shape = new Shape();
const g = shape.graphics;

g.beginBitmapFill(textureShape.bitmapData, null, true, true);
g.drawRect(0, 0, 400, 300);
g.endFill();

stage.addChild(shape);
```

#### 渐变线条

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

#### 复杂形状组合

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

// 外部矩形（填充）
g.beginFill(0x2c3e50);
g.drawRoundRect(0, 0, 200, 150, 15, 15);
g.endFill();

// 内部圆形（用另一种颜色填充）
g.beginFill(0xe74c3c);
g.drawCircle(100, 75, 40);
g.endFill();

// 装饰线
g.lineStyle(2, 0xecf0f1);
g.moveTo(20, 20);
g.lineTo(180, 20);
g.moveTo(20, 130);
g.lineTo(180, 130);
g.endLine();

stage.addChild(shape);
```

## 相关

- [DisplayObject](/cn/reference/player/display-object)
- [ShapeBatch](/cn/reference/player/shape-batch)
- [Sprite](/cn/reference/player/sprite)
- [滤镜](/cn/reference/player/filters)
