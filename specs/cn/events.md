# 事件系统

Next2D Player 使用与 W3C DOM 事件模型类似的三阶段事件流机制。

## EventDispatcher

所有能派发事件的对象的基类。

### addEventListener(type, listener, useCapture, priority)

注册事件侦听器。`useCapture` 默认为 `false`，`priority` 默认为 `0`。优先级高的侦听器先执行。

```typescript
const { Sprite, Shape, stage } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();
const shape = new Shape();
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 120, 48).endFill();
button.addChild(shape);
stage.addChild(button);

stage.addEventListener(PointerEvent.POINTER_DOWN, () => {
    console.log("捕获");
}, true);

button.addEventListener(PointerEvent.POINTER_DOWN, () => {
    console.log("按钮已按下");
}, false, 10);
```

### removeEventListener(type, listener, useCapture)

指定与注册时相同的函数和 `useCapture` 值来移除侦听器。

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;

const handler = () => console.log("按下");
stage.addEventListener(PointerEvent.POINTER_DOWN, handler);
stage.removeEventListener(PointerEvent.POINTER_DOWN, handler);
```

### removeAllEventListener(type, useCapture)

移除事件类型和 `useCapture` 均匹配的所有侦听器。省略第 2 个参数时，会保留捕获阶段的侦听器。

```typescript
const { Sprite } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();
button.addEventListener(PointerEvent.POINTER_DOWN, () => console.log("按下"));
button.removeAllEventListener(PointerEvent.POINTER_DOWN);
```

### hasEventListener(type)

检查是否注册了指定类型的侦听器。

```typescript
const { Sprite } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();
button.addEventListener(PointerEvent.POINTER_DOWN, () => console.log("按下"));
if (button.hasEventListener(PointerEvent.POINTER_DOWN)) {
    console.log("已注册 pointerdown 侦听器");
}
```

### willTrigger(type)

检查此对象或祖先是否具有该事件类型的侦听器。

```typescript
const { Sprite } = next2d.display;
const { PointerEvent } = next2d.events;

const container = new Sprite();
const button = new Sprite();
container.addChild(button);
container.addEventListener(PointerEvent.POINTER_DOWN, () => console.log("按下"));
if (button.willTrigger(PointerEvent.POINTER_DOWN)) {
    console.log("此对象或其祖先上有侦听器");
}
```

### dispatchEvent(event)

同步派发事件并返回 `boolean` 类型的结果。如果没有对应的侦听器，或侦听器抛出异常，则返回 `false`。

```typescript
const { Event, EventDispatcher } = next2d.events;

const dispatcher = new EventDispatcher();
dispatcher.addEventListener(Event.CHANGE, () => console.log("已更改"));
const dispatched = dispatcher.dispatchEvent(new Event(Event.CHANGE));
console.log(dispatched); // true
```

## Event 类

使用 `new Event(type, bubbles)` 创建事件。`bubbles` 默认为 `false`。

### 属性

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `type` | String | 事件类型 |
| `target` | EventDispatcher \| null | 事件源 |
| `currentTarget` | EventDispatcher \| null | 当前侦听器注册到的对象 |
| `eventPhase` | Number | 事件阶段 |
| `bubbles` | Boolean | 是否冒泡 |

创建事件时，`target` 和 `currentTarget` 均为 `null`。

### 方法

| 方法 | 说明 |
|----------|------|
| `stopPropagation()` | 继续处理当前阶段的事件，阻止事件传播到下一阶段 |
| `stopImmediatePropagation()` | 立即停止传播，当前阶段剩余的侦听器也不会执行（对广播事件无效） |

## 标准事件类型

### 显示列表相关

| 事件 | 常量 | 说明 |
|----------|------|------|
| `added` | `Event.ADDED` | 添加到父容器时 |
| `addedToStage` | `Event.ADDED_TO_STAGE` | 添加到舞台时，包括随父容器一起添加的情况 |
| `removed` | `Event.REMOVED` | 从父容器移除时 |
| `removedFromStage` | `Event.REMOVED_FROM_STAGE` | 从舞台移除时，包括随父容器一起移除的情况 |
| `resize` | `Event.RESIZE` | 渲染区域的尺寸更新时（派发给 `stage`） |

```typescript
const { Sprite, stage } = next2d.display;
const { Event } = next2d.events;

const sprite = new Sprite();
sprite.addEventListener(Event.ADDED_TO_STAGE, () => {
    console.log("已添加到舞台");
});
stage.addChild(sprite);
```

### 时间轴相关

| 事件 | 常量 | 说明 |
|----------|------|------|
| `enterFrame` | `Event.ENTER_FRAME` | 每帧发送绘制数据之前派发 |
| `frameLabel` | `Event.FRAME_LABEL` | 到达带标签的帧时，派发给 `movieClip.currentLabels` 中对应的 `FrameLabel` |
| `exitFrame` | `Event.EXIT_FRAME` | 一帧的处理（包括发送绘制数据）完成后，仅派发给 `stage` |

请在 `stage` 上注册 `exitFrame` 侦听器。在 MovieClip 上注册的侦听器不会收到此事件。即使通过 `removeChild()` 移除子对象，`stage` 上的 `exitFrame` 侦听器仍会保留。

```typescript
const { stage } = next2d.display;
const { Event } = next2d.events;

let frames = 0;
const countFrame = () => {
    if (++frames === 60) {
        console.log("已过 60 帧");
        stage.removeEventListener(Event.EXIT_FRAME, countFrame);
    }
};
stage.addEventListener(Event.EXIT_FRAME, countFrame);
```

### 广播事件与 removeChild

`enterFrame`（`Event.ENTER_FRAME`）、`keydown`（`KeyboardEvent.KEY_DOWN`）和 `keyup`（`KeyboardEvent.KEY_UP`）是广播事件，其侦听器由 Player 统一管理。各侦听器均在目标阶段被调用，`target` 和 `currentTarget` 均为该侦听器注册到的对象。

使用 `removeChild` / `removeChildAt` / `removeChildren` 移除子对象时，这些事件中 `useCapture` 为 `false` 的侦听器会被全部移除，包括注册在 `stage` 或其他对象上的侦听器。即使被移除的子对象没有任何侦听器也是如此。

`hasEventListener` 和 `removeAllEventListener` 同样作用于整个 Player。`removeEventListener` 会移除函数和 `useCapture` 均匹配的第一条注册记录，无论它注册在哪个对象上。

```typescript
const { Sprite, stage } = next2d.display;
const { Event } = next2d.events;

const container = new Sprite();
const update = () => console.log("帧更新");
stage.addEventListener(Event.ENTER_FRAME, update);
stage.hasEventListener(Event.ENTER_FRAME); // true

const child = new Sprite();
container.addChild(child);
container.removeChild(child);

stage.hasEventListener(Event.ENTER_FRAME); // false（未注册捕获阶段的侦听器时）
```

如需在移除子对象后继续执行每帧处理，请重新注册 `enterFrame` 侦听器。如果可以在每帧结束时处理，也可以使用 `stage` 的 `exitFrame`。如需与浏览器的绘制时机同步，还可以使用 `requestAnimationFrame`。

```typescript
const { Shape, stage } = next2d.display;
const shape = new Shape();
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 24, 24).endFill();
stage.addChild(shape);

const start = performance.now();
const tick = (time: number) => {
    shape.x = Math.min(200, (time - start) / 10);
    if (shape.x < 200) {
        requestAnimationFrame(tick);
    }
};
requestAnimationFrame(tick);
```

### 加载相关

请在 `loader.contentLoaderInfo` 上注册 Loader 的事件侦听器。`loader.loaderInfo` 返回的是同一个 LoaderInfo。

| 事件 | 常量 | 说明 |
|----------|------|------|
| `open` | `Event.OPEN` | 开始加载 |
| `progress` | `ProgressEvent.PROGRESS` | 加载进度（`bytesLoaded`、`bytesTotal`） |
| `httpStatus` | `HTTPStatusEvent.HTTP_STATUS` | 收到 HTTP 响应（`status`、`responseURL`、`responseHeaders`） |
| `complete` | `Event.COMPLETE` | 加载完成 |
| `ioError` | `IOErrorEvent.IO_ERROR` | 加载错误（`text` 包含错误信息） |

要获取加载进度，请在调用 `load()` 前注册侦听器。即使发生 HTTP 错误，`await` 之后的代码也会继续执行，因此请在将内容添加到舞台之前检查 `content`。`content` 会保留上一次的结果，因此每次加载时请创建新的 `Loader`。

```typescript
const { Loader, stage } = next2d.display;
const { ProgressEvent } = next2d.events;
const { URLRequest } = next2d.net;

const loader = new Loader();
const onProgress = (event: InstanceType<typeof ProgressEvent>) => {
    if (event.bytesTotal > 0) {
        const percent = Math.floor(event.bytesLoaded / event.bytesTotal * 100);
        console.log(`已加载 ${percent}%`);
    }
};
loader.contentLoaderInfo.addEventListener(ProgressEvent.PROGRESS, onProgress);

await loader.load(new URLRequest("animation.json"));
const content = loader.content;
if (content) {
    stage.addChild(content);
}
```

使用 `loadJSON()` 加载已有数据时，不会派发与网络通信相关的 `open`、`progress` 和 `httpStatus` 事件。

## 指针事件

PointerEvent 统一处理指针设备的操作（鼠标、笔、触摸）。

| 事件 | 常量 | 说明 |
|----------|------|------|
| `pointerdown` | `PointerEvent.POINTER_DOWN` | 按下按钮 |
| `pointerup` | `PointerEvent.POINTER_UP` | 释放按钮 |
| `pointermove` | `PointerEvent.POINTER_MOVE` | 指针坐标变化 |
| `pointerover` | `PointerEvent.POINTER_OVER` | 指针进入命中检测区域 |
| `pointerout` | `PointerEvent.POINTER_OUT` | 指针离开命中检测区域 |
| `pointerleave` | `PointerEvent.POINTER_LEAVE` | 指针离开 Canvas 时，派发给离开前指针所在的目标 |
| `pointercancel` | `PointerEvent.POINTER_CANCEL` | 表示取消操作的常量。操作取消时，Player 实际派发的是 `pointerup` |
| `dblclick` | `PointerEvent.DOUBLE_CLICK` | 在 Canvas 上 300 毫秒内对同一目标连续按下两次时，第二次按下会派发 `dblclick`，取代 `pointerdown`。连续按下不同目标时，分别派发 `pointerdown` |

使用 `mouseX`、`mouseY` 可以获取显示对象内的本地坐标，使用 `stage.pointer.x`、`stage.pointer.y` 可以获取舞台坐标。

通过 PointerEvent 可以获取指针标识符（`pointerId`）、类型（`pointerType`）、压力（`pressure`）、按钮状态（`button`、`buttons`）、浏览器中的坐标（`clientX`、`clientY`）等。如果没有对应的浏览器事件，这些值为 `undefined`。

```typescript
const { Sprite, Shape, stage } = next2d.display;
const { PointerEvent } = next2d.events;

const sprite = new Sprite();
const shape = new Shape();
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 160, 100).endFill();
sprite.addChild(shape);
sprite.x = 50;
stage.addChild(sprite);

sprite.addEventListener(PointerEvent.POINTER_DOWN, () => {
    console.log("本地坐标", sprite.mouseX, sprite.mouseY);
});

sprite.addEventListener(PointerEvent.POINTER_MOVE, () => {
    console.log("舞台坐标", stage.pointer.x, stage.pointer.y);
});

sprite.addEventListener(PointerEvent.DOUBLE_CLICK, () => {
    console.log("双击");
});
```

## 键盘事件

| 事件 | 常量 | 说明 |
|----------|------|------|
| `keydown` | `KeyboardEvent.KEY_DOWN` | 按键按下 |
| `keyup` | `KeyboardEvent.KEY_UP` | 按键释放 |

有关调用 `removeChild` 时如何处理侦听器，请参阅[广播事件与 removeChild](/cn/reference/player/events#广播事件与-removechild)。

```typescript
const { Shape, stage } = next2d.display;
const { KeyboardEvent } = next2d.events;

const player = stage.addChild(new Shape());
player.graphics.beginFill(0x3498db).drawRect(0, 0, 32, 32).endFill();
player.x = 100;

stage.addEventListener(KeyboardEvent.KEY_DOWN, (event) => {
    console.log("键码：", event.keyCode);

    switch (event.keyCode) {
        case 37: // 左方向键
            player.x -= 10;
            break;
        case 39: // 右方向键
            player.x += 10;
            break;
    }
});
```

## 手柄事件

通过 Web Gamepad API 处理游戏控制器输入。所有手柄事件均派发给 `stage`。

> **浏览器要求**：在页面获得焦点的状态下按下控制器按钮后，手柄才会被识别（浏览器安全规范）。

| 事件 | 常量 | 说明 |
|----------|------|------|
| `gamepadconnected` | `GamepadEvent.GAMEPAD_CONNECTED` | 手柄已连接并被识别 |
| `gamepaddisconnected` | `GamepadEvent.GAMEPAD_DISCONNECTED` | 手柄已断开连接 |
| `gamepadbuttondown` | `GamepadEvent.BUTTON_DOWN` | 按钮被按下 |
| `gamepadbuttonup` | `GamepadEvent.BUTTON_UP` | 按钮被释放 |
| `gamepadaxesmotion` | `GamepadEvent.AXES_MOTION` | 摇杆（轴）发生变化（阈值 0.1） |

### GamepadEvent 属性

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `gamepadIndex` | number | 手柄的索引编号 |
| `buttonIndex` | number \| undefined | 按钮编号（BUTTON_DOWN/UP 时） |
| `buttonValue` | number \| undefined | 按钮按压程度 0.0〜1.0（BUTTON_DOWN/UP 时） |
| `axisIndex` | number \| undefined | 轴的编号（AXES_MOTION 时） |
| `axisValue` | number \| undefined | 轴的值 -1.0〜1.0（AXES_MOTION 时） |

```typescript
const { stage } = next2d.display;
const { GamepadEvent } = next2d.events;
type PadEvent = InstanceType<typeof GamepadEvent>;

// 连接和断开
stage.addEventListener(GamepadEvent.GAMEPAD_CONNECTED, (event: PadEvent) => {
    console.log(`手柄 ${event.gamepadIndex} 已连接`);
});

stage.addEventListener(GamepadEvent.GAMEPAD_DISCONNECTED, (event: PadEvent) => {
    console.log(`手柄 ${event.gamepadIndex} 已断开`);
});

// 按钮操作
stage.addEventListener(GamepadEvent.BUTTON_DOWN, (event: PadEvent) => {
    console.log(`按下按钮 ${event.buttonIndex}（按压程度为 ${event.buttonValue}）`);
});

stage.addEventListener(GamepadEvent.BUTTON_UP, (event: PadEvent) => {
    console.log(`按钮 ${event.buttonIndex} 释放`);
});

// 摇杆操作
stage.addEventListener(GamepadEvent.AXES_MOTION, (event: PadEvent) => {
    console.log(`轴 ${event.axisIndex}: ${event.axisValue}`);
});
```

## 焦点事件

| 事件 | 常量 | 说明 |
|----------|------|------|
| `focusin` | `FocusEvent.FOCUS_IN` | 获得焦点 |
| `focusout` | `FocusEvent.FOCUS_OUT` | 失去焦点 |

焦点在输入框之间切换时，事件的 `relatedTarget` 为另一个输入框：`focusin` 时是失去焦点的一方，`focusout` 时是获得焦点的一方。没有时为 `null`。

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;
const { FocusEvent } = next2d.events;

const textField = new TextField();
textField.type = "input";
textField.border = true;
textField.height = 30;
textField.addEventListener(FocusEvent.FOCUS_IN, () => {
    console.log("已获得焦点");
});
stage.addChild(textField);
```

## 滚轮事件

| 事件 | 常量 | 说明 |
|----------|------|------|
| `wheel` | `WheelEvent.WHEEL` | 鼠标滚轮旋转 |

```typescript
const { stage } = next2d.display;
const { WheelEvent } = next2d.events;

stage.addEventListener(WheelEvent.WHEEL, (event) => {
    console.log("滚轮滚动");
});
```

## 视频事件

| 事件 | 常量 | 说明 |
|----------|------|------|
| `play` | `VideoEvent.PLAY` | 收到播放请求 |
| `playing` | `VideoEvent.PLAYING` | 播放已开始 |
| `pause` | `VideoEvent.PAUSE` | 已暂停 |
| `seek` | `VideoEvent.SEEK` | 通过 `seek()` 指定播放位置后立即派发 |
| `ended` | `VideoEvent.ENDED` | 视频播放结束（循环播放时每次都会派发） |

关于视频加载进度和加载完成事件，请参阅 [Video](/cn/reference/player/video)。

## 作业事件

对于 [Tween](/cn/reference/player/tween) 动画，请在 `Tween.add()` 返回的 Job 上注册侦听器。

| 事件 | 常量 | 说明 |
|----------|------|------|
| `jobupdate` | `JobEvent.UPDATE` | 属性已更新 |
| `jobstop` | `JobEvent.STOP` | 调用了 `stop()` |
| `complete` | `JobEvent.COMPLETE` | 作业已完成 |

## 自定义事件

请在调用 `dispatchEvent()` 前注册侦听器。

```typescript
const { Event, EventDispatcher } = next2d.events;

const GAME_OVER = "gameOver";
const gameManager = new EventDispatcher();
gameManager.addEventListener(GAME_OVER, () => {
    console.log("游戏结束");
});

gameManager.dispatchEvent(new Event(GAME_OVER));
```

## 事件传播

显示列表中的常规事件按以下顺序处理。

1. **捕获阶段**（`eventPhase = 1`）从根对象到事件源的父对象，依次调用 `useCapture` 为 `true` 的侦听器。
2. **目标阶段**（`eventPhase = 2`）只调用事件源上 `useCapture` 为 `false` 的侦听器。
3. **冒泡阶段**（`eventPhase = 3`）从事件源的父对象到根对象，依次调用 `useCapture` 为 `false` 的侦听器。只有 `bubbles` 为 `true` 时才会进入此阶段。

```typescript
const { Sprite } = next2d.display;
const { Event } = next2d.events;

const container = new Sprite();
const child = new Sprite();
container.addChild(child);

const HIT = "hit";
container.addEventListener(HIT, () => console.log("1. 捕获"), true);
child.addEventListener(HIT, () => console.log("2. 目标"));
container.addEventListener(HIT, () => console.log("3. 冒泡"));

child.dispatchEvent(new Event(HIT, true));
```

## 相关

- [DisplayObject](/cn/reference/player/display-object)
- [MovieClip](/cn/reference/player/movie-clip)
