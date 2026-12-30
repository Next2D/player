# Video

Video 是用于播放视频内容的 DisplayObject。它支持 WebM 和 MP4 等视频格式。

## 继承

```mermaid
classDiagram
    DisplayObject <|-- Video

    class Video {
        +src: string
        +videoWidth: number
        +videoHeight: number
        +duration: number
        +currentTime: number
        +volume: number
        +loop: boolean
        +autoPlay: boolean
        +smoothing: boolean
        +paused: boolean
        +muted: boolean
        +loaded: boolean
        +ended: boolean
        +isVideo: boolean
        +play() Promise~void~
        +pause() void
        +seek(offset) void
    }
```

## 属性

| 属性 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| `src` | string | "" | 指定视频内容的 URL |
| `videoWidth` | number | 0 | 视频宽度（像素）。获取元数据后更新为视频的原始宽度 |
| `videoHeight` | number | 0 | 视频高度（像素）。获取元数据后更新为视频的原始高度 |
| `duration` | number | 0 | 视频时长（秒） |
| `currentTime` | number | 0 | 当前播放位置（秒）。直接赋值不会改变播放位置，请使用 `seek()` 跳转 |
| `volume` | number | 1 | 音量（0～1）。设置时的上限为 `SoundMixer.volume` |
| `loop` | boolean | false | 指定是否循环播放视频 |
| `autoPlay` | boolean | true | 设置自动视频播放 |
| `smoothing` | boolean | true | 指定缩放时是否对视频进行平滑（插值） |
| `paused` | boolean | true | 返回视频是否已暂停 |
| `muted` | boolean | false | 是否静音。设置 `src` 后可更改 |
| `loaded` | boolean | false | 浏览器判断视频可以连续播放到结尾时（首次触发 `canplaythrough` 时）变为 `true` |
| `ended` | boolean | false | 返回视频是否已结束 |
| `isVideo` | boolean | true | 对于 Video，始终为 `true`（只读） |
| `namespace` | string | "next2d.media.Video" | 用于判断类的类型。实例与 `Video.namespace` 的值相同（只读） |

## 方法

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `play()` | Promise\<void\> | 播放视频。手动播放时请等待 `Event.COMPLETE` 事件 |
| `pause()` | void | 暂停视频播放 |
| `seek(offset: number)` | void | 跳转到距视频开头 `offset` 秒的位置，上限为 `duration` |

## 使用示例

各示例均加载 `video.mp4`。构造函数中的宽度和高度是初始值。要固定显示大小，请在加载完成后设置 `width` 和 `height`。

### 基本视频播放

```typescript
const { stage } = next2d.display;
const { Video } = next2d.media;
const { Event } = next2d.events;

const video = new Video(640, 360);
video.addEventListener(Event.COMPLETE, () => {
    video.width = 640;
    video.height = 360;
});

// 设置属性
video.autoPlay = true;   // 自动播放
video.loop = false;      // 不循环
video.smoothing = true;  // 启用平滑处理

video.src = "video.mp4";
stage.addChild(video);
```

自动播放时，如果尚未创建 AudioContext，视频将以静音状态开始播放。用户首次在 Canvas 上松开指针时，视频会解除静音。

### 播放控制

```typescript
const { stage } = next2d.display;
const { Video } = next2d.media;
const { TextField } = next2d.text;
const { Event, PointerEvent } = next2d.events;

const video = new Video();
video.autoPlay = false;
stage.addChild(video);

function addButton(label: string, x: number, action: () => void) {
    const button = new TextField();
    button.text = label;
    button.x = x;
    button.width = 58;
    button.height = 24;
    button.background = true;
    button.border = true;
    button.addEventListener(PointerEvent.POINTER_UP, action);
    stage.addChild(button);
}

// 视频准备好播放后再显示按钮
video.addEventListener(Event.COMPLETE, () => {
    addButton("播放", 0, async () => {
        await video.play();
    });
    addButton("暂停", 60, () => video.pause());
    addButton("停止", 120, () => {
        video.pause();
        video.seek(0);
    });
    addButton("快进10秒", 180, () => video.seek(video.currentTime + 10));
    addButton("快退10秒", 240, () => video.seek(Math.max(0, video.currentTime - 10)));
});

video.src = "video.mp4";
```

### 事件侦听

```typescript
const { stage } = next2d.display;
const { Video } = next2d.media;
const { VideoEvent } = next2d.events;

const video = new Video();

// 播放请求事件
video.addEventListener(VideoEvent.PLAY, () => {
    console.log("请求播放");
});

// 播放开始事件
video.addEventListener(VideoEvent.PLAYING, () => {
    console.log("开始播放");
});

// 暂停事件
video.addEventListener(VideoEvent.PAUSE, () => {
    console.log("暂停");
});

// 跳转事件
video.addEventListener(VideoEvent.SEEK, () => {
    console.log("跳转到：", video.currentTime);
});

video.src = "video.mp4";
stage.addChild(video);
```

### 显示播放进度

```typescript
const { Shape, stage } = next2d.display;
const { TextField } = next2d.text;
const { Event } = next2d.events;
const { Video } = next2d.media;

const video = new Video();
video.src = "video.mp4";
stage.addChild(video);

const progressBar = new Shape();
progressBar.graphics.beginFill(0x3498db).drawRect(0, 22, 200, 5).endFill();
progressBar.scaleX = 0;
stage.addChild(progressBar);

const timeLabel = new TextField();
timeLabel.width = 120;
timeLabel.height = 20;
timeLabel.background = true;
stage.addChild(timeLabel);

// 每帧更新进度
const updateProgress = () => {
    if (video.duration > 0) {
        const progress = video.currentTime / video.duration;
        progressBar.scaleX = progress;
        timeLabel.text = formatTime(video.currentTime) + " / " + formatTime(video.duration);
    }
};
stage.addEventListener(Event.ENTER_FRAME, updateProgress);
video.addEventListener(Event.REMOVED_FROM_STAGE, () => {
    stage.removeEventListener(Event.ENTER_FRAME, updateProgress);
});

function formatTime(seconds: number) {
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${min}:${sec.toString().padStart(2, '0')}`;
}
```

### 音量控制

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { TextField } = next2d.text;
const { Video } = next2d.media;

const video = new Video(640, 360);
video.src = "video.mp4";
video.volume = 0.5;  // 50%

stage.addChild(video);

const muteButton = new TextField();
muteButton.background = true;
muteButton.border = true;
muteButton.height = 24;
muteButton.text = "声音开关";
muteButton.addEventListener(PointerEvent.POINTER_UP, () => {
    video.muted = !video.muted;
    muteButton.text = video.muted ? "开启声音" : "关闭声音";
});
stage.addChild(muteButton);
```

### 循环播放

```typescript
const { stage } = next2d.display;
const { Video } = next2d.media;

const video = new Video();
video.loop = true;  // 启用循环播放
video.src = "video.mp4";

stage.addChild(video);
```

## VideoEvent

请在 Video 上注册以下事件的侦听器。

| 事件 | 常量 | 说明 |
|----------|------|------|
| `progress` | `ProgressEvent.PROGRESS` | 视频加载进度 |
| `complete` | `Event.COMPLETE` | 视频准备好播放时。自动播放时在开始播放后派发 |
| `play` | `VideoEvent.PLAY` | 收到播放请求时 |
| `playing` | `VideoEvent.PLAYING` | 播放开始时 |
| `pause` | `VideoEvent.PAUSE` | 暂停时 |
| `seek` | `VideoEvent.SEEK` | 通过 `seek()` 指定播放位置后立即派发 |
| `ended` | `VideoEvent.ENDED` | 播放到结尾时（循环播放时每次都会派发） |

不循环播放的视频会在播放结束后暂停。将正在播放的 Video 从舞台移除或调用 `SoundMixer.stopAll()` 时也会派发 `pause`。

要在视频显示区域接收指针操作，请将 Video 添加到 Sprite 中，并在该 Sprite 上注册侦听器。

## 支持的格式

| 格式 | 扩展名 | 支持 |
|--------------|--------|----------|
| MP4 (H.264) | .mp4 | 推荐 |
| WebM (VP8/VP9) | .webm | 支持 |
| Ogg Theora | .ogv | 取决于浏览器 |

## 相关

- [DisplayObject](/cn/reference/player/display-object)
- [Sound](/cn/reference/player/sound)
- [事件系统](/cn/reference/player/events)
