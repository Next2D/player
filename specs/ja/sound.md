# サウンド

Next2D Playerは、ゲームやアプリケーションで必要な音声機能を提供します。BGM、効果音、ボイスなど様々な用途に対応しています。

## クラス構成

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

音声ファイルを読み込み再生するクラスです。EventDispatcherを継承しています。

### コンストラクタ

`new Sound(options?: ISoundOptions)`

| オプション | 型 | デフォルト | 説明 |
|-----------|------|----------|------|
| `mode` | "buffer" \| "stream" | "buffer" | 短い効果音には `"buffer"`、長いBGMには `"stream"` が適しています。生成後は変更できません |

### プロパティ

| プロパティ | 型 | デフォルト | 読み取り専用 | 説明 |
|-----------|------|----------|:------------:|------|
| `audioBuffer` | AudioBuffer \| null | null | - | bufferモードで読み込んだ音声データ。streamモードでは使用しません |
| `loopCount` | number | 0 | - | ループ回数の設定。0でループなし、9999で実質無限ループ |
| `volume` | number | 1 | - | 音量（0～1）。個別の音量設定時と再生開始時は `SoundMixer.volume` が上限です |
| `canLoop` | boolean | false | ○ | 現在の再生回数と `loopCount` から、次のループが可能かを示します。停止中は `false` です |
| `mode` | "buffer" \| "stream" | "buffer" | ○ | 生成時に指定した再生モード |

### メソッド

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `clone()` | Sound | 音量とループ回数を引き継いだSoundを返します。bufferモードでは同じ `AudioBuffer` を共有します。音量は、複製した時点の `SoundMixer.volume` が上限です |
| `load(request: URLRequest)` | Promise\<void\> | 指定したURLから音声ファイルを読み込みます |
| `play(startTime: number = 0)` | void | 音源の先頭から再生します。bufferモードの `startTime` はAudioContext上の再生予約時刻（秒）です。0で即時再生します。再生中は何もしません |
| `stop()` | void | チャンネルで再生しているサウンドを停止します |
| `dispose()` | void | 保持しているリソースを解放し、`audioBuffer`をクリアします。再利用する場合は再度`load()`を呼び出してください（modeは変わりません） |

### イベント

リスナーはSoundに登録します。読み込み完了と再生終了には同じ `complete` が使われます。再生終了だけを受け取る場合は `await sound.load(request)` の後に登録します。

| イベント | 定数 | 説明 |
|----------|------|------|
| `open` | `Event.OPEN` | 読み込み開始時 |
| `progress` | `ProgressEvent.PROGRESS` | 読み込みの進捗（bufferモードのみ） |
| `complete` | `Event.COMPLETE` | 読み込み完了時と再生終了時 |
| `ioError` | `IOErrorEvent.IO_ERROR` | 音声ファイルの取得失敗時やstreamモードの再生エラー時 |

bufferモードでは、HTTPエラーでも `load()` のPromiseが解決します。初回の読み込み後は `audioBuffer` にデータがあることを確認してから再生してください。

## ストリーミングBGM（stream モード）

`new Sound({ mode: "stream" })` を指定すると、音声ファイルをストリーミング再生します。全曲をデコードして保持する必要がないため、長いBGMのメモリ使用量を抑えられます。

`new Sound()` のデフォルトはbufferモードです。ファイルの長さやループ回数によって自動でモードが切り替わることはありません。

### 基本的な使い方

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

const bgm = new Sound({ mode: "stream" });
await bgm.load(new URLRequest("bgm/stage1.mp3"));
bgm.loopCount = Infinity;
bgm.volume = 0.5;

// ステージを押すたびに再生と停止を切り替える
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

### stream モードの仕様

| 項目 | 仕様 |
|------|------|
| 音量 | 再生開始時は `Sound.volume` と `SoundMixer.volume` の小さい方を適用します。再生中に `SoundMixer.volume` を変更すると、個別の音量も上書きされます |
| AudioContext | 既存のSoundと共有 |
| `load()` | **メタデータ取得完了時**にresolveし、`Event.COMPLETE`を発行します（全ファイルのダウンロード完了ではありません）。読み込み開始時に`Event.OPEN`を発行します。バイト単位の`ProgressEvent.PROGRESS`は発行されません |
| リクエスト制限 | `request.data`やカスタム`requestHeaders`を持たないGETのURLのみ対応。非対応の場合は`TypeError`でrejectします。`withCredentials`がtrueなら`crossOrigin="use-credentials"`、それ以外は`"anonymous"`。クロスオリジンの場合はサーバー側でCORSを許可する必要があります |
| 読み込みエラー | rejectし、`IOErrorEvent.IO_ERROR`を発行します。全体デコード方式への自動フォールバックはありません |
| `play()` | 常に先頭から再生します。`play(startTime)`に0以外を指定すると`RangeError`をthrowします。`load()`完了前の`play()`は無視されます |
| `loopCount` | 再生前に設定してください。0で1回再生、Nで追加N回再生、`Infinity`でネイティブのメディアループを使用。有限回再生の場合は最後の終了時に1回だけ`Event.COMPLETE`を発行します。stop/disposeや途中のループでは発行されません。サンプル単位のギャップレスループは保証されません |
| 自動再生ブロック | 自動再生を拒否された場合や再生が中断された場合（`AbortError`）は、次のユーザー操作時に再試行します。その他の再生エラーでは停止して `IOErrorEvent.IO_ERROR` を発行します |
| `stop()` | 読み込み中は `AbortError` でキャンセルされ、再度 `load()` が必要です。読み込み済みの場合はURLが保持され、`play()` で先頭から再生できます |
| `clone()` | URL、認証設定、読み込み状態、音量、ループ回数をコピーします。複製したSoundは個別に再生、停止できます |
| `audioBuffer` | streamモードでは使用しません。MovieClipに埋め込まれたサウンドはbufferモードを使用します |
| `dispose()` | リソースを解放します。再び使うには `load()` が必要です |

ストリーミング再生でも、ブラウザは音声データの一部をメモリに保持します。長い曲は個別の音声ファイルのURLで配信してください。

## 使用例

各例では `URLRequest` に指定したパスに音声ファイルを配置します。自動再生が制限される環境では、ユーザーの操作後に再生を開始してください。

### 基本的な音声再生

```typescript
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

// Soundオブジェクトを作成
const sound = new Sound();

// 音声ファイルを非同期で読み込み
const request = new URLRequest("bgm.mp3");
await sound.load(request);

if (sound.audioBuffer) {
    sound.play();
} else {
    console.error("音声を読み込めませんでした");
}
```

### 効果音の再生

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

const seJump = new Sound();
await seJump.load(new URLRequest("se/jump.mp3"));

if (seJump.audioBuffer) {
    stage.addEventListener(PointerEvent.POINTER_UP, () => {
        // 同じ効果音を重ねて再生できるように複製
        seJump.clone().play();
    });
}
```

### BGMのループ再生

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

// 長いBGMは stream モードの利用を推奨（new Sound() でも再生可能）
const bgm = new Sound({ mode: "stream" });

// 読み込み
await bgm.load(new URLRequest("bgm/stage1.mp3"));

// 音量を設定
bgm.volume = 0.7;  // 70%

// ループ回数を設定（9999で実質無限ループ）
bgm.loopCount = 9999;

// 再生
bgm.play();

// ステージを押してBGMを停止
const stopBGM = () => {
    bgm.stop();
    stage.removeEventListener(PointerEvent.POINTER_UP, stopBGM);
};
stage.addEventListener(PointerEvent.POINTER_UP, stopBGM);
```

### 音量コントロール

```typescript
const { Sound } = next2d.media;
const { URLRequest } = next2d.net;

const bgm = new Sound();
await bgm.load(new URLRequest("bgm.mp3"));
if (!bgm.audioBuffer) {
    throw new Error("BGMを読み込めませんでした");
}

bgm.volume = 0.7;
bgm.play();

// フェードアウト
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

// 3秒後に1秒かけてフェードアウト
setTimeout(() => fadeOut(), 3000);
```

### サウンドマネージャー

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

    // サウンドをプリロード
    async preload(id: string, url: string) {
        const sound = new Sound();
        await sound.load(new URLRequest(url));
        if (!sound.audioBuffer) {
            throw new Error(`音声を読み込めませんでした ${url}`);
        }
        this._sounds.set(id, sound);
    }

    // BGM再生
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

    // BGM停止
    stopBGM() {
        if (this._bgm) {
            this._bgm.stop();
            this._bgm = null;
        }
    }

    // SE再生
    playSE(id: string) {
        const sound = this._sounds.get(id);
        if (sound) {
            const clone = sound.clone();
            clone.volume = this._isMuted ? 0 : this._seVolume;
            clone.play();
        }
    }

    // ミュート切り替え（再生中のSEには反映されず、次の再生から反映）
    toggleMute() {
        this._isMuted = !this._isMuted;
        if (this._bgm) {
            this._bgm.volume = this._isMuted ? 0 : this._bgmVolume;
        }
        return this._isMuted;
    }

    // BGM音量設定
    setBGMVolume(volume: number) {
        this._bgmVolume = Math.max(0, Math.min(1, volume));
        if (this._bgm && !this._isMuted) {
            this._bgm.volume = this._bgmVolume;
        }
    }

    // SE音量設定（次の再生から反映）
    setSEVolume(volume: number) {
        this._seVolume = Math.max(0, Math.min(1, volume));
    }
}

// 使用例
const soundManager = new SoundManager();

// 起動時にプリロード
async function initSounds() {
    await soundManager.preload("bgm_title", "bgm/title.mp3");
    await soundManager.preload("bgm_stage1", "bgm/stage1.mp3");
    await soundManager.preload("se_jump", "se/jump.mp3");
    await soundManager.preload("se_coin", "se/coin.mp3");
    await soundManager.preload("se_damage", "se/damage.mp3");
}

await initSounds();

// ゲーム中
soundManager.playBGM("bgm_stage1");
soundManager.playSE("se_jump");
```

## SoundMixer

再生中のSoundとVideoをまとめて制御します。`stopAll()` はSoundを停止し、Videoを一時停止します。

`SoundMixer.volume`（0～1、デフォルトは1）は、個別に音量を設定するときの上限です。再生中に変更すると、各SoundとVideoの `volume` がその値で上書きされます。BGMと効果音の音量バランスを保つには、個別の音量を保存しておき、変更後に設定し直してください。

```typescript
const { SoundMixer } = next2d.media;

// 音声を停止し、動画を一時停止
SoundMixer.stopAll();

// 全体の音量を変更
SoundMixer.volume = 0.5;  // 50%
```

## SoundTransform

MovieClipのフレームに設定された音声の音量とループ回数を指定します。`new SoundTransform(volume = 1, loopCount = 0)` で作成し、MovieClipの `soundTransform` に設定します。

```typescript
const { MovieClip } = next2d.display;
const { SoundTransform } = next2d.media;

const movieClip = new MovieClip();
movieClip.soundTransform = new SoundTransform(0.5, 0);
```

## サポートフォーマット

| フォーマット | 拡張子 | 対応状況 |
|--------------|--------|----------|
| MP3 | .mp3 | 推奨 |
| AAC | .m4a, .aac | 対応 |
| Ogg Vorbis | .ogg | ブラウザ依存 |
| WAV | .wav | 対応（ファイルサイズ大） |

## ベストプラクティス

1. **プリロード**: ゲーム開始前に全ての音声をプリロード
2. **フォーマット**: MP3を推奨（互換性と圧縮率のバランス）
3. **効果音**: 短い音声はWAVでも可（レイテンシが低い）
4. **音量管理**: BGMとSEの音量を別々に管理
5. **モバイル対応**: ユーザーインタラクション後に再生開始
6. **clone使用**: 同じ音を同時に複数回再生する場合はclone()を使用
7. **BGMはstreamモード**: 長いBGMは`new Sound({ mode: "stream" })`で全曲デコードを避け、SEは従来のbufferモードを使用
8. **リソース解放**: 不要になったSoundは`dispose()`でリソースを解放

## 関連項目

- [MovieClip](/ja/reference/player/movie-clip)
- [Video](/ja/reference/player/video)
- [イベントシステム](/ja/reference/player/events)
