# Sound

Next2D Player 为游戏和应用程序提供音频功能，支持 BGM、音效、语音等。

## 类结构

```mermaid
classDiagram
    EventDispatcher <|-- Sound
    class Sound {
        +constructor(options)
        +mode: String
        +audioBuffer: AudioBuffer
        +volume: Number
        +loopCount: Number
        +load(request): Promise
        +play(startTime): void
        +stop(): void
        +clone(): Sound
        +dispose(): void
    }
    class SoundTransform {
        +volume: Number
        +loopCount: Number
    }
    class SoundMixer {
        +volume: Number
        +stopAll(): void
    }
```

## Sound

用于加载和播放音频文件的类。继承自 EventDispatcher。

### 构造函数

`new Sound(options?: ISoundOptions)`

| 选项 | 类型 | 默认值 | 说明 |
|-----------|------|----------|------|
| `mode` | "buffer" \| "stream" | "buffer" | 短音效适合使用 `"buffer"`，长 BGM 适合使用 `"stream"`。创建后无法更改 |

### 属性

| 属性 | 类型 | 默认值 | 只读 | 说明 |
|-----------|------|----------|:------------:|------|
| `audioBuffer` | AudioBuffer \| null | null | - | 在 buffer 模式下加载的音频数据。stream 模式下不使用 |
| `loopCount` | number | 0 | - | 循环次数。0 表示不循环，9999 表示几乎无限循环 |
| `volume` | number | 1 | - | 音量（0～1）。单独设置音量和开始播放时，上限均为 `SoundMixer.volume` |
| `canLoop` | boolean | false | 是 | 根据当前播放次数和 `loopCount` 判断能否继续循环。停止时为 `false` |
| `mode` | "buffer" \| "stream" | "buffer" | 是 | 创建时指定的播放模式 |

### 方法

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `clone()` | Sound | 返回保留原音量和循环次数的 Sound。在 buffer 模式下共享同一个 `AudioBuffer`。音量以复制时的 `SoundMixer.volume` 为上限 |
| `load(request: URLRequest)` | Promise\<void\> | 从指定 URL 加载音频文件 |
| `play(startTime: number = 0)` | void | 从音频开头播放。在 buffer 模式下，`startTime` 是 AudioContext 时间轴上预定开始播放的时刻（秒）。0 表示立即播放。如果已在播放则不执行任何操作 |
| `stop()` | void | 停止通道中正在播放的声音 |
| `dispose()` | void | 释放持有的资源并清除 `audioBuffer`。重新使用前请再次调用 `load()`（mode 保持不变） |

### 事件

请在 Sound 上注册侦听器。加载完成和播放结束时都会派发 `complete`。如果只想接收播放结束事件，请在 `await sound.load(request)` 之后注册侦听器。

| 事件 | 常量 | 说明 |
|----------|------|------|
| `open` | `Event.OPEN` | 开始加载时 |
| `progress` | `ProgressEvent.PROGRESS` | 加载进度（仅限 buffer 模式） |
| `complete` | `Event.COMPLETE` | 加载完成和播放结束时 |
| `ioError` | `IOErrorEvent.IO_ERROR` | 获取音频文件失败或在 stream 模式下发生播放错误时 |

在 buffer 模式下，即使发生 HTTP 错误，`load()` 返回的 Promise 也会兑现。首次加载后，请确认 `audioBuffer` 中有数据再播放。

## 流式 BGM（stream 模式）

使用 `new Sound({ mode: "stream" })` 可以流式播放音频文件。由于无需解码并保存整首曲目，因此可以降低长 BGM 的内存占用。

`new Sound()` 默认为 buffer 模式。不会根据文件时长或循环次数自动切换模式。

### 基本用法

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

const bgm = new Sound({ mode: "stream" });
await bgm.load(new URLRequest("bgm/stage1.mp3"));
bgm.loopCount = Infinity;
bgm.volume = 0.5;

// 每次在舞台上松开指针时切换播放和停止状态
let playing = false;
stage.addEventListener(PointerEvent.POINTER_UP, () => {
    if (playing) {
        bgm.stop();
    } else {
        bgm.play();
    }
    playing = !playing;
});
```

### stream 模式规范

| 项目 | 规范 |
|------|------|
| 音量 | 开始播放时取 `Sound.volume` 和 `SoundMixer.volume` 中的较小值。播放期间更改 `SoundMixer.volume` 会覆盖单独设置的音量 |
| AudioContext | 与现有 Sound 共享 |
| `load()` | 在**获取元数据后**，Promise 即兑现并派发 `Event.COMPLETE`，无需等待整个文件下载完成。加载开始时派发 `Event.OPEN`。不会派发按字节计的 `ProgressEvent.PROGRESS` |
| 请求限制 | 仅支持不带 `request.data` 或自定义 `requestHeaders` 的 GET 请求 URL。不支持的请求会导致 Promise 以 `TypeError` 拒绝。`withCredentials` 为 true 时使用 `crossOrigin="use-credentials"`，否则使用 `"anonymous"`。跨域时服务器需要允许 CORS |
| 加载错误 | Promise 被拒绝，同时派发 `IOErrorEvent.IO_ERROR`。不会自动回退到整体解码方式 |
| `play()` | 始终从头开始播放。向 `play(startTime)` 传入非 0 值会抛出 `RangeError`。`load()` 完成前调用 `play()` 会被忽略 |
| `loopCount` | 请在播放前设置。0 表示播放一次，N 表示额外播放 N 次，`Infinity` 使用原生媒体循环。有限次播放时仅在最后一次结束时派发一次 `Event.COMPLETE`。调用 stop/dispose 或在中途循环时不会派发。不保证采样级精确的无缝循环 |
| 自动播放限制 | 自动播放被阻止或播放中断（`AbortError`）时，会在用户下次操作时重试。发生其他播放错误时会停止播放并派发 `IOErrorEvent.IO_ERROR` |
| `stop()` | 如果正在加载，则以 `AbortError` 取消加载，之后需要再次调用 `load()`。如果已加载，则保留 URL，调用 `play()` 即可从头播放 |
| `clone()` | 复制 URL、身份验证设置、加载状态、音量和循环次数。复制的 Sound 可以独立播放和停止 |
| `audioBuffer` | stream 模式不使用此属性。嵌入 MovieClip 中的声音使用 buffer 模式 |
| `dispose()` | 释放资源。再次使用前需调用 `load()` |

即使采用流式播放，浏览器仍会在内存中保留部分音频数据。请将长曲目作为独立的音频文件，通过各自的 URL 提供。

## 使用示例

请将各示例所需的音频文件放在 `URLRequest` 指定的路径下。在限制自动播放的环境中，请在用户操作后开始播放。

### 基本音频播放

```typescript
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

// 创建 Sound 对象
const sound = new Sound();

// 异步加载音频文件
const request = new URLRequest("bgm.mp3");
await sound.load(request);

if (sound.audioBuffer) {
    sound.play();
} else {
    console.error("无法加载音频");
}
```

### 音效播放

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

const seJump = new Sound();
await seJump.load(new URLRequest("se/jump.mp3"));

if (seJump.audioBuffer) {
    stage.addEventListener(PointerEvent.POINTER_UP, () => {
        // 复制音效，以便叠加播放同一音效
        seJump.clone().play();
    });
}
```

### BGM 循环播放

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

// 长 BGM 推荐使用 stream 模式（也可以用 new Sound() 播放）
const bgm = new Sound({ mode: "stream" });

// 加载
await bgm.load(new URLRequest("bgm/stage1.mp3"));

// 设置音量
bgm.volume = 0.7;  // 70%

// 设置循环次数（9999 表示几乎无限循环）
bgm.loopCount = 9999;

// 播放
bgm.play();

// 在舞台上松开指针以停止 BGM
const stopBGM = () => {
    bgm.stop();
    stage.removeEventListener(PointerEvent.POINTER_UP, stopBGM);
};
stage.addEventListener(PointerEvent.POINTER_UP, stopBGM);
```

### 音量控制

```typescript
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

const bgm = new Sound();
await bgm.load(new URLRequest("bgm.mp3"));
if (!bgm.audioBuffer) {
    throw new Error("无法加载 BGM");
}

bgm.volume = 0.7;
bgm.play();

// 淡出
async function fadeOut(duration = 1000) {
    const startVolume = bgm.volume;
    const startTime = Date.now();

    return new Promise<void>((resolve) => {
        const fade = () => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(1, elapsed / duration);

            bgm.volume = startVolume * (1 - progress);

            if (progress >= 1) {
                bgm.stop();
                resolve();
            } else {
                requestAnimationFrame(fade);
            }
        };
        fade();
    });
}

// 3 秒后开始淡出，持续 1 秒
setTimeout(() => fadeOut(), 3000);
```

### 音频管理器

```typescript
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

type SoundInstance = InstanceType<typeof Sound>;

class SoundManager {
    private _sounds = new Map<string, SoundInstance>();
    private _bgm: SoundInstance | null = null;
    private _bgmVolume = 0.7;
    private _seVolume = 1.0;
    private _isMuted = false;

    // 预加载音频
    async preload(id: string, url: string) {
        const sound = new Sound();
        await sound.load(new URLRequest(url));
        if (!sound.audioBuffer) {
            throw new Error(`无法加载音频 ${url}`);
        }
        this._sounds.set(id, sound);
    }

    // 播放 BGM
    playBGM(id: string, loops = 9999) {
        this.stopBGM();

        const sound = this._sounds.get(id);
        if (sound) {
            this._bgm = sound.clone();
            this._bgm.volume = this._isMuted ? 0 : this._bgmVolume;
            this._bgm.loopCount = loops;
            this._bgm.play();
        }
    }

    // 停止 BGM
    stopBGM() {
        if (this._bgm) {
            this._bgm.stop();
            this._bgm = null;
        }
    }

    // 播放音效
    playSE(id: string) {
        const sound = this._sounds.get(id);
        if (sound) {
            const clone = sound.clone();
            clone.volume = this._isMuted ? 0 : this._seVolume;
            clone.play();
        }
    }

    // 切换静音状态（音效从下次播放起生效）
    toggleMute() {
        this._isMuted = !this._isMuted;
        if (this._bgm) {
            this._bgm.volume = this._isMuted ? 0 : this._bgmVolume;
        }
        return this._isMuted;
    }

    // 设置 BGM 音量
    setBGMVolume(volume: number) {
        this._bgmVolume = Math.max(0, Math.min(1, volume));
        if (this._bgm && !this._isMuted) {
            this._bgm.volume = this._bgmVolume;
        }
    }

    // 设置音效音量（从下次播放起生效）
    setSEVolume(volume: number) {
        this._seVolume = Math.max(0, Math.min(1, volume));
    }
}

// 使用示例
const soundManager = new SoundManager();

// 启动时预加载
async function initSounds() {
    await soundManager.preload("bgm_title", "bgm/title.mp3");
    await soundManager.preload("bgm_stage1", "bgm/stage1.mp3");
    await soundManager.preload("se_jump", "se/jump.mp3");
    await soundManager.preload("se_coin", "se/coin.mp3");
    await soundManager.preload("se_damage", "se/damage.mp3");
}

await initSounds();

// 游戏中
soundManager.playBGM("bgm_stage1");
soundManager.playSE("se_jump");
```

## SoundMixer

统一控制正在播放的 Sound 和 Video。`stopAll()` 会停止 Sound 并暂停 Video。

`SoundMixer.volume`（0～1，默认为 1）是单独设置音量时的上限。在播放期间更改它，会将各个 Sound 和 Video 的 `volume` 覆盖为该值。要保持 BGM 和音效的音量平衡，请先保存各自的音量，更改后再重新设置。

```typescript
const { SoundMixer } = next2d.media;

// 停止音频并暂停视频
SoundMixer.stopAll();

// 更改全局音量
SoundMixer.volume = 0.5;  // 50%
```

## SoundTransform

用于指定 MovieClip 帧上音频的音量和循环次数。使用 `new SoundTransform(volume = 1, loopCount = 0)` 创建实例，再将其赋给 MovieClip 的 `soundTransform`。

```typescript
const { MovieClip } = next2d.display;
const { SoundTransform } = next2d.media;

const movieClip = new MovieClip();
movieClip.soundTransform = new SoundTransform(0.5, 0);
```

## 支持的格式

| 格式 | 扩展名 | 支持 |
|--------------|--------|----------|
| MP3 | .mp3 | 推荐 |
| AAC | .m4a, .aac | 支持 |
| Ogg Vorbis | .ogg | 取决于浏览器 |
| WAV | .wav | 支持（文件大小较大） |

## 最佳实践

1. **预加载**：在游戏开始前预加载所有音频
2. **格式**：推荐 MP3（兼顾兼容性和压缩率）
3. **音效**：短音效可以使用 WAV（延迟更低）
4. **音量管理**：分别管理 BGM 和音效的音量
5. **移动端支持**：在用户交互后开始播放
6. **使用 clone**：要同时多次播放同一段声音，请使用 clone()
7. **BGM 使用 stream 模式**：长 BGM 使用 `new Sound({ mode: "stream" })` 避免整体解码，音效使用原有的 buffer 模式
8. **释放资源**：不再需要的 Sound 请通过 `dispose()` 释放资源

## 相关

- [MovieClip](/cn/reference/player/movie-clip)
- [Video](/cn/reference/player/video)
- [事件系统](/cn/reference/player/events)
