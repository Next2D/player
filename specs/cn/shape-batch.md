# ShapeBatch

使用 ShapeBatch，只需一个显示对象就能绘制大量相同的图形或图像。与为每张图像分别创建 Shape 相比，这样可以减少每帧需要处理的显示对象数量，降低 CPU 负载。

> 从 Player 3.36.0 起可用。使用像素数据的 `addBitmapSource()` 和 `setSourceBitmap()` 从 3.37.0 起可用。

## 继承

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

## 工作原理

ShapeBatch 由图形源和实例两部分组成。

| 术语 | 说明 |
|------|------|
| 图形源（source） | 要绘制的内容，可以是 `Graphics` 的绘制命令或 RGBA 像素数据。只要绘制条件相同，就会重复使用缓存 |
| 实例（instance） | 将图形源放到屏幕上生成的一个副本。每个实例都有自己的变换矩阵（位置、缩放、旋转）和可见性设置 |

一个图形源可以生成任意多个实例。通过索引指定实例，索引越大（添加得越晚），绘制时就越靠前。

## 属性

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `isShapeBatch` | boolean | 返回是否具有 ShapeBatch 功能（只读） |
| `numInstances` | number | 实例数量（只读） |
| `matrices` | Float32Array | 各实例的变换矩阵（只读）。每个实例依次占用 `a, b, c, d, tx, ty` 六个值。直接修改数组中的值后，需调用 `invalidate()` |

## 方法

### 图形源操作

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `addSource(graphics: Graphics, resolutionX?: number, resolutionY?: number)` | number | 将绘制命令添加为图形源并返回其索引。分辨率默认为 1，省略 `resolutionY` 时采用 `resolutionX` 的值 |
| `addBitmapSource(width: number, height: number, pixels: Uint8Array)` | number | 将 RGBA 像素数据（宽 × 高 × 4 字节）添加为图形源并返回其索引 |
| `setSourceResolution(index: number, resolutionX: number, resolutionY?: number)` | void | 更改通过 `addSource()` 添加的图形源的分辨率 |
| `setSourceBitmap(index: number, width: number, height: number, pixels: Uint8Array)` | void | 替换通过 `addBitmapSource()` 添加的图形源的像素数据 |
| `invalidateSource(index: number)` | void | 重新绘制图形源的 `Graphics` 后调用此方法，以重建缓存 |

### 实例操作

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `addInstance(sourceIndex: number)` | number | 添加一个实例并返回其索引。初始状态下实例可见，未进行缩放、旋转或平移 |
| `setMatrix(index: number, a: number, b: number, c: number, d: number, tx: number, ty: number)` | void | 设置实例的变换矩阵 |
| `setVisible(index: number, visible: boolean)` | void | 显示或隐藏实例 |
| `setSourceIndex(index: number, sourceIndex: number)` | void | 更改实例使用的图形源 |
| `invalidate()` | void | 直接修改 `matrices` 后调用此方法，使更改生效 |
| `clear()` | void | 移除所有图形源和实例，并释放缓存 |

ShapeBatch 没有单独移除某个实例的方法。可用 `setVisible(index, false)` 隐藏暂时不用的实例，需要时再复用。

## 使用示例

### 批量绘制相同的图形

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

### 每帧批量移动实例

同时移动大量实例时，可以直接修改 `matrices`，最后只调用一次 `invalidate()`。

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
        matrices[ty] = (matrices[ty] + 2) % 600; // 向下移动，到达底部后回到顶部
    }
    batch.invalidate();
});
```

通过 `addInstance()` 添加实例时，`matrices` 可能会被替换为另一个数组。请在每次使用时从 `batch.matrices` 重新获取，避免一直持有旧的数组引用。数组可能有多余的容量，请使用 `numInstances` 确定循环次数。

### 放大显示

分辨率只决定缓存图像的精细程度，显示大小由 `setMatrix()` 决定。放大显示时，按相同的倍数提高分辨率可以避免图像模糊。

```typescript
const { ShapeBatch, Graphics, stage } = next2d.display;

const graphics = new Graphics();
graphics.beginFill(0x3498db).drawCircle(0, 0, 8).endFill();

const batch  = new ShapeBatch();
const source = batch.addSource(graphics, 3); // 以 3 倍分辨率缓存
const index  = batch.addInstance(source);
batch.setMatrix(index, 3, 0, 0, 3, 100, 100); // 放大到 3 倍显示

stage.addChild(batch);
```

### 使用像素数据

```typescript
const { ShapeBatch, stage } = next2d.display;

const width  = 16;
const height = 16;
const pixels = new Uint8Array(width * height * 4).fill(255); // 白色方块

const batch  = new ShapeBatch();
const source = batch.addBitmapSource(width, height, pixels);
batch.addInstance(source);

stage.addChild(batch);
```

宽度、高度和像素内容相同的图形源，在渲染时会共享同一张图像。

## 限制

- ShapeBatch 不支持 `filters`、`mask`、`scale9Grid` 和 `cacheAsBitmap`，请勿设置这些属性。如果需要滤镜或遮罩，请将 ShapeBatch 放入 `Sprite`，然后在该 `Sprite` 上设置。
- ShapeBatch 不能用作其他显示对象的遮罩。
- 颜色（`colorTransform` / `alpha`）和 `blendMode` 只能为整个 ShapeBatch 统一设置，无法为各个实例单独设置。合成按实例逐个进行，因此实例之间的重叠区域也会受到影响。
- ShapeBatch 不会派发指针事件。要接收点击等事件，请在父级 `Sprite` 上注册侦听器。
- `hitTestPoint(x, y, true)` 会逐个检测实例，但无法获知命中了哪个实例。对于通过 `addBitmapSource()` 添加的图形源，检测范围是包含透明部分的矩形。`hitTestPoint(x, y)` 和 `hitTestObject()` 则使用整个 ShapeBatch 的外接矩形进行检测。

## 如何选择 Shape 和 ShapeBatch

| 用途 | 推荐 |
|------|------|
| 数量较少，或需要为每个对象单独设置颜色、滤镜或事件 | `Shape` / `Sprite` |
| 显示数百个或更多外观相同的对象，如子弹、粒子、地图瓦片等 | `ShapeBatch` |

## 相关

- [Shape](/cn/reference/player/shape)
- [DisplayObject](/cn/reference/player/display-object)
