# MovieClip

MovieClip 是具有时间轴动画的 DisplayObjectContainer。使用 Open Animation Tool 创建的动画作为 MovieClip 播放。

## 继承

```mermaid
classDiagram
    DisplayObject <|-- InteractiveObject
    InteractiveObject <|-- DisplayObjectContainer
    DisplayObjectContainer <|-- Sprite
    Sprite <|-- MovieClip

    class DisplayObject {
        +x: Number
        +y: Number
        +visible: Boolean
    }
    class MovieClip {
        +currentFrame: Number
        +totalFrames: Number
        +play()
        +stop()
        +gotoAndPlay()
    }
```

## 属性

### MovieClip 特有属性

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `currentFrame` | `number` | 当前帧号（初始值为 1，可读写）。直接赋值不会执行跳转到该帧的操作 |
| `totalFrames` | `number` | MovieClip 实例的总帧数（初始值为 1，可读写） |
| `currentFrameLabel` | `FrameLabel \| null` | MovieClip 实例时间轴中当前帧的标签（只读） |
| `currentLabels` | `FrameLabel[] \| null` | 时间轴上的帧标签数组。没有标签时为 null（只读） |
| `isPlaying` | `boolean` | 是否正在播放（只读）。刚创建时为 true，但如果只有一帧，播放头不会前进 |
| `isTimelineEnabled` | `boolean` | 返回显示对象是否具有 MovieClip 功能（只读） |

### 从 DisplayObjectContainer 继承的属性

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `children` | `DisplayObject[]` | 当前帧的直接子对象数组（只读） |
| `numChildren` | `number` | 返回此对象的子对象数量（只读） |
| `mouseChildren` | `boolean` | 指定子对象是否响应鼠标或其他输入设备的操作 |
| `mask` | `DisplayObject \| null` | 以此 MovieClip 的坐标系为基准的遮罩（Shape、Sprite 或 MovieClip） |
| `isContainerEnabled` | `boolean` | 返回显示对象是否具有容器功能（只读） |

## 方法

### MovieClip 特有方法

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `play()` | `void` | 恢复播放。播放头在帧更新时前进 |
| `stop()` | `void` | 停止 MovieClip 中的播放头 |
| `gotoAndPlay(frame: string \| number)` | `void` | 从指定帧开始播放 |
| `gotoAndStop(frame: string \| number)` | `void` | 将播放头移至指定帧并停止 |
| `nextFrame()` | `void` | 跳转到下一帧并停止。如果已在最后一帧，则不执行任何操作 |
| `prevFrame()` | `void` | 跳转到上一帧并停止。如果已在第一帧，则不执行任何操作 |
| `addFrameLabel(frame_label: FrameLabel)` | `void` | 添加帧标签。同一帧已有的标签会被覆盖，总帧数不变 |

`gotoAndPlay()` 和 `gotoAndStop()` 接受帧号或标签名。可以转换为数字的字符串会被当作帧号处理。找不到标签时会跳转到第一帧，帧号超出总帧数时会跳转到最后一帧。

### 从 DisplayObjectContainer 继承的方法

`D` 表示 DisplayObject 或其派生类。

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `addChild<D>(child: D)` | `D` | 添加子对象并返回该子对象 |
| `addChildAt<D>(child: D, index: number)` | `D` | 在指定索引位置添加子对象并返回该子对象 |
| `removeChild(display_object: DisplayObject)` | `void` | 从子列表中移除指定的子 DisplayObject 实例 |
| `removeChildAt(index: number)` | `void` | 从子列表中的指定索引位置移除子 DisplayObject |
| `removeChildren(...indexes: number[])` | `void` | 逐个指定要移除的子对象的索引，例如 `removeChildren(0, 2)`。不传参数时不会移除任何子对象 |
| `getChildAt<D>(index: number)` | `D \| null` | 返回指定索引位置的子对象，找不到时返回 null |
| `getChildByName<D>(name: string)` | `D \| null` | 返回名称匹配的直接子对象，找不到时返回 null |
| `getChildIndex(display_object: DisplayObject)` | `number` | 返回子对象的索引。如果指定对象不是子对象，则返回 -1 |
| `contains(display_object: DisplayObject)` | `boolean` | 如果指定对象是容器本身或其后代，则返回 true |
| `setChildIndex(display_object: DisplayObject, index: number)` | `void` | 更改显示对象容器中现有子对象的位置 |
| `swapChildren(display_object1: DisplayObject, display_object2: DisplayObject)` | `void` | 交换两个指定子对象的 z 顺序（从前到后的顺序） |
| `swapChildrenAt(index1: number, index2: number)` | `void` | 交换两个指定索引位置的子对象的 z 顺序 |

移除子对象时，整个 Player 中的 `enterFrame`、`keydown` 和 `keyup` 常规侦听器（`useCapture = false`）都会被移除，包括在其他对象和 `stage` 上注册的侦听器。

## 事件

### enterFrame

每次 Player 更新帧时，都会在帧脚本执行后派发此事件。即使 MovieClip 已停止播放，侦听器仍会被调用。

```typescript
const { MovieClip, stage } = next2d.display;
const { Event } = next2d.events;
const mc = stage.addChild(new MovieClip());
mc.stop();

mc.addEventListener(Event.ENTER_FRAME, () => {
    console.log(mc.currentFrame);
});
```

### frameLabel

到达带标签的帧时，相应的 `FrameLabel` 会派发此事件。请在标签上注册侦听器。

```typescript
const { FrameLabel, MovieClip } = next2d.display;
const { Event } = next2d.events;
const mc = new MovieClip();
mc.totalFrames = 10;
const label = new FrameLabel("attack", 5);
mc.addFrameLabel(label);
label.addEventListener(Event.FRAME_LABEL, () => {
    console.log(label.name); // "attack"
});
mc.gotoAndStop("attack");
```

### exitFrame

一帧的处理（包括发送绘制数据）完成后，只有在 `stage` 上注册的侦听器才能收到此事件。在 MovieClip 上注册的侦听器不会收到此事件。`removeChild()` 不会移除该侦听器，不再需要时请用 `removeEventListener()` 移除。

```typescript
const { stage } = next2d.display;
const { Event } = next2d.events;
const onExitFrame = () => {
    console.log("一帧处理完毕");
    stage.removeEventListener(Event.EXIT_FRAME, onExitFrame);
};
stage.addEventListener(Event.EXIT_FRAME, onExitFrame);
```

## 使用示例

### 基本动画控制

将 Open Animation Tool 导出的 `animation.json` 放在与 HTML 文件相同的目录下，然后在已启动的 Player 中加载。每次按下蓝色按钮都会在播放和停止之间切换。

```typescript
const { Loader, MovieClip, Shape, Sprite, stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { URLRequest } = next2d.net;

const loader = new Loader();
await loader.load(new URLRequest("animation.json"));

// 仅当加载的内容是 MovieClip 时才控制播放
const mc = loader.content;
if (mc instanceof MovieClip) {
    stage.addChild(mc);
    mc.stop();

    const button = stage.addChild(new Sprite());
    const bg = button.addChild(new Shape());
    bg.graphics.beginFill(0x3498db).drawRoundRect(10, 10, 100, 40, 8, 8).endFill();
    button.buttonMode = true;
    button.addEventListener(PointerEvent.POINTER_DOWN, () => {
        if (mc.isPlaying) {
            mc.stop();
        } else {
            mc.play();
        }
    });
}
```

### 使用帧标签控制

```typescript
const { FrameLabel, MovieClip } = next2d.display;
const mc = new MovieClip();
mc.totalFrames = 30;
mc.addFrameLabel(new FrameLabel("idle", 1));
mc.addFrameLabel(new FrameLabel("walk", 11));

mc.gotoAndStop("idle");
mc.gotoAndPlay("walk");
console.log(mc.currentFrame); // 11
```

### 控制嵌套的 MovieClip

使用 `getChildByName()` 逐级获取命名的子对象。找不到时返回 `null`。

```typescript
const { MovieClip } = next2d.display;
const mc = new MovieClip();
const character = mc.addChild(new MovieClip());
character.name = "character";
character.addChild(new MovieClip()).name = "arm";

const child = mc.getChildByName("character");
if (child instanceof MovieClip) {
    const arm = child.getChildByName("arm");
    if (arm instanceof MovieClip) {
        arm.stop();
        console.log(arm.isPlaying); // false
    }
}
```

### 子对象操作

```typescript
const { MovieClip, Sprite } = next2d.display;
const mc = new MovieClip();
const sprite = mc.addChild(new Sprite());
sprite.name = "myChild";
const front = mc.addChild(new Sprite());
mc.addChildAt(new Sprite(), 0);

console.log(mc.getChildIndex(sprite)); // 1
mc.setChildIndex(sprite, 2);
console.log(mc.getChildAt(2) === mc.getChildByName("myChild")); // true
mc.swapChildren(sprite, front);
mc.swapChildrenAt(0, 1);

mc.removeChild(sprite);
console.log(mc.getChildIndex(sprite)); // -1
mc.removeChildren(0, 1);
console.log(mc.numChildren); // 0
```

### 动态添加帧标签

```typescript
const { FrameLabel, MovieClip } = next2d.display;
const mc = new MovieClip();
mc.totalFrames = 10;
mc.addFrameLabel(new FrameLabel("finish", 10));
mc.gotoAndStop("finish");
console.log(mc.currentFrameLabel?.name); // "finish"
```

### 更改帧率

启动 Player 时指定帧率。播放期间仅给 `stage.frameRate` 赋值不会改变帧更新间隔。

```typescript
// 以 30 fps 启动整个舞台
await next2d.createRootMovieClip(800, 600, 30);
```

## FrameLabel

使用 `new FrameLabel(name, frame)` 指定标签名和帧号。

```typescript
const { FrameLabel, MovieClip } = next2d.display;
const mc = new MovieClip();
mc.addFrameLabel(new FrameLabel("idle", 1));
mc.currentLabels?.forEach((label) => {
    console.log(label.name, label.frame);
});
```

## 相关

- [Sprite](/cn/reference/player/sprite)
- [事件系统](/cn/reference/player/events)
