# Sprite

Sprite 是 DisplayObjectContainer。它是 MovieClip 的基类，用于不需要时间轴的动态对象管理。

## 继承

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

## 属性

### Sprite 特有属性

| 属性 | 类型 | 只读 | 默认值 | 说明 |
|-----------|------|:--------:|------------|------|
| `isSprite` | boolean | 是 | true | 返回是否具有 Sprite 功能 |
| `buttonMode` | boolean | 否 | false | 指定此 Sprite 的按钮模式 |
| `useHandCursor` | boolean | 否 | true | 当 buttonMode 为 true 时是否显示手形光标 |
| `hitArea` | Sprite \| null | 否 | null | 指定另一个 Sprite 作为指针命中检测区域。设置此属性的 Sprite 本身也需要有子对象 |
| `soundTransform` | SoundTransform \| null | 否 | null | 控制 MovieClip 自身各帧上的音频。子对象不会继承父级 Sprite 的设置 |

### 从 DisplayObjectContainer 继承的属性

| 属性 | 类型 | 只读 | 默认值 | 说明 |
|-----------|------|:--------:|------------|------|
| `isContainerEnabled` | boolean | 是 | true | 返回显示对象是否具有容器功能 |
| `mouseChildren` | boolean | 否 | true | 指定子对象是否响应鼠标或其他输入设备的操作 |
| `children` | DisplayObject[] | 是 | [] | 按显示顺序排列的直接子对象数组。请使用容器的方法添加或移除子对象 |
| `numChildren` | number | 是 | - | 返回此对象的子对象数量 |
| `mask` | DisplayObject \| null | 否 | null | 可以指定 Shape、Sprite 或 MovieClip 作为遮罩 |

### 从 InteractiveObject 继承的属性

| 属性 | 类型 | 只读 | 默认值 | 说明 |
|-----------|------|:--------:|------------|------|
| `isInteractive` | boolean | 是 | true | 返回是否具有 InteractiveObject 功能 |
| `mouseEnabled` | boolean | 否 | true | 指定此对象是否接收鼠标或其他用户输入消息 |

### 从 DisplayObject 继承的属性

| 属性 | 类型 | 只读 | 默认值 | 说明 |
|-----------|------|:--------:|------------|------|
| `instanceId` | number | 是 | - | DisplayObject 的唯一实例 ID |
| `name` | string | 否 | "" | 返回名称。用于 getChildByName() |
| `parent` | DisplayObjectContainer \| null | 否 | null | 父容器。直接添加到舞台时为 `stage` |
| `x` | number | 否 | 0 | 相对于父 DisplayObjectContainer 本地坐标的 x 坐标 |
| `y` | number | 否 | 0 | 相对于父 DisplayObjectContainer 本地坐标的 y 坐标 |
| `width` | number | 否 | - | 显示对象的宽度（像素） |
| `height` | number | 否 | - | 显示对象的高度（像素） |
| `scaleX` | number | 否 | 1 | 从参考点应用的对象水平缩放值 |
| `scaleY` | number | 否 | 1 | 从参考点应用的对象垂直缩放值 |
| `rotation` | number | 否 | 0 | DisplayObject 实例相对于其原始方向的旋转角度（度） |
| `alpha` | number | 否 | 1 | 不透明度。赋值范围为 0～1 |
| `visible` | boolean | 否 | true | 显示对象是否可见 |
| `blendMode` | IBlendMode | 否 | "normal" | 来自 BlendMode 类的值，指定要使用的混合模式 |
| `filters` | IFilterArray \| null | 否 | null | 当前与显示对象关联的滤镜对象数组 |
| `cacheAsBitmap` | Matrix \| null | 否 | null | 将整个 Sprite 连同子对象一起缓存。启用后，此 Sprite 自身的 `filters` 效果将不会显示 |
| `matrix` | Matrix | 否 | - | 返回显示对象的 Matrix |
| `colorTransform` | ColorTransform | 否 | - | 返回显示对象的 ColorTransform |
| `concatenatedMatrix` | Matrix | 是 | - | 此显示对象和所有父对象的组合 Matrix |
| `scale9Grid` | Rectangle \| null | 否 | null | 九宫格缩放需在子对象 Shape 上设置，对 Sprite 本身无效 |
| `loaderInfo` | LoaderInfo \| null | 是 | null | 此显示对象所属文件的加载信息 |
| `root` | MovieClip \| Sprite \| null | 是 | null | 舞台下的根对象。通过 `stage.addChild()` 直接添加的 Sprite 的根对象是它自身 |
| `mouseX` | number | 是 | - | 相对于 DisplayObject 参考点的 x 轴位置（像素） |
| `mouseY` | number | 是 | - | 相对于 DisplayObject 参考点的 y 轴位置（像素） |
| `dropTarget` | Sprite \| null | 是 | null | 当前正在拖动的 Sprite 本身。拖动结束后为 null |
| `isMask` | boolean | 否 | false | 表示 DisplayObject 是否被设置为遮罩 |

## 方法

### Sprite 特有方法

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `startDrag(lockCenter: boolean = false, bounds: Rectangle \| null = null)` | void | 当 `lockCenter` 为 true 时，将偏移宽度和高度一半的位置对准指针。绘制区域的左上角位于 (0, 0) 时，该位置即为中心。可通过 `bounds` 指定参考点的移动范围 |
| `stopDrag()` | void | 结束拖动 |

### 从 DisplayObjectContainer 继承的方法

`D` 表示 DisplayObject 或其派生类。

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `addChild<D>(child: D)` | D | 添加子对象并返回该子对象 |
| `addChildAt<D>(child: D, index: number)` | D | 在指定索引位置添加子对象并返回该子对象 |
| `removeChild(child: DisplayObject)` | void | 移除指定的子 DisplayObject 实例 |
| `removeChildAt(index: number)` | void | 从指定索引位置移除子 DisplayObject |
| `removeChildren(...indexes: number[])` | void | 逐个指定要移除的子对象的索引，例如 `removeChildren(0, 2)`。不传参数时不会移除任何子对象 |
| `getChildAt<D>(index: number)` | D \| null | 返回指定索引位置的子对象，找不到时返回 null |
| `getChildByName<D>(name: string)` | D \| null | 返回名称匹配的直接子对象，找不到时返回 null |
| `getChildIndex(child: DisplayObject)` | number | 返回子对象的索引。如果指定对象不是子对象，则返回 -1 |
| `setChildIndex(child: DisplayObject, index: number)` | void | 更改显示对象容器中现有子对象的位置 |
| `contains(child: DisplayObject)` | boolean | 如果指定对象是容器本身或其后代，则返回 true |
| `swapChildren(child1: DisplayObject, child2: DisplayObject)` | void | 交换两个指定子对象的 z 顺序 |
| `swapChildrenAt(index1: number, index2: number)` | void | 交换两个指定索引位置的子对象的 z 顺序 |

移除子对象时，整个 Player 中的 `enterFrame`、`keydown` 和 `keyup` 常规侦听器（`useCapture = false`）都会被移除，包括在其他对象和 `stage` 上注册的侦听器。

### 从 DisplayObject 继承的方法

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `getBounds(targetDisplayObject: DisplayObject \| null = null)` | Rectangle | 返回指定坐标系中的外接矩形。省略参数时使用舞台坐标系 |
| `globalToLocal(point: Point)` | Point | 将点对象从舞台（全局）坐标转换为显示对象（本地）坐标 |
| `localToGlobal(point: Point)` | Point | 将点对象从显示对象（本地）坐标转换为舞台（全局）坐标 |
| `hitTestObject(target: DisplayObject)` | boolean | 检测两个显示对象的外接矩形是否相交 |
| `hitTestPoint(x: number, y: number, shapeFlag: boolean = false)` | boolean | 检测舞台坐标系中的点是否位于外接矩形内。指定 true 时按实际形状检测 |
| `remove()` | void | 移除父子关系 |
| `getLocalVariable(key: any)` | any | 从类的本地变量空间获取值 |
| `setLocalVariable(key: any, value: any)` | void | 在类的本地变量空间中存储值 |
| `hasLocalVariable(key: any)` | boolean | 确定类的本地变量空间中是否有值 |
| `deleteLocalVariable(key: any)` | void | 从类的本地变量空间中删除值 |
| `getGlobalVariable(key: any)` | any | 从全局变量空间获取值 |
| `setGlobalVariable(key: any, value: any)` | void | 在全局变量空间中存储值 |
| `hasGlobalVariable(key: any)` | boolean | 确定全局变量空间中是否有值 |
| `deleteGlobalVariable(key: any)` | void | 从全局变量空间中删除值 |
| `clearGlobalVariable()` | void | 清除全局变量空间中的所有值 |

## 使用示例

### 作为按钮使用

```typescript
const { Sprite, Shape, stage } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();

// 启用按钮模式
button.buttonMode = true;
button.useHandCursor = true;

// 创建用作背景的 Shape
const bg = new Shape();
bg.graphics.beginFill(0x3498db);
bg.graphics.drawRoundRect(0, 0, 120, 40, 8, 8);
bg.graphics.endFill();
button.addChild(bg);

// 按下指针时立即响应
button.addEventListener(PointerEvent.POINTER_DOWN, () => {
    console.log("按钮已按下");
});

stage.addChild(button);
```

### 作为遮罩使用

遮罩的位置使用设置了 `mask` 的对象的本地坐标。在以下示例中，容器向右移动 100 像素时，遮罩也会随之移动，圆心的舞台坐标变为 (200, 100)。

```typescript
const { Sprite, Shape, stage } = next2d.display;

const container = new Sprite();

// 用作内容的 Shape
const content = new Shape();
content.graphics.beginFill(0xFF0000);
content.graphics.drawRect(0, 0, 200, 200);
content.graphics.endFill();
container.addChild(content);

// 用作遮罩的 Shape
const maskShape = new Shape();
maskShape.graphics.beginFill(0xFFFFFF);
maskShape.graphics.drawCircle(100, 100, 50);
maskShape.graphics.endFill();

// 应用遮罩
container.mask = maskShape;

container.x = 100;
stage.addChild(container);
```

### 拖放

```typescript
const { Sprite, Shape, stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Rectangle } = next2d.geom;

const draggable = new Sprite();

// 创建用作背景的 Shape
const bg = new Shape();
bg.graphics.beginFill(0x3498db);
bg.graphics.drawRect(0, 0, 100, 100);
bg.graphics.endFill();
draggable.addChild(bg);

// 开始拖动
draggable.addEventListener(PointerEvent.POINTER_DOWN, () => {
    // 开始拖动（锁定中心并指定边界）
    draggable.startDrag(true, new Rectangle(0, 0, 400, 300));
});

// 结束拖动
draggable.addEventListener(PointerEvent.POINTER_UP, () => {
    draggable.stopDrag();
});

stage.addChild(draggable);
```

### 管理子对象

```typescript
const { Sprite, Shape, stage } = next2d.display;

const container = new Sprite();

// 添加多个 Shape 作为子对象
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

// 通过名称获取子对象
const circle2 = container.getChildByName("circle2");
if (circle2) {
    circle2.alpha = 0.5;
}

// 获取子对象数量
console.log(container.numChildren); // 5

stage.addChild(container);
```

## 相关

- [DisplayObject](/cn/reference/player/display-object)
- [MovieClip](/cn/reference/player/movie-clip)
- [Shape](/cn/reference/player/shape)
