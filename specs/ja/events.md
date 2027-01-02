# イベントシステム

Next2D Playerは、W3C DOMイベントモデルと同様の3フェーズイベントフローを採用しています。

## EventDispatcher

すべてのイベント発行可能なオブジェクトの基底クラスです。

### addEventListener(type, listener, useCapture, priority)

イベントリスナーを登録します。`useCapture` のデフォルトは `false`、`priority` は `0` です。優先度の高いリスナーから実行されます。

```typescript
const { Sprite, Shape, stage } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();
const shape = new Shape();
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 120, 48).endFill();
button.addChild(shape);
stage.addChild(button);

stage.addEventListener(PointerEvent.POINTER_DOWN, () => {
    console.log("キャプチャ");
}, true);

button.addEventListener(PointerEvent.POINTER_DOWN, () => {
    console.log("ボタンが押されました");
}, false, 10);
```

### removeEventListener(type, listener, useCapture)

登録時と同じ関数と `useCapture` を指定してリスナーを削除します。

```typescript
const { stage } = next2d.display;
const { PointerEvent } = next2d.events;

const handler = () => console.log("押下");
stage.addEventListener(PointerEvent.POINTER_DOWN, handler);
stage.removeEventListener(PointerEvent.POINTER_DOWN, handler);
```

### removeAllEventListener(type, useCapture)

タイプと `useCapture` が一致するリスナーをすべて削除します。第2引数を省略すると、キャプチャ用のリスナーは残ります。

```typescript
const { Sprite } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();
button.addEventListener(PointerEvent.POINTER_DOWN, () => console.log("押下"));
button.removeAllEventListener(PointerEvent.POINTER_DOWN);
```

### hasEventListener(type)

指定タイプのリスナーが登録されているか確認します。

```typescript
const { Sprite } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();
button.addEventListener(PointerEvent.POINTER_DOWN, () => console.log("押下"));
if (button.hasEventListener(PointerEvent.POINTER_DOWN)) {
    console.log("ポインターダウンリスナーが登録されています");
}
```

### willTrigger(type)

このオブジェクトまたは祖先がイベントタイプのリスナーを持つか確認します。

```typescript
const { Sprite } = next2d.display;
const { PointerEvent } = next2d.events;

const container = new Sprite();
const button = new Sprite();
container.addChild(button);
container.addEventListener(PointerEvent.POINTER_DOWN, () => console.log("押下"));
if (button.willTrigger(PointerEvent.POINTER_DOWN)) {
    console.log("このオブジェクトまたは祖先にリスナーがあります");
}
```

### dispatchEvent(event)

イベントを同期的に発行し、結果を `boolean` で返します。対象のリスナーがない場合やリスナーで例外が発生した場合は `false` になります。

```typescript
const { Event, EventDispatcher } = next2d.events;

const dispatcher = new EventDispatcher();
dispatcher.addEventListener(Event.CHANGE, () => console.log("変更"));
const dispatched = dispatcher.dispatchEvent(new Event(Event.CHANGE));
console.log(dispatched); // true
```

## Event クラス

`new Event(type, bubbles)` で作成します。`bubbles` のデフォルトは `false` です。

### プロパティ

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `type` | String | イベントタイプ |
| `target` | EventDispatcher \| null | イベント発行元 |
| `currentTarget` | EventDispatcher \| null | 現在のリスナー登録先 |
| `eventPhase` | Number | イベントフェーズ |
| `bubbles` | Boolean | バブリングするか |

`target` と `currentTarget` はイベントの作成時には `null` です。

### メソッド

| メソッド | 説明 |
|----------|------|
| `stopPropagation()` | 現在のフェーズの処理を続け、次のフェーズへの伝播を停止 |
| `stopImmediatePropagation()` | 同じフェーズの残りのリスナーも含めて伝播を即座に停止（ブロードキャストイベントには効きません） |

## 標準イベントタイプ

### 表示リスト関連

| イベント | 定数 | 説明 |
|----------|------|------|
| `added` | `Event.ADDED` | 親コンテナに追加された |
| `addedToStage` | `Event.ADDED_TO_STAGE` | 親コンテナごとの追加を含め、ステージに追加された |
| `removed` | `Event.REMOVED` | 親コンテナから削除された |
| `removedFromStage` | `Event.REMOVED_FROM_STAGE` | 親コンテナごとの削除を含め、ステージから外れた |
| `resize` | `Event.RESIZE` | 描画領域のサイズが更新された（`stage` に発行） |

```typescript
const { Sprite, stage } = next2d.display;
const { Event } = next2d.events;

const sprite = new Sprite();
sprite.addEventListener(Event.ADDED_TO_STAGE, () => {
    console.log("ステージに追加されました");
});
stage.addChild(sprite);
```

### タイムライン関連

| イベント | 定数 | 説明 |
|----------|------|------|
| `enterFrame` | `Event.ENTER_FRAME` | 毎フレーム、描画データの送信前に発行 |
| `frameLabel` | `Event.FRAME_LABEL` | ラベルのあるフレームに到達したとき、`movieClip.currentLabels` 内の該当する `FrameLabel` に発行 |
| `exitFrame` | `Event.EXIT_FRAME` | 描画データの送信までの1フレームの処理が終わったとき、`stage` にのみ発行 |

`exitFrame` は `stage` に登録してください。MovieClipに登録しても届きません。子を `removeChild()` で外しても、`stage` の `exitFrame` リスナーは残ります。

```typescript
const { stage } = next2d.display;
const { Event } = next2d.events;

let frames = 0;
const countFrame = () => {
    if (++frames === 60) {
        console.log("60フレーム経過");
        stage.removeEventListener(Event.EXIT_FRAME, countFrame);
    }
};
stage.addEventListener(Event.EXIT_FRAME, countFrame);
```

### ブロードキャストイベントと removeChild

`enterFrame`（`Event.ENTER_FRAME`）・`keydown`（`KeyboardEvent.KEY_DOWN`）・`keyup`（`KeyboardEvent.KEY_UP`）は、Player全体でリスナーを管理するブロードキャストイベントです。各リスナーはターゲットフェーズで呼ばれ、`target` と `currentTarget` はその登録先になります。

`removeChild` / `removeChildAt` / `removeChildren` で子を外すと、これらのイベントで `useCapture` が `false` のリスナーは、`stage` や他のオブジェクトの分もすべて外れます。外した子にリスナーがなくても同じです。

`hasEventListener` と `removeAllEventListener` もPlayer全体が対象です。`removeEventListener` は登録先を問わず、関数と `useCapture` が一致した最初の登録を削除します。

```typescript
const { Sprite, stage } = next2d.display;
const { Event } = next2d.events;

const container = new Sprite();
const update = () => console.log("フレーム更新");
stage.addEventListener(Event.ENTER_FRAME, update);
stage.hasEventListener(Event.ENTER_FRAME); // true

const child = new Sprite();
container.addChild(child);
container.removeChild(child);

stage.hasEventListener(Event.ENTER_FRAME); // false（キャプチャ登録がない場合）
```

子を外した後も毎フレーム処理を続けたいときは、`enterFrame` を登録し直すか、フレーム末尾でよければ `stage` の `exitFrame` を使います。ブラウザの描画タイミングに合わせるには `requestAnimationFrame` も使えます。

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

### ロード関連

Loaderのイベントは `loader.contentLoaderInfo` に登録します。`loader.loaderInfo` も同じLoaderInfoを返します。

| イベント | 定数 | 説明 |
|----------|------|------|
| `open` | `Event.OPEN` | 読み込み開始 |
| `progress` | `ProgressEvent.PROGRESS` | 読み込みの進捗（`bytesLoaded`、`bytesTotal`） |
| `httpStatus` | `HTTPStatusEvent.HTTP_STATUS` | HTTP応答の受信（`status`、`responseURL`、`responseHeaders`） |
| `complete` | `Event.COMPLETE` | ロード完了 |
| `ioError` | `IOErrorEvent.IO_ERROR` | 読み込みエラー（`text` にエラーの内容） |

進捗を受け取るには、`load()` の前にリスナーを登録します。HTTPエラーでも `await` の後に処理が進むので、ステージに追加する前に `content` を確認します。`content` には前回の結果が残るので、読み込みごとに新しい `Loader` を作ってください。

```typescript
const { Loader, stage } = next2d.display;
const { ProgressEvent } = next2d.events;
const { URLRequest } = next2d.net;

const loader = new Loader();
const onProgress = (event: InstanceType<typeof ProgressEvent>) => {
    if (event.bytesTotal > 0) {
        const percent = Math.floor(event.bytesLoaded / event.bytesTotal * 100);
        console.log(`${percent}% ロード完了`);
    }
};
loader.contentLoaderInfo.addEventListener(ProgressEvent.PROGRESS, onProgress);

await loader.load(new URLRequest("animation.json"));
const content = loader.content;
if (content) {
    stage.addChild(content);
}
```

`loadJSON()` で手元のデータを読み込む場合、通信に伴う `open`、`progress`、`httpStatus` は発行されません。

## ポインターイベント

PointerEventはマウス、ペン、タッチなどのポインターデバイスの操作を統一的に処理します。

| イベント | 定数 | 説明 |
|----------|------|------|
| `pointerdown` | `PointerEvent.POINTER_DOWN` | ボタンの押下開始 |
| `pointerup` | `PointerEvent.POINTER_UP` | ボタンの解放 |
| `pointermove` | `PointerEvent.POINTER_MOVE` | ポインター座標の変化 |
| `pointerover` | `PointerEvent.POINTER_OVER` | ポインターがヒットテスト境界に入った |
| `pointerout` | `PointerEvent.POINTER_OUT` | ポインターがヒットテスト境界を出た |
| `pointerleave` | `PointerEvent.POINTER_LEAVE` | Canvasから離れたとき、直前にポインターが重なっていた対象に発行 |
| `pointercancel` | `PointerEvent.POINTER_CANCEL` | キャンセル用の定数。キャンセル時にPlayerが発行するイベントは `pointerup` です |
| `dblclick` | `PointerEvent.DOUBLE_CLICK` | Canvas上で同じ対象を300ミリ秒以内に2回押すと、2回目は `pointerdown` の代わりに `dblclick` を発行。別の対象を続けて押したときは、それぞれに `pointerdown` を発行 |

座標は、表示オブジェクト内なら `mouseX`、`mouseY`、ステージ上なら `stage.pointer.x`、`stage.pointer.y` で取得できます。

PointerEventからは、ポインターの識別子（`pointerId`）、種類（`pointerType`）、筆圧（`pressure`）、ボタンの状態（`button`、`buttons`）、ブラウザ上の座標（`clientX`、`clientY`）などを取得できます。対応するブラウザのイベントがない場合、これらの値は `undefined` です。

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
    console.log("ローカル座標", sprite.mouseX, sprite.mouseY);
});

sprite.addEventListener(PointerEvent.POINTER_MOVE, () => {
    console.log("ステージ座標", stage.pointer.x, stage.pointer.y);
});

sprite.addEventListener(PointerEvent.DOUBLE_CLICK, () => {
    console.log("ダブルクリック");
});
```

## キーボードイベント

| イベント | 定数 | 説明 |
|----------|------|------|
| `keydown` | `KeyboardEvent.KEY_DOWN` | キー押下 |
| `keyup` | `KeyboardEvent.KEY_UP` | キー解放 |

`removeChild` 時のリスナーの扱いは「[ブロードキャストイベントと removeChild](/ja/reference/player/events#ブロードキャストイベントと-removechild)」を参照してください。

```typescript
const { Shape, stage } = next2d.display;
const { KeyboardEvent } = next2d.events;

const player = stage.addChild(new Shape());
player.graphics.beginFill(0x3498db).drawRect(0, 0, 32, 32).endFill();
player.x = 100;

stage.addEventListener(KeyboardEvent.KEY_DOWN, (event) => {
    console.log("キーコード:", event.keyCode);

    switch (event.keyCode) {
        case 37: // 左矢印
            player.x -= 10;
            break;
        case 39: // 右矢印
            player.x += 10;
            break;
    }
});
```

## ゲームパッドイベント

Web Gamepad APIを通じてゲームコントローラーの入力を処理します。すべてのゲームパッドイベントは `stage` に対して発行されます。

> **ブラウザ要件**: ゲームパッドはページにフォーカスがある状態でコントローラーのボタンを押すことで認識されます（ブラウザのセキュリティ仕様）。

| イベント | 定数 | 説明 |
|----------|------|------|
| `gamepadconnected` | `GamepadEvent.GAMEPAD_CONNECTED` | ゲームパッドが接続・認識された |
| `gamepaddisconnected` | `GamepadEvent.GAMEPAD_DISCONNECTED` | ゲームパッドが切断された |
| `gamepadbuttondown` | `GamepadEvent.BUTTON_DOWN` | ボタンが押された |
| `gamepadbuttonup` | `GamepadEvent.BUTTON_UP` | ボタンが離された |
| `gamepadaxesmotion` | `GamepadEvent.AXES_MOTION` | スティック（軸）が変化した（閾値 0.1） |

### GamepadEvent プロパティ

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `gamepadIndex` | number | ゲームパッドのインデックス番号 |
| `buttonIndex` | number \| undefined | ボタン番号（BUTTON_DOWN/UP 時） |
| `buttonValue` | number \| undefined | ボタンの押し具合 0.0〜1.0（BUTTON_DOWN/UP 時） |
| `axisIndex` | number \| undefined | 軸の番号（AXES_MOTION 時） |
| `axisValue` | number \| undefined | 軸の値 -1.0〜1.0（AXES_MOTION 時） |

```typescript
const { stage } = next2d.display;
const { GamepadEvent } = next2d.events;
type PadEvent = InstanceType<typeof GamepadEvent>;

// 接続・切断
stage.addEventListener(GamepadEvent.GAMEPAD_CONNECTED, (event: PadEvent) => {
    console.log(`ゲームパッド ${event.gamepadIndex} が接続されました`);
});

stage.addEventListener(GamepadEvent.GAMEPAD_DISCONNECTED, (event: PadEvent) => {
    console.log(`ゲームパッド ${event.gamepadIndex} が切断されました`);
});

// ボタン操作
stage.addEventListener(GamepadEvent.BUTTON_DOWN, (event: PadEvent) => {
    console.log(`ボタン ${event.buttonIndex} 押下 (value: ${event.buttonValue})`);
});

stage.addEventListener(GamepadEvent.BUTTON_UP, (event: PadEvent) => {
    console.log(`ボタン ${event.buttonIndex} 解放`);
});

// スティック操作
stage.addEventListener(GamepadEvent.AXES_MOTION, (event: PadEvent) => {
    console.log(`軸 ${event.axisIndex}: ${event.axisValue}`);
});
```

## フォーカスイベント

| イベント | 定数 | 説明 |
|----------|------|------|
| `focusin` | `FocusEvent.FOCUS_IN` | フォーカスを受け取った |
| `focusout` | `FocusEvent.FOCUS_OUT` | フォーカスを失った |

切り替えで相手の入力欄があるときは、イベントの `relatedTarget` に入ります（`focusin` は失った側、`focusout` は受け取る側）。無ければ `null` です。

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;
const { FocusEvent } = next2d.events;

const textField = new TextField();
textField.type = "input";
textField.border = true;
textField.height = 30;
textField.addEventListener(FocusEvent.FOCUS_IN, () => {
    console.log("フォーカスを受け取りました");
});
stage.addChild(textField);
```

## ホイールイベント

| イベント | 定数 | 説明 |
|----------|------|------|
| `wheel` | `WheelEvent.WHEEL` | マウスホイールが回転した |

```typescript
const { stage } = next2d.display;
const { WheelEvent } = next2d.events;

stage.addEventListener(WheelEvent.WHEEL, (event) => {
    console.log("ホイール回転");
});
```

## ビデオイベント

| イベント | 定数 | 説明 |
|----------|------|------|
| `play` | `VideoEvent.PLAY` | 再生がリクエストされた |
| `playing` | `VideoEvent.PLAYING` | 再生が開始された |
| `pause` | `VideoEvent.PAUSE` | 一時停止された |
| `seek` | `VideoEvent.SEEK` | `seek()` で再生位置を指定した直後 |
| `ended` | `VideoEvent.ENDED` | 動画の再生が終了した（ループ中も毎回発行） |

読み込みの進捗と完了については「[Video](/ja/reference/player/video)」を参照してください。

## ジョブイベント

[Tween](/ja/reference/player/tween) のアニメーションでは、`Tween.add()` が返すJobに登録します。

| イベント | 定数 | 説明 |
|----------|------|------|
| `jobupdate` | `JobEvent.UPDATE` | プロパティが更新された |
| `jobstop` | `JobEvent.STOP` | `stop()` が呼ばれた |
| `complete` | `JobEvent.COMPLETE` | ジョブが完了した |

## カスタムイベント

`dispatchEvent()` の呼び出し前にリスナーを登録します。

```typescript
const { Event, EventDispatcher } = next2d.events;

const GAME_OVER = "gameOver";
const gameManager = new EventDispatcher();
gameManager.addEventListener(GAME_OVER, () => {
    console.log("ゲームオーバー");
});

gameManager.dispatchEvent(new Event(GAME_OVER));
```

## イベントの伝播

表示リスト上の通常のイベントは、次の順に処理されます。

1. **キャプチャフェーズ**（`eventPhase = 1`）では、ルートから発行元の親まで、`useCapture` が `true` のリスナーを呼び出します。
2. **ターゲットフェーズ**（`eventPhase = 2`）では、発行元の `useCapture` が `false` のリスナーだけを呼び出します。
3. **バブリングフェーズ**（`eventPhase = 3`）では、発行元の親からルートまで、`useCapture` が `false` のリスナーを呼び出します。`bubbles` が `true` の場合に限ります。

```typescript
const { Sprite } = next2d.display;
const { Event } = next2d.events;

const container = new Sprite();
const child = new Sprite();
container.addChild(child);

const HIT = "hit";
container.addEventListener(HIT, () => console.log("1. キャプチャ"), true);
child.addEventListener(HIT, () => console.log("2. ターゲット"));
container.addEventListener(HIT, () => console.log("3. バブリング"));

child.dispatchEvent(new Event(HIT, true));
```

## 関連項目

- [DisplayObject](/ja/reference/player/display-object)
- [MovieClip](/ja/reference/player/movie-clip)
