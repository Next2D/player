# 补间动画

Next2D Player 使用 `@next2d/ui` 包的 Tween 系统来实现程序化动画。您可以让位置、大小和不透明度等属性平滑变化。

## 基本补间概念

```mermaid
flowchart LR
    Start["起始值"] -->|缓动函数| Progress["进度 0→1"]
    Progress --> End["结束值"]

    subgraph Easing["缓动"]
        Linear["linear"]
        InQuad["inQuad"]
        OutQuad["outQuad"]
        InOutQuad["inOutQuad"]
    end
```

## Tween.add()

使用 `Tween.add()` 方法创建动画用的 `Job` 实例。

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

const job = Tween.add(
    shape,
    { x: 0 },
    { x: 200 },
    0,              // 延迟时间（秒）
    1,              // 持续时间（秒）
    Easing.outQuad
);

// 开始动画
job.start();
```

### 参数

| 参数 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| `target` | any | - | 动画目标对象 |
| `from` | IObject | - | 起始属性值 |
| `to` | IObject | - | 结束属性值 |
| `delay` | number | 0 | 动画开始前的延迟（秒） |
| `duration` | number | 1 | 动画持续时间（秒） |
| `ease` | Function \| null | null | 缓动函数（默认为 linear） |

`IObject` 的各个属性可以是数值，也可以是相同结构的对象。在 `from` 中指定的属性中，只有同时存在于 `target` 和 `to` 中的属性才会更新。

### 返回值

`Job` - 动画作业实例

## Job 类

Job 类管理各个动画作业。它继承自 EventDispatcher。

### 方法

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `start()` | void | 开始动画 |
| `stop()` | void | 停止动画 |
| `chain(nextJob: Job \| null)` | Job \| null | 设置当前作业完成后要执行的作业，并返回指定的作业。传入 `null` 可解除连接 |

### 属性

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `target` | any | 目标对象（只读） |
| `from` | IObject | 起始值 |
| `to` | IObject | 结束值 |
| `delay` | number | 延迟时间（秒） |
| `duration` | number | 持续时间（秒） |
| `ease` | Function | 缓动函数 |
| `currentTime` | number | 已用时间（秒），不含延迟时间。最后一次更新时可能超过 `duration` |
| `nextJob` | Job \| null | 下一个连接的作业 |

### 事件

请在 `Tween.add()` 返回的 Job 上注册侦听器。

| 事件 | 常量 | 说明 |
|----------|------|------|
| `jobupdate` | `JobEvent.UPDATE` | 每次更新属性时派发（包括首次和最后一次更新） |
| `complete` | `JobEvent.COMPLETE` | 在最后一次更新之后、下一个连接的作业开始之前派发 |
| `jobstop` | `JobEvent.STOP` | 每次调用 `stop()` 时派发 |

如果没有延迟，首次更新会在调用 `start()` 的过程中进行。如果有延迟，等待结束后才会应用起始值。中途停止时不会派发 `complete`，也不会启动下一个作业。

## 缓动函数

`Easing` 类提供 11 种缓动类型，包含 In、Out、InOut 变体，共 31 种缓动函数。

### Linear / 线性
- `Easing.linear` - 匀速

### Quadratic (Quad) / 二次函数
- `Easing.inQuad` - 从零速度加速
- `Easing.outQuad` - 减速到零速度
- `Easing.inOutQuad` - 加速到中间，然后减速

### Cubic / 三次函数
- `Easing.inCubic` / `Easing.outCubic` / `Easing.inOutCubic`

### Quartic (Quart) / 四次函数
- `Easing.inQuart` / `Easing.outQuart` / `Easing.inOutQuart`

### Quintic (Quint) / 五次函数
- `Easing.inQuint` / `Easing.outQuint` / `Easing.inOutQuint`

### Sinusoidal (Sine) / 正弦波
- `Easing.inSine` / `Easing.outSine` / `Easing.inOutSine`

### Exponential (Expo) / 指数函数
- `Easing.inExpo` / `Easing.outExpo` / `Easing.inOutExpo`

### Circular (Circ) / 圆形
- `Easing.inCirc` / `Easing.outCirc` / `Easing.inOutCirc`

### Elastic / 弹性
- `Easing.inElastic` / `Easing.outElastic` / `Easing.inOutElastic`

### Back
- `Easing.inBack` / `Easing.outBack` / `Easing.inOutBack`

### Bounce / 弹跳
- `Easing.inBounce` / `Easing.outBounce` / `Easing.inOutBounce`

### 缓动函数参数

所有缓动函数都按 `ease(t, b, c, d)` 的顺序接收 4 个数值参数，并返回该时刻对应的数值。

```typescript
const { Easing } = next2d.ui;

// 在 1 秒内从 0 移动到 100 时，经过 0.5 秒后的位置
const x = Easing.outQuad(0.5, 0, 100, 1);
console.log(x);
```

- `t` - 已用时间（0 到 d）
- `b` - 起始值
- `c` - 变化量（结束值 - 起始值）
- `d` - 持续时间

## 使用示例

### 基本移动动画

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// 在 1 秒内将 x 从 0 移动到 400
const job = Tween.add(
    shape,
    { x: 0, y: 100 },
    { x: 400, y: 100 },
    0,
    1,
    Easing.outQuad
);

job.start();
```

### 同时多属性动画

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// 移动 + 放大 + 淡入
const job = Tween.add(
    shape,
    { x: 0, y: 0, scaleX: 1, scaleY: 1, alpha: 0 },
    { x: 200, y: 150, scaleX: 2, scaleY: 2, alpha: 1 },
    0,
    0.5,
    Easing.outCubic
);

job.start();
```

### 动画连接 (chain)

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// 第一个动画
const job1 = Tween.add(
    shape,
    { x: 0 },
    { x: 100 },
    0, 1,
    Easing.outQuad
);

// 第二个动画
const job2 = Tween.add(
    shape,
    { x: 100 },
    { x: 200 },
    0, 1,
    Easing.inQuad
);

// 连接并执行
job1.chain(job2);
job1.start();
```

### 延迟动画

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// 延迟 0.5 秒后，用 1 秒淡出
const job = Tween.add(
    shape,
    { alpha: 1 },
    { alpha: 0 },
    0.5,
    1,
    Easing.inQuad
);

job.start();
```

### 使用事件

```typescript
const { Shape, stage } = next2d.display;
const { JobEvent } = next2d.events;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

const job = Tween.add(
    shape,
    { x: 0 },
    { x: 300 },
    0, 2,
    Easing.inOutQuad
);

// 每帧的处理
job.addEventListener(JobEvent.UPDATE, () => {
    console.log("进行中：", job.currentTime);
});

// 完成时的处理
job.addEventListener(JobEvent.COMPLETE, () => {
    console.log("动画完成！");
});

job.start();
```

### 游戏示例

#### 角色跳跃

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const character = new Shape();
character.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(character);

const startY = 160;
character.y = startY;

function jump() {
    const jumpHeight = 100;

    // 上升
    const upJob = Tween.add(
        character,
        { y: startY },
        { y: startY - jumpHeight },
        0, 0.3,
        Easing.outQuad
    );

    // 下降
    const downJob = Tween.add(
        character,
        { y: startY - jumpHeight },
        { y: startY },
        0, 0.3,
        Easing.inQuad
    );

    // 连接上升和下降动画
    upJob.chain(downJob);
    upJob.start();
}

jump();
```

#### UI 动画

```typescript
const { Shape, stage } = next2d.display;
const { JobEvent } = next2d.events;
const { Tween, Easing } = next2d.ui;

const popup = new Shape();
popup.graphics.beginFill(0x2879be).drawRect(-80, -40, 160, 80).endFill();
popup.x = 140;
popup.y = 100;
stage.addChild(popup);

function showPopup() {
    popup.visible = true;
    popup.scaleX = 0;
    popup.scaleY = 0;
    popup.alpha = 0;

    const job = Tween.add(
        popup,
        { scaleX: 0, scaleY: 0, alpha: 0 },
        { scaleX: 1, scaleY: 1, alpha: 1 },
        0, 0.4,
        Easing.outBack
    );

    job.start();
}

function hidePopup() {
    const job = Tween.add(
        popup,
        { scaleX: 1, scaleY: 1, alpha: 1 },
        { scaleX: 0, scaleY: 0, alpha: 0 },
        0, 0.2,
        Easing.inQuad
    );

    job.addEventListener(JobEvent.COMPLETE, () => {
        popup.visible = false;
    });

    job.start();
}

showPopup();
setTimeout(hidePopup, 1500);
```

#### 金币收集效果

```typescript
const { Shape, stage } = next2d.display;
const { JobEvent } = next2d.events;
const { Tween, Easing } = next2d.ui;

const coin = new Shape();
coin.graphics.beginFill(0xffb300).drawRect(-9, -14, 18, 28).endFill();
stage.addChild(coin);

coin.x = 100;
coin.y = 120;

function coinCollectEffect() {
    const job = Tween.add(
        coin,
        { y: coin.y, alpha: 1, scaleX: 1, scaleY: 1 },
        { y: coin.y - 50, alpha: 0, scaleX: 0.5, scaleY: 0.5 },
        0, 0.5,
        Easing.outQuad
    );

    job.addEventListener(JobEvent.UPDATE, () => {
        coin.rotation += 15;
    });

    job.addEventListener(JobEvent.COMPLETE, () => {
        coin.visible = false; // 不移除，仅隐藏，下次收集时重复使用
    });

    job.start();
}

coinCollectEffect();
```

使用 `removeChild()` 移除时，`stage` 等对象上的 `enterFrame` 侦听器也会被移除，因此本例采用隐藏的方式。详情请参阅[广播事件与 removeChild](/cn/reference/player/events#广播事件与-removechild)。

### 停止和控制

```typescript
const { Shape, stage } = next2d.display;
const { JobEvent, PointerEvent } = next2d.events;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

const job = Tween.add(
    shape,
    { x: 0 },
    { x: 400 },
    0, 2,
    Easing.linear
);

// 在舞台上按下指针可中途停止动画
const stopJob = () => job.stop();
const removeListener = () => stage.removeEventListener(PointerEvent.POINTER_DOWN, stopJob);
stage.addEventListener(PointerEvent.POINTER_DOWN, stopJob);
job.addEventListener(JobEvent.STOP, removeListener);
job.addEventListener(JobEvent.COMPLETE, removeListener);
job.start();
```

## 相关

- [DisplayObject](/cn/reference/player/display-object)
- [事件系统](/cn/reference/player/events)
