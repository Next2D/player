# DisplayObject

DisplayObject 是 Next2D Player 中所有显示对象的基类。

## 属性

### 只读属性

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `instanceId` | number | DisplayObject 的唯一实例 ID |
| `isSprite` | boolean | 返回是否具有 Sprite 功能 |
| `isInteractive` | boolean | 返回是否具有 InteractiveObject 功能 |
| `isContainerEnabled` | boolean | 返回显示对象是否具有容器功能 |
| `isTimelineEnabled` | boolean | 返回显示对象是否具有 MovieClip 功能 |
| `isShape` | boolean | 返回显示对象是否具有 Shape 功能 |
| `isShapeBatch` | boolean | 如果是 ShapeBatch 则返回 true，否则返回 false |
| `isVideo` | boolean | 返回显示对象是否具有 Video 功能 |
| `isText` | boolean | 返回显示对象是否具有 Text 功能 |
| `concatenatedMatrix` | Matrix | 到根级别的组合变换矩阵 |
| `dropTarget` | Sprite \| null | 当前正在拖动的 Sprite 本身。拖动结束后为 null |
| `loaderInfo` | LoaderInfo \| null | 此显示对象所属文件的加载信息 |
| `mouseX` | number | 鼠标相对于 DisplayObject 参考点的 X 坐标（像素） |
| `mouseY` | number | 鼠标相对于 DisplayObject 参考点的 Y 坐标（像素） |
| `root` | MovieClip \| Sprite \| null | 舞台下的根对象。例如，通过 `stage.addChild(shape)` 直接添加 Shape 时，尽管声明的类型中没有 Shape，`shape.root` 仍为该 Shape 本身 |

### 可读写属性

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `name` | string | 名称。用于 getChildByName()（默认：""） |
| `startFrame` | number | 放置在时间轴上时的起始帧（默认：1） |
| `endFrame` | number | 放置在时间轴上时的结束帧（默认：0） |
| `isMask` | boolean | 表示 DisplayObject 是否被设置为遮罩（默认：false） |
| `parent` | DisplayObjectContainer \| null | 父容器。直接添加到舞台时为 `stage` |
| `alpha` | number | 不透明度（默认：1）。赋值范围限制在 0～1 之间。受 ColorTransform 影响，读取的值可能超出此范围 |
| `blendMode` | IBlendMode | 要使用的混合模式（默认：BlendMode.NORMAL） |
| `filters` | IFilterArray \| null | 由[滤镜](/cn/reference/player/filters)（共 9 种）组成的数组，或 null |
| `height` | number | 显示对象的高度（像素） |
| `width` | number | 显示对象的宽度（像素） |
| `colorTransform` | ColorTransform | 显示对象的 ColorTransform |
| `matrix` | Matrix | 显示对象的 Matrix |
| `rotation` | number | DisplayObject 实例的旋转角度（度） |
| `scale9Grid` | Rectangle \| null | Shape 进行九宫格缩放时的中心区域。Shape 本身有旋转或倾斜，或用作遮罩时，此设置无效 |
| `scaleX` | number | 从参考点应用的对象水平缩放值 |
| `scaleY` | number | 从参考点应用的对象垂直缩放值 |
| `visible` | boolean | 显示对象是否可见（默认：true） |
| `cacheAsBitmap` | Matrix \| null | 将绘制结果缓存为位图。指定的缩放倍数也会影响显示大小（默认：null） |
| `x` | number | 相对于父 DisplayObjectContainer 本地坐标的 X 坐标 |
| `y` | number | 相对于父 DisplayObjectContainer 本地坐标的 Y 坐标 |

## 方法

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `getBounds(targetDisplayObject = null)` | Rectangle | 返回指定坐标系中的外接矩形。省略参数时使用舞台坐标系 |
| `globalToLocal(point)` | Point | 将点对象从舞台（全局）坐标转换为显示对象（本地）坐标 |
| `localToGlobal(point)` | Point | 将点对象从显示对象（本地）坐标转换为舞台（全局）坐标 |
| `hitTestObject(targetDisplayObject)` | boolean | 检测两个显示对象的外接矩形是否相交 |
| `hitTestPoint(x, y, shapeFlag = false)` | boolean | 检测舞台坐标系中的点是否位于外接矩形内。指定 true 时按实际形状检测 |
| `getLocalVariable(key)` | any | 从类的本地变量空间获取值 |
| `setLocalVariable(key, value)` | void | 在类的本地变量空间中存储值 |
| `hasLocalVariable(key)` | boolean | 确定类的本地变量空间中是否有值 |
| `deleteLocalVariable(key)` | void | 从类的本地变量空间中删除值 |
| `getGlobalVariable(key)` | any | 从全局变量空间获取值 |
| `setGlobalVariable(key, value)` | void | 将值保存到全局变量空间 |
| `hasGlobalVariable(key)` | boolean | 确定全局变量空间中是否有值 |
| `deleteGlobalVariable(key)` | void | 从全局变量空间中删除值 |
| `clearGlobalVariable()` | void | 清除全局变量空间中的所有值 |
| `remove()` | void | 移除父子关系 |

## 混合模式

| 常量 | 说明 |
|------|------|
| `BlendMode.NORMAL` | 正常显示 |
| `BlendMode.LAYER` | 将子对象合并为一个图层后再合成 |
| `BlendMode.SUBTRACT` | 减法 |
| `BlendMode.ADD` | 加法 |
| `BlendMode.MULTIPLY` | 正片叠底 |
| `BlendMode.SCREEN` | 滤色 |
| `BlendMode.DARKEN` | 变暗 |
| `BlendMode.LIGHTEN` | 变亮 |
| `BlendMode.DIFFERENCE` | 差值 |
| `BlendMode.OVERLAY` | 叠加 |
| `BlendMode.HARDLIGHT` | 强光 |
| `BlendMode.INVERT` | 反转 |
| `BlendMode.ALPHA` | Alpha |
| `BlendMode.ERASE` | 擦除 |

指定字符串 `"copy"` 时，源颜色将替换目标颜色。

## 使用示例

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { BlurFilter } = next2d.filters;

const sprite = new Sprite();
const shape = sprite.addChild(new Shape());
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 100, 60).endFill();

// 位置、缩放和旋转
sprite.x = 100;
sprite.y = 200;
sprite.scaleX = 1.5;
sprite.scaleY = 1.5;
sprite.rotation = 30;

// 显示控制
sprite.alpha = 0.8;
sprite.visible = true;
sprite.blendMode = "normal";

// 滤镜
sprite.filters = [
    new BlurFilter(4, 4)
];

// 添加到舞台
stage.addChild(sprite);
```

### 坐标变换示例

```typescript
const { Shape } = next2d.display;
const { Point } = next2d.geom;
const displayObject = new Shape();
displayObject.x = 40;
displayObject.y = 20;

// 将全局坐标转换为本地坐标
const globalPoint = new Point(100, 100);
const localPoint = displayObject.globalToLocal(globalPoint); // (60, 80)

// 将本地坐标转换为全局坐标
const localPos = new Point(0, 0);
const globalPos = displayObject.localToGlobal(localPos); // (40, 20)
```

### 碰撞检测示例

```typescript
const { Shape } = next2d.display;
const circle = new Shape();
circle.graphics.beginFill(0x3498db).drawCircle(50, 50, 50).endFill();

console.log(circle.hitTestPoint(5, 5));       // true（在外接矩形内）
console.log(circle.hitTestPoint(5, 5, true)); // false（在圆外）

const box = new Shape();
box.graphics.beginFill(0xff0000).drawRect(40, 40, 20, 20).endFill();
console.log(circle.hitTestObject(box)); // true
```

`hitTestPoint(x, y, true)` 检测 Shape 的填充区域。检测时不计入线宽，因此无法命中仅由线条构成的图形。对于加载的图像，检测范围是包含透明部分的矩形。

### 变量操作示例

```typescript
const { Sprite } = next2d.display;
const displayObject = new Sprite();

// 操作本地变量
displayObject.setLocalVariable("score", 100);
const score = displayObject.getLocalVariable("score");
if (displayObject.hasLocalVariable("score")) {
    displayObject.deleteLocalVariable("score");
}

// 操作全局变量
displayObject.setGlobalVariable("gameState", "playing");
const state = displayObject.getGlobalVariable("gameState");
displayObject.deleteGlobalVariable("gameState");
```

### cacheAsBitmap 示例

`cacheAsBitmap` 将 Shape 的矢量图形、TextField 的文本以及 Sprite 和 MovieClip 的显示内容缓存为位图，以便重复使用。此设置对 Video 和 ShapeBatch 的绘制无效。

对于以下外观不变的对象，使用缓存可以降低绘制开销。

- 静态背景以及面板、图标等 UI 组件
- 路径较多的复杂图形
- 动画中只有位置或不透明度发生变化的对象

如果每帧都改变对象自身的缩放倍数，缓存也会每帧重建，无法提高性能。

通常使用原始倍率的 `new Matrix()` 即可。**Matrix 的缩放倍数同时影响缓存分辨率和显示大小。** 对于 `new Matrix(a, b, c, d, tx, ty)`，水平缩放倍数为 `√(a² + b²)`，垂直缩放倍数为 `√(c² + d²)`。平移量 `tx` 和 `ty` 不参与计算。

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

// 恢复原始显示大小
shape.scaleX = 0.5;
shape.scaleY = 0.5;
console.log(shape.width, shape.height);       // 100, 80
```

- 读取的 `width` 和 `height` 包含缓存的缩放倍数。例如，100×80 的图形在指定 2 倍缩放后会显示为 200×160。
- 读取的 `scaleX` 和 `scaleY` 也包含缓存的缩放倍数。赋值时还会再乘以该倍数，因此请避免 `shape.scaleX = shape.scaleX` 这样的重复赋值。
- `hitTestPoint()` 无论按矩形还是按形状检测，都会计入对象自身的缓存缩放倍数。`getBounds()` 和 `hitTestObject()` 不计入该倍数，因此检测范围可能与实际显示不一致。
- `matrix`、`concatenatedMatrix`、`localToGlobal()` 和 `globalToLocal()` 均不包含缓存的缩放倍数。

缓存分辨率在水平和垂直方向上分别按“Matrix 的缩放倍数 × 对象自身缩放值的绝对值 × 舞台缩放倍数”计算。在上例中，将自身缩放值设为 0.5 后，分辨率也会按 `2 × 0.5` 恢复到原始倍率。

### 在 DisplayObjectContainer 上使用 cacheAsBitmap

您也可以在 `Sprite` 和 `MovieClip` 等 `DisplayObjectContainer` 子类上设置 `cacheAsBitmap`。
容器的所有子元素将被渲染到单个纹理中并缓存，在后续帧中重复使用。

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { Matrix } = next2d.geom;

// 包含多个子对象的 Sprite
const sprite = new Sprite();
const rect = new Shape();
rect.graphics.beginFill(0xFF0000).drawRect(0, 0, 100, 80).endFill();
sprite.addChild(rect);
const circle = new Shape();
circle.graphics.beginFill(0x00FF00).drawCircle(50, 40, 30).endFill();
sprite.addChild(circle);

// 将整个容器缓存为位图
sprite.cacheAsBitmap = new Matrix();
stage.addChild(sprite);
```

移动对象或改变父对象等祖先对象的缩放倍数时，缓存仍可复用。改变对象自身的缩放倍数或舞台的渲染倍率时，缓存会重建。

复用缓存期间，子对象的变化可能无法反映在屏幕上。内容发生变化时，请通过 `sprite.cacheAsBitmap = null` 关闭缓存。

**为 Sprite 和 MovieClip 设置 `cacheAsBitmap` 后，对象自身的 `filters` 效果将不会显示。** 在 Shape 和 TextField 上，两者可以同时使用。

## 类判定（namespace）

可以通过 `isSprite`、`isShape`、`isShapeBatch`、`isTimelineEnabled` 等标志判断显示对象具有哪些功能。例如，MovieClip 的 `isSprite` 和 `isTimelineEnabled` 均为 true。

由于 `constructor.name` 可能在构建时发生变化，请使用 `namespace` 比较类名。DisplayObject 和 ShapeBatch 没有 `namespace` 属性。可通过 `next2d.display.stage` 获取舞台。

```typescript
const { MovieClip, stage } = next2d.display;
const mc = new MovieClip();
console.log(mc.isTimelineEnabled); // true
console.log(mc.namespace === MovieClip.namespace); // true
console.log(stage.namespace); // "next2d.display.Stage"
```

| 类 | namespace 的值 |
|--------|----------------|
| `Stage` | `"next2d.display.Stage"` |
| `Sprite` | `"next2d.display.Sprite"` |
| `MovieClip` | `"next2d.display.MovieClip"` |
| `Shape` | `"next2d.display.Shape"` |
| `Loader` | `"next2d.display.Loader"` |
| `TextField` | `"next2d.display.TextField"` |
| `Video` | `"next2d.media.Video"` |

## 相关

- [MovieClip](/cn/reference/player/movie-clip)
- [Sprite](/cn/reference/player/sprite)
