# MovieClip

MovieClipは、タイムラインアニメーションを持つDisplayObjectContainerです。Open Animation Toolで作成したアニメーションはMovieClipとして再生されます。

## 継承関係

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

## プロパティ

### MovieClip固有のプロパティ

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `currentFrame` | `number` | 現在のフレーム番号（初期値: 1、読み書き可能）。直接代入してもフレーム移動の処理は実行されません |
| `totalFrames` | `number` | フレームの総数（初期値: 1、読み書き可能） |
| `currentFrameLabel` | `FrameLabel \| null` | MovieClipインスタンスのタイムライン内の現在のフレームにあるラベル（読み取り専用） |
| `currentLabels` | `FrameLabel[] \| null` | タイムラインのラベルの配列。ラベルがない場合はnull（読み取り専用） |
| `isPlaying` | `boolean` | 再生状態かどうか（読み取り専用）。作成直後はtrueですが、1フレームだけの場合は再生ヘッドが進みません |
| `isTimelineEnabled` | `boolean` | MovieClipの機能を所持しているかを返却（読み取り専用） |

### DisplayObjectContainerから継承したプロパティ

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `children` | `DisplayObject[]` | 現在のフレームにある直下の子の配列（読み取り専用） |
| `numChildren` | `number` | このオブジェクトの子の数を返す（読み取り専用） |
| `mouseChildren` | `boolean` | オブジェクトの子がマウスまたはユーザー入力デバイスに対応しているかどうかを判断する |
| `mask` | `DisplayObject \| null` | このMovieClipの座標を基準に使うマスク（Shape、Sprite、MovieClip） |
| `isContainerEnabled` | `boolean` | コンテナの機能を所持しているかを返却（読み取り専用） |

## メソッド

### MovieClip固有のメソッド

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `play()` | `void` | 再生を再開します。再生ヘッドはフレーム更新時に進みます |
| `stop()` | `void` | ムービークリップ内の再生ヘッドを停止する |
| `gotoAndPlay(frame: string \| number)` | `void` | 指定されたフレームで再生を開始する |
| `gotoAndStop(frame: string \| number)` | `void` | 指定されたフレームに再生ヘッドを送り、そこで停止させる |
| `nextFrame()` | `void` | 次のフレームに移動して停止します。最終フレームでは何もしません |
| `prevFrame()` | `void` | 前のフレームに移動して停止します。先頭フレームでは何もしません |
| `addFrameLabel(frame_label: FrameLabel)` | `void` | ラベルを追加します。同じフレームのラベルは上書きされ、総フレーム数は変わりません |

`gotoAndPlay()` と `gotoAndStop()` には、フレーム番号またはラベル名を指定します。数値に変換できる文字列はフレーム番号として扱われます。ラベルが見つからない場合は先頭、総フレーム数を超える場合は最終フレームに移動します。

### DisplayObjectContainerから継承したメソッド

`D` はDisplayObjectまたはその派生クラスです。

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `addChild<D>(child: D)` | `D` | 子を追加し、追加した子を返します |
| `addChildAt<D>(child: D, index: number)` | `D` | 指定した位置に子を追加し、追加した子を返します |
| `removeChild(display_object: DisplayObject)` | `void` | 子リストから指定のDisplayObjectインスタンスを削除する |
| `removeChildAt(index: number)` | `void` | 子リストの指定されたインデックス位置から子DisplayObjectを削除する |
| `removeChildren(...indexes: number[])` | `void` | `removeChildren(0, 2)` のように番号を並べて指定します。引数なしでは削除しません |
| `getChildAt<D>(index: number)` | `D \| null` | 指定した位置の子を返します。見つからない場合はnull |
| `getChildByName<D>(name: string)` | `D \| null` | 名前が一致する直下の子を返します。見つからない場合はnull |
| `getChildIndex(display_object: DisplayObject)` | `number` | 子のインデックスを返します。子でない場合は-1 |
| `contains(display_object: DisplayObject)` | `boolean` | 指定したオブジェクトが自分自身または子孫ならtrueを返します |
| `setChildIndex(display_object: DisplayObject, index: number)` | `void` | 表示オブジェクトコンテナの既存の子の位置を変更する |
| `swapChildren(display_object1: DisplayObject, display_object2: DisplayObject)` | `void` | 指定された2つの子オブジェクトのz順序（重ね順）を入れ替える |
| `swapChildrenAt(index1: number, index2: number)` | `void` | 指定されたインデックス位置に該当する2つの子オブジェクトのz順序を入れ替える |

子を削除すると、`enterFrame`、`keydown`、`keyup` の通常のリスナー（`useCapture = false`）は、ほかのオブジェクトや `stage` の登録も含めてPlayer全体で解除されます。

## イベント

### enterFrame

Playerがフレームを更新するたびに、フレームスクリプトの実行後に配信されます。MovieClipを停止しても呼び出されます。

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

ラベルのあるフレームに到達すると、その `FrameLabel` からイベントが配信されます。リスナーはラベルに登録します。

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

描画データの送信まで含めて1フレームの処理が終わると、`stage` に登録したリスナーだけに届きます。MovieClipに登録しても届きません。`removeChild()` でも解除されないため、不要になったら `removeEventListener()` で解除します。

```typescript
const { stage } = next2d.display;
const { Event } = next2d.events;
const onExitFrame = () => {
    console.log("1フレームの処理が完了しました");
    stage.removeEventListener(Event.EXIT_FRAME, onExitFrame);
};
stage.addEventListener(Event.EXIT_FRAME, onExitFrame);
```

## 使用例

### 基本的なアニメーション制御

Open Animation Toolで書き出した `animation.json` をHTMLと同じディレクトリに置き、起動済みのPlayerで読み込みます。青いボタンを押すたびに再生と停止を切り替えます。

```typescript
const { Loader, MovieClip, Shape, Sprite, stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { URLRequest } = next2d.net;

const loader = new Loader();
await loader.load(new URLRequest("animation.json"));

// 読み込み結果がMovieClipの場合だけ再生を制御します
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

### フレームラベルを使った制御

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

### ネストしたMovieClipの制御

名前の付いた子は `getChildByName()` で1階層ずつ取得します。見つからない場合は `null` が返ります。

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

### 子オブジェクトの操作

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

### フレームラベルの動的追加

```typescript
const { FrameLabel, MovieClip } = next2d.display;
const mc = new MovieClip();
mc.totalFrames = 10;
mc.addFrameLabel(new FrameLabel("finish", 10));
mc.gotoAndStop("finish");
console.log(mc.currentFrameLabel?.name); // "finish"
```

### フレームレートの変更

Playerの起動時にフレームレートを指定します。再生中に `stage.frameRate` に代入するだけでは更新間隔は変わりません。

```typescript
// ステージ全体を30fpsで起動
await next2d.createRootMovieClip(800, 600, 30);
```

## FrameLabel

`new FrameLabel(name, frame)` でラベル名とフレーム番号を指定します。

```typescript
const { FrameLabel, MovieClip } = next2d.display;
const mc = new MovieClip();
mc.addFrameLabel(new FrameLabel("idle", 1));
mc.currentLabels?.forEach((label) => {
    console.log(label.name, label.frame);
});
```

## 関連項目

- [Sprite](/ja/reference/player/sprite)
- [イベントシステム](/ja/reference/player/events)
