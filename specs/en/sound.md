# Sound

Next2D Player provides audio functionality for games and applications, supporting BGM, sound effects, voice, and more.

## Class Structure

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

A class for loading and playing audio files. Extends EventDispatcher.

### Constructor

`new Sound(options?: ISoundOptions)`

| Option | Type | Default | Description |
|-----------|------|----------|------|
| `mode` | "buffer" \| "stream" | "buffer" | Use `"buffer"` for short sound effects and `"stream"` for long background music tracks. The mode is fixed at construction |

### Properties

| Property | Type | Default | Read-only | Description |
|-----------|------|----------|:------------:|------|
| `audioBuffer` | AudioBuffer \| null | null | No | Audio data loaded in buffer mode. Unused in stream mode |
| `loopCount` | number | 0 | No | Loop count setting. 0 for no loop, 9999 for virtually infinite loop |
| `volume` | number | 1 | No | Volume from 0 to 1. `SoundMixer.volume` caps the volume when you set it on an individual Sound and when playback starts |
| `canLoop` | boolean | false | Yes | Whether another loop is possible given the current play count and `loopCount`. Returns `false` while stopped |
| `mode` | "buffer" \| "stream" | "buffer" | Yes | Playback mode specified at construction |

### Methods

| Method | Return Type | Description |
|---------|--------|------|
| `clone()` | Sound | Returns a Sound with the same volume and loop count. In buffer mode, the clone shares the same `AudioBuffer`. The volume is capped at the value of `SoundMixer.volume` when the clone is created |
| `load(request: URLRequest)` | Promise\<void\> | Loads an audio file from the specified URL |
| `play(startTime: number = 0)` | void | Plays from the beginning. In buffer mode, `startTime` schedules playback in seconds on the AudioContext timeline. Use 0 to play immediately. Does nothing if already playing |
| `stop()` | void | Stops the sound playing in the channel |
| `dispose()` | void | Releases held resources and clears `audioBuffer`. Call `load()` again before reusing (the mode remains unchanged) |

### Events

Register listeners on the Sound instance. The same `complete` event fires when loading finishes and when playback ends. To handle only the end of playback, register your listener after `await sound.load(request)`.

| Event | Constant | Description |
|----------|------|------|
| `open` | `Event.OPEN` | When loading starts |
| `progress` | `ProgressEvent.PROGRESS` | As the file loads (buffer mode only) |
| `complete` | `Event.COMPLETE` | When loading finishes and when playback ends |
| `ioError` | `IOErrorEvent.IO_ERROR` | When the audio file cannot be fetched, or when playback fails in stream mode |

In buffer mode, the promise returned by `load()` resolves even on HTTP errors. After the first load, check that `audioBuffer` contains data before starting playback.

## Streaming BGM (stream mode)

Use `new Sound({ mode: "stream" })` to stream an audio file. Streaming saves memory for long background music tracks because the player can start playback without decoding and storing the entire track.

`new Sound()` defaults to buffer mode. The mode is never switched automatically based on file duration or loop count.

### Basic Usage

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

const bgm = new Sound({ mode: "stream" });
await bgm.load(new URLRequest("bgm/stage1.mp3"));
bgm.loopCount = Infinity;
bgm.volume = 0.5;

// Toggle playback each time the user clicks or taps the stage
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

### Stream Mode Specification

| Item | Specification |
|------|------|
| Volume | Playback starts at the lower of `Sound.volume` and `SoundMixer.volume`. Changing `SoundMixer.volume` during playback also overwrites the individual volume setting |
| AudioContext | Shared with existing sounds |
| `load()` | Resolves and dispatches `Event.COMPLETE` **when metadata is available**, without waiting for the entire file to download. Dispatches `Event.OPEN` at load start. No byte-level `ProgressEvent.PROGRESS` events are dispatched |
| Request restrictions | Only GET URLs without `request.data` or custom `requestHeaders` are supported. Unsupported requests reject with `TypeError`. If `withCredentials` is true, the player sets `crossOrigin="use-credentials"`. Otherwise it uses `"anonymous"`. Cross-origin servers must allow CORS |
| Load errors | Rejects and dispatches `IOErrorEvent.IO_ERROR`. There is no automatic fallback to full-file decoding |
| `play()` | Always starts from the beginning. A nonzero `startTime` in `play(startTime)` throws `RangeError`. Calls to `play()` before `load()` completes are ignored |
| `loopCount` | Set before playback. 0 plays once, N adds N repetitions, and `Infinity` uses native media looping. Finite playback dispatches `Event.COMPLETE` once at the end of the last repetition. Intermediate loops, `stop()`, and `dispose()` do not dispatch it. Sample-accurate gapless looping is not guaranteed |
| Autoplay blocking | If autoplay is blocked or playback is interrupted (`AbortError`), the player retries on the next user interaction. Other playback errors stop the stream and dispatch `IOErrorEvent.IO_ERROR` |
| `stop()` | Cancels an outstanding load with `AbortError`. Call `load()` again after cancellation. A loaded stream retains its URL, so `play()` can restart it from the beginning |
| `clone()` | Copies the URL, credential settings, loading state, volume, and loop count. You can play and stop the clone independently |
| `audioBuffer` | Unused in stream mode. Sounds embedded in MovieClips use buffer mode |
| `dispose()` | Releases resources. Call `load()` again before reuse |

Even when streaming, the browser keeps some audio data in memory. Serve long tracks at separate audio file URLs.

## Usage Examples

For each example, place the audio files at the paths specified in `URLRequest`. If the browser restricts autoplay, start playback after a user interaction.

### Basic Audio Playback

```typescript
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

// Create Sound object
const sound = new Sound();

// Load the audio file asynchronously
const request = new URLRequest("bgm.mp3");
await sound.load(request);

if (sound.audioBuffer) {
    sound.play();
} else {
    console.error("Could not load audio");
}
```

### Sound Effect Playback

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

const seJump = new Sound();
await seJump.load(new URLRequest("se/jump.mp3"));

if (seJump.audioBuffer) {
    stage.addEventListener(PointerEvent.POINTER_UP, () => {
        // Clone the sound effect so multiple copies can play at once
        seJump.clone().play();
    });
}
```

### BGM Loop Playback

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

// Stream mode is recommended for long BGM (new Sound() also works)
const bgm = new Sound({ mode: "stream" });

// Load
await bgm.load(new URLRequest("bgm/stage1.mp3"));

// Set volume
bgm.volume = 0.7;  // 70%

// Set the loop count (9999 for nearly indefinite playback)
bgm.loopCount = 9999;

// Start playback
bgm.play();

// Click or tap the stage to stop the BGM
const stopBGM = () => {
    bgm.stop();
    stage.removeEventListener(PointerEvent.POINTER_UP, stopBGM);
};
stage.addEventListener(PointerEvent.POINTER_UP, stopBGM);
```

### Volume Control

```typescript
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

const bgm = new Sound();
await bgm.load(new URLRequest("bgm.mp3"));
if (!bgm.audioBuffer) {
    throw new Error("Could not load BGM");
}

bgm.volume = 0.7;
bgm.play();

// Fade out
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

// After 3 seconds, fade out over 1 second
setTimeout(() => fadeOut(), 3000);
```

### Sound Manager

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

    // Preload sound
    async preload(id: string, url: string) {
        const sound = new Sound();
        await sound.load(new URLRequest(url));
        if (!sound.audioBuffer) {
            throw new Error(`Could not load audio ${url}`);
        }
        this._sounds.set(id, sound);
    }

    // Play BGM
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

    // Stop BGM
    stopBGM() {
        if (this._bgm) {
            this._bgm.stop();
            this._bgm = null;
        }
    }

    // Play SE
    playSE(id: string) {
        const sound = this._sounds.get(id);
        if (sound) {
            const clone = sound.clone();
            clone.volume = this._isMuted ? 0 : this._seVolume;
            clone.play();
        }
    }

    // Toggle mute (applies to sound effects from the next playback)
    toggleMute() {
        this._isMuted = !this._isMuted;
        if (this._bgm) {
            this._bgm.volume = this._isMuted ? 0 : this._bgmVolume;
        }
        return this._isMuted;
    }

    // Set BGM volume
    setBGMVolume(volume: number) {
        this._bgmVolume = Math.max(0, Math.min(1, volume));
        if (this._bgm && !this._isMuted) {
            this._bgm.volume = this._bgmVolume;
        }
    }

    // Set SE volume (applies from the next playback)
    setSEVolume(volume: number) {
        this._seVolume = Math.max(0, Math.min(1, volume));
    }
}

// Usage example
const soundManager = new SoundManager();

// Preload on startup
async function initSounds() {
    await soundManager.preload("bgm_title", "bgm/title.mp3");
    await soundManager.preload("bgm_stage1", "bgm/stage1.mp3");
    await soundManager.preload("se_jump", "se/jump.mp3");
    await soundManager.preload("se_coin", "se/coin.mp3");
    await soundManager.preload("se_damage", "se/damage.mp3");
}

await initSounds();

// During game
soundManager.playBGM("bgm_stage1");
soundManager.playSE("se_jump");
```

## SoundMixer

SoundMixer controls all playing Sound and Video instances together. `stopAll()` stops sounds and pauses videos.

`SoundMixer.volume` (0–1, default: 1) sets the upper limit when you adjust individual volumes. Changing it during playback overwrites the `volume` of each playing Sound and Video. To preserve the balance between background music and sound effects, save their individual volumes and reapply them after the change.

```typescript
const { SoundMixer } = next2d.media;

// Stop sounds and pause videos
SoundMixer.stopAll();

// Change global volume
SoundMixer.volume = 0.5;  // 50%
```

## SoundTransform

SoundTransform specifies the volume and loop count for sounds on MovieClip frames. Create one with `new SoundTransform(volume = 1, loopCount = 0)` and assign it to the MovieClip's `soundTransform` property.

```typescript
const { MovieClip } = next2d.display;
const { SoundTransform } = next2d.media;

const movieClip = new MovieClip();
movieClip.soundTransform = new SoundTransform(0.5, 0);
```

## Supported Formats

| Format | Extension | Support |
|--------------|--------|----------|
| MP3 | .mp3 | Recommended |
| AAC | .m4a, .aac | Supported |
| Ogg Vorbis | .ogg | Browser dependent |
| WAV | .wav | Supported (large file size) |

## Best Practices

1. **Preload** - Preload all audio before game starts
2. **Format** - MP3 recommended (balance of compatibility and compression)
3. **Sound Effects** - Short sounds can use WAV (lower latency)
4. **Volume Management** - Manage BGM and SE volumes separately
5. **Mobile Support** - Start playback after user interaction
6. **Cloning** - Use `clone()` to play multiple copies of the same sound at once
7. **Stream mode for BGM** - Use `new Sound({ mode: "stream" })` for long BGM to avoid full decoding, and buffer mode for sound effects
8. **Release resources** - Release unused Sounds with `dispose()`

## Related

- [MovieClip](/en/reference/player/movie-clip)
- [Video](/en/reference/player/video)
- [Event System](/en/reference/player/events)
