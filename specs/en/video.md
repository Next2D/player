# Video

Video is a DisplayObject for playing video content. It supports video formats such as WebM and MP4.

## Inheritance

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

## Properties

| Property | Type | Default | Description |
|-----------|------|----------|------|
| `src` | string | "" | Specifies the URL of the video content |
| `videoWidth` | number | 0 | Video width in pixels. Updates to the video's intrinsic width when the metadata loads |
| `videoHeight` | number | 0 | Video height in pixels. Updates to the video's intrinsic height when the metadata loads |
| `duration` | number | 0 | Video duration in seconds |
| `currentTime` | number | 0 | Current playback position in seconds. Assigning a value leaves the playback position unchanged. Use `seek()` to move to a new position |
| `volume` | number | 1 | Volume from 0 to 1. Assigned values are capped at `SoundMixer.volume` |
| `loop` | boolean | false | Specifies whether to loop the video |
| `autoPlay` | boolean | true | Specifies whether the video starts playing automatically |
| `smoothing` | boolean | true | Specifies whether the video should be smoothed (interpolated) when it is scaled |
| `paused` | boolean | true | Returns whether the video is paused |
| `muted` | boolean | false | Whether the video is muted. You can change this after setting `src` |
| `loaded` | boolean | false | Becomes `true` when the browser first determines that the video can play through to the end (the first `canplaythrough` event) |
| `ended` | boolean | false | Returns whether the video has ended |
| `isVideo` | boolean | true | Always `true` for Video (read-only) |
| `namespace` | string | "next2d.media.Video" | Class identifier shared by the instance and `Video.namespace` (read-only) |

## Methods

| Method | Return Type | Description |
|---------|--------|------|
| `play()` | Promise\<void\> | Plays the video. For manual playback, wait for `Event.COMPLETE` before calling this method |
| `pause()` | void | Pauses the video playback |
| `seek(offset: number)` | void | Seeks to `offset` seconds from the start of the video, up to `duration` |

## Usage Examples

Each example loads `video.mp4`. The width and height passed to the constructor are initial values. To keep the display size fixed, set `width` and `height` after the video loads.

### Basic Video Playback

```typescript
const { stage } = next2d.display;
const { Video } = next2d.media;
const { Event } = next2d.events;

const video = new Video(640, 360);
video.addEventListener(Event.COMPLETE, () => {
    video.width = 640;
    video.height = 360;
});

// Property settings
video.autoPlay = true;   // Auto play
video.loop = false;      // No loop
video.smoothing = true;  // Enable smoothing

video.src = "video.mp4";
stage.addChild(video);
```

If autoplay starts before the player creates an AudioContext, the video starts muted. The player unmutes it the first time the user releases the pointer over the canvas.

### Playback Control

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

// Show the buttons once the video is ready to play
video.addEventListener(Event.COMPLETE, () => {
    addButton("Play", 0, async () => {
        await video.play();
    });
    addButton("Pause", 60, () => video.pause());
    addButton("Stop", 120, () => {
        video.pause();
        video.seek(0);
    });
    addButton("+10 s", 180, () => video.seek(video.currentTime + 10));
    addButton("-10 s", 240, () => video.seek(Math.max(0, video.currentTime - 10)));
});

video.src = "video.mp4";
```

### Event Listening

```typescript
const { stage } = next2d.display;
const { Video } = next2d.media;
const { VideoEvent } = next2d.events;

const video = new Video();

// Play event
video.addEventListener(VideoEvent.PLAY, () => {
    console.log("Playback requested");
});

// Playing event
video.addEventListener(VideoEvent.PLAYING, () => {
    console.log("Playback started");
});

// Pause event
video.addEventListener(VideoEvent.PAUSE, () => {
    console.log("Paused");
});

// Seek event
video.addEventListener(VideoEvent.SEEK, () => {
    console.log("Seek:", video.currentTime);
});

video.src = "video.mp4";
stage.addChild(video);
```

### Displaying Playback Progress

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

// Update progress each frame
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

### Volume Control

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
muteButton.text = "Sound on / off";
muteButton.addEventListener(PointerEvent.POINTER_UP, () => {
    video.muted = !video.muted;
    muteButton.text = video.muted ? "Unmute" : "Mute";
});
stage.addChild(muteButton);
```

### Loop Playback

```typescript
const { stage } = next2d.display;
const { Video } = next2d.media;

const video = new Video();
video.loop = true;  // Enable loop
video.src = "video.mp4";

stage.addChild(video);
```

## VideoEvent

Register listeners for the following events on the Video instance.

| Event | Constant | Description |
|----------|------|------|
| `progress` | `ProgressEvent.PROGRESS` | As the video loads |
| `complete` | `Event.COMPLETE` | When the video is ready to play. With autoplay enabled, this fires after playback starts |
| `play` | `VideoEvent.PLAY` | When playback is requested |
| `playing` | `VideoEvent.PLAYING` | When playback starts |
| `pause` | `VideoEvent.PAUSE` | When playback pauses |
| `seek` | `VideoEvent.SEEK` | Immediately after `seek()` sets the playback position |
| `ended` | `VideoEvent.ENDED` | When playback reaches the end, including the end of each loop |

A video that is not looping pauses when playback ends. Removing a playing Video from the stage or calling `SoundMixer.stopAll()` also triggers `pause`.

To handle pointer input in the video area, add the Video to a Sprite and register a listener on that Sprite.

## Supported Formats

| Format | Extension | Support |
|--------------|--------|----------|
| MP4 (H.264) | .mp4 | Recommended |
| WebM (VP8/VP9) | .webm | Supported |
| Ogg Theora | .ogv | Browser dependent |

## Related

- [DisplayObject](/en/reference/player/display-object)
- [Sound](/en/reference/player/sound)
- [Event System](/en/reference/player/events)
