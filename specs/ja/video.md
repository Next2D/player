# Video

Videoは、動画コンテンツを再生するためのDisplayObjectです。WebM、MP4などの動画フォーマットに対応しています。

## 継承関係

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

## プロパティ

| プロパティ | 型 | デフォルト | 説明 |
|-----------|------|----------|------|
| `src` | string | "" | ビデオコンテンツへのURLを指定します |
| `videoWidth` | number | 0 | 動画の幅（ピクセル）。メタデータ取得時に動画本来の幅に更新されます |
| `videoHeight` | number | 0 | 動画の高さ（ピクセル）。メタデータ取得時に動画本来の高さに更新されます |
| `duration` | number | 0 | 動画の長さ（秒） |
| `currentTime` | number | 0 | 現在の再生位置（秒）。値を代入しても再生位置は変わりません。移動には `seek()` を使います |
| `volume` | number | 1 | 音量（0～1）。設定時の上限は `SoundMixer.volume` です |
| `loop` | boolean | false | ビデオをループ再生するかどうかを指定します |
| `autoPlay` | boolean | true | ビデオの自動再生の設定 |
| `smoothing` | boolean | true | ビデオを拡大/縮小する際にスムージング（補間）するかどうかを指定します |
| `paused` | boolean | true | ビデオが一時停止しているかどうかを返します |
| `muted` | boolean | false | ミュートの状態。`src` の設定後に変更できます |
| `loaded` | boolean | false | 最後まで再生できるとブラウザが判断したとき（最初の `canplaythrough`）に `true` になります |
| `ended` | boolean | false | ビデオが終了したかどうかを返します |
| `isVideo` | boolean | true | Videoでは常に `true`（読み取り専用） |
| `namespace` | string | "next2d.media.Video" | クラス判定に使う値。インスタンスと `Video.namespace` で共通です（読み取り専用） |

## メソッド

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `play()` | Promise\<void\> | 動画を再生します。手動で再生するときは `Event.COMPLETE` を待ちます |
| `pause()` | void | ビデオの再生を一時停止します |
| `seek(offset: number)` | void | 動画の先頭から `offset` 秒の位置に移動します。上限は `duration` です |

## 使用例

各例では `video.mp4` を読み込みます。コンストラクタの幅と高さは初期値です。表示サイズを固定するには、読み込み後に `width` と `height` を設定します。

### 基本的な動画再生

```typescript
const { stage } = next2d.display;
const { Video } = next2d.media;
const { Event } = next2d.events;

const video = new Video(640, 360);
video.addEventListener(Event.COMPLETE, () => {
    video.width = 640;
    video.height = 360;
});

// プロパティ設定
video.autoPlay = true;   // 自動再生
video.loop = false;      // ループしない
video.smoothing = true;  // スムージング有効

video.src = "video.mp4";
stage.addChild(video);
```

自動再生時にAudioContextがまだ作成されていない場合、動画はミュートで始まり、Canvas上で最初にポインターを離したときにミュートが解除されます。

### 再生コントロール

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

// 再生の準備ができてからボタンを表示
video.addEventListener(Event.COMPLETE, () => {
    addButton("再生", 0, async () => {
        await video.play();
    });
    addButton("一時停止", 60, () => video.pause());
    addButton("停止", 120, () => {
        video.pause();
        video.seek(0);
    });
    addButton("10秒進む", 180, () => video.seek(video.currentTime + 10));
    addButton("10秒戻る", 240, () => video.seek(Math.max(0, video.currentTime - 10)));
});

video.src = "video.mp4";
```

### イベントリスニング

```typescript
const { stage } = next2d.display;
const { Video } = next2d.media;
const { VideoEvent } = next2d.events;

const video = new Video();

// 再生イベント
video.addEventListener(VideoEvent.PLAY, () => {
    console.log("再生リクエスト");
});

// 再生開始イベント
video.addEventListener(VideoEvent.PLAYING, () => {
    console.log("再生開始");
});

// 一時停止イベント
video.addEventListener(VideoEvent.PAUSE, () => {
    console.log("一時停止");
});

// シークイベント
video.addEventListener(VideoEvent.SEEK, () => {
    console.log("シーク:", video.currentTime);
});

video.src = "video.mp4";
stage.addChild(video);
```

### 再生進捗の表示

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

// フレームごとに進捗を更新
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

### 音量コントロール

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
muteButton.text = "音声オン / オフ";
muteButton.addEventListener(PointerEvent.POINTER_UP, () => {
    video.muted = !video.muted;
    muteButton.text = video.muted ? "音声オン" : "音声オフ";
});
stage.addChild(muteButton);
```

### ループ再生

```typescript
const { stage } = next2d.display;
const { Video } = next2d.media;

const video = new Video();
video.loop = true;  // ループ有効
video.src = "video.mp4";

stage.addChild(video);
```

## VideoEvent

以下のイベントはVideoに登録します。

| イベント | 定数 | 説明 |
|----------|------|------|
| `progress` | `ProgressEvent.PROGRESS` | 動画の読み込み進捗 |
| `complete` | `Event.COMPLETE` | 再生の準備ができた時。自動再生時は再生開始後 |
| `play` | `VideoEvent.PLAY` | 再生がリクエストされた時 |
| `playing` | `VideoEvent.PLAYING` | 再生が開始された時 |
| `pause` | `VideoEvent.PAUSE` | 一時停止時 |
| `seek` | `VideoEvent.SEEK` | `seek()` で再生位置を指定した直後 |
| `ended` | `VideoEvent.ENDED` | 最後まで再生した時（ループ中も毎回発行） |

ループしない動画は再生終了後に一時停止します。再生中のVideoをステージから外したときや、`SoundMixer.stopAll()` を呼んだときも `pause` が発行されます。

動画の表示領域でポインター操作を受け取るには、VideoをSpriteに追加し、そのSpriteにリスナーを登録します。

## サポートフォーマット

| フォーマット | 拡張子 | 対応状況 |
|--------------|--------|----------|
| MP4 (H.264) | .mp4 | 推奨 |
| WebM (VP8/VP9) | .webm | 対応 |
| Ogg Theora | .ogv | ブラウザ依存 |

## 関連項目

- [DisplayObject](/ja/reference/player/display-object)
- [サウンド](/ja/reference/player/sound)
- [イベントシステム](/ja/reference/player/events)
