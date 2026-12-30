# Tweenアニメーション

Next2D Playerでは、`@next2d/ui`パッケージのTweenシステムを使用して、プログラムによるアニメーションを実装できます。位置、サイズ、透明度などのプロパティを滑らかに変化させることができます。

## Tweenの基本概念

```mermaid
flowchart LR
    Start["開始値"] -->|イージング関数| Progress["進行度 0→1"]
    Progress --> End["終了値"]

    subgraph Easing["イージング"]
        Linear["linear"]
        InQuad["inQuad"]
        OutQuad["outQuad"]
        InOutQuad["inOutQuad"]
    end
```

## Tween.add()

`Tween.add()`メソッドでアニメーション用の`Job`インスタンスを作成します。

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
    0,              // 遅延時間（秒）
    1,              // 継続時間（秒）
    Easing.outQuad
);

// アニメーションを開始
job.start();
```

### パラメータ

| パラメータ | 型 | デフォルト | 説明 |
|-----------|------|----------|------|
| `target` | any | - | アニメーション対象オブジェクト |
| `from` | IObject | - | 開始プロパティ値 |
| `to` | IObject | - | 終了プロパティ値 |
| `delay` | number | 0 | アニメーション開始前の遅延（秒） |
| `duration` | number | 1 | アニメーション継続時間（秒） |
| `ease` | Function \| null | null | イージング関数（デフォルトはlinear） |

`IObject` の各プロパティには数値、または同じ形式のオブジェクトを指定できます。`from` に指定したプロパティのうち、`target` と `to` の両方に存在するものだけを更新します。

### 戻り値

`Job` - アニメーションジョブインスタンス

## Job クラス

Jobクラスは個別のアニメーションジョブを管理します。EventDispatcherを継承しています。

### メソッド

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `start()` | void | アニメーションを開始します |
| `stop()` | void | アニメーションを停止します |
| `chain(nextJob: Job \| null)` | Job \| null | 完了後に実行するジョブを設定し、指定したジョブを返します。`null` で連結を解除します |

### プロパティ

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `target` | any | 対象オブジェクト（読み取り専用） |
| `from` | IObject | 開始値 |
| `to` | IObject | 終了値 |
| `delay` | number | 遅延時間（秒） |
| `duration` | number | 継続時間（秒） |
| `ease` | Function | イージング関数 |
| `currentTime` | number | 遅延を除いた経過時間（秒）。最終更新時に `duration` を超えることがあります |
| `nextJob` | Job \| null | 次の連結ジョブ |

### イベント

`Tween.add()` が返すJobにリスナーを登録します。

| イベント | 定数 | 説明 |
|----------|------|------|
| `jobupdate` | `JobEvent.UPDATE` | プロパティを更新するたびに発行（初回と最終回を含む） |
| `complete` | `JobEvent.COMPLETE` | 最終更新後、連結した次のジョブが始まる前に発行 |
| `jobstop` | `JobEvent.STOP` | `stop()` を呼ぶたびに発行 |

遅延がない場合、最初の更新は `start()` の呼び出し中に行われます。遅延がある場合は、待ち時間が終わってから開始値が適用されます。途中で停止すると `complete` は発行されず、次のジョブも開始されません。

## イージング関数

`Easing`クラスは、11種類のイージングタイプでIn、Out、InOutのバリエーションを含む31種類のイージング関数を提供します。

### Linear / リニア
- `Easing.linear` - 一定速度

### Quadratic (Quad) / 二次関数
- `Easing.inQuad` - ゼロ速度から加速
- `Easing.outQuad` - ゼロ速度まで減速
- `Easing.inOutQuad` - 中間まで加速、その後減速

### Cubic / 三次関数
- `Easing.inCubic` / `Easing.outCubic` / `Easing.inOutCubic`

### Quartic (Quart) / 四次関数
- `Easing.inQuart` / `Easing.outQuart` / `Easing.inOutQuart`

### Quintic (Quint) / 五次関数
- `Easing.inQuint` / `Easing.outQuint` / `Easing.inOutQuint`

### Sinusoidal (Sine) / 正弦波
- `Easing.inSine` / `Easing.outSine` / `Easing.inOutSine`

### Exponential (Expo) / 指数関数
- `Easing.inExpo` / `Easing.outExpo` / `Easing.inOutExpo`

### Circular (Circ) / 円形
- `Easing.inCirc` / `Easing.outCirc` / `Easing.inOutCirc`

### Elastic / 弾性
- `Easing.inElastic` / `Easing.outElastic` / `Easing.inOutElastic`

### Back / バック
- `Easing.inBack` / `Easing.outBack` / `Easing.inOutBack`

### Bounce / バウンス
- `Easing.inBounce` / `Easing.outBounce` / `Easing.inOutBounce`

### イージング関数のパラメータ

すべてのイージング関数は `ease(t, b, c, d)` の順に4つの数値を受け取り、その時点の値を数値で返します。

```typescript
const { Easing } = next2d.ui;

// 0から100へ1秒で移動するときの0.5秒後の位置
const x = Easing.outQuad(0.5, 0, 100, 1);
console.log(x);
```

- `t` - 経過時間（0～d）
- `b` - 開始値
- `c` - 変化量 (終了値 - 開始値)
- `d` - 継続時間

## 使用例

### 基本的な移動アニメーション

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// xを0から400に1秒かけて移動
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

### 複数プロパティの同時アニメーション

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// 移動 + 拡大 + フェードイン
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

### アニメーションの連結 (chain)

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// 最初のアニメーション
const job1 = Tween.add(
    shape,
    { x: 0 },
    { x: 100 },
    0, 1,
    Easing.outQuad
);

// 2つ目のアニメーション
const job2 = Tween.add(
    shape,
    { x: 100 },
    { x: 200 },
    0, 1,
    Easing.inQuad
);

// 連結して実行
job1.chain(job2);
job1.start();
```

### 遅延付きアニメーション

```typescript
const { Shape, stage } = next2d.display;
const { Tween, Easing } = next2d.ui;

const shape = new Shape();
shape.graphics.beginFill(0x2879be).drawRect(0, 0, 32, 32).endFill();
stage.addChild(shape);

// 0.5秒遅延後に1秒かけてフェードアウト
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

### イベントの活用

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

// フレームごとの処理
job.addEventListener(JobEvent.UPDATE, () => {
    console.log("進行中:", job.currentTime);
});

// 完了時の処理
job.addEventListener(JobEvent.COMPLETE, () => {
    console.log("アニメーション完了!");
});

job.start();
```

### ゲームでの活用例

#### キャラクタージャンプ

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

    // 上昇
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

    // 上昇 → 下降を連結
    upJob.chain(downJob);
    upJob.start();
}

jump();
```

#### UI表示アニメーション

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

#### コイン取得エフェクト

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
        coin.visible = false; // 外さずに隠し、次の取得で再利用
    });

    job.start();
}

coinCollectEffect();
```

`removeChild()` で外すと `stage` などの `enterFrame` リスナーも解除されるため、この例では非表示にしています。詳しくは「[ブロードキャストイベントと removeChild](/ja/reference/player/events#ブロードキャストイベントと-removechild)」を参照してください。

### 停止と制御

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

// ステージを押すと途中で停止
const stopJob = () => job.stop();
const removeListener = () => stage.removeEventListener(PointerEvent.POINTER_DOWN, stopJob);
stage.addEventListener(PointerEvent.POINTER_DOWN, stopJob);
job.addEventListener(JobEvent.STOP, removeListener);
job.addEventListener(JobEvent.COMPLETE, removeListener);
job.start();
```

## 関連項目

- [DisplayObject](/ja/reference/player/display-object)
- [イベントシステム](/ja/reference/player/events)
