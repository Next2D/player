# Next2D Player

Next2D Playerは、WebGL/WebGPUを用いた高速2Dレンダリングエンジンです。Flash Playerのような機能をWeb上で実現し、ベクター描画、Tweenアニメーション、テキスト、音声、動画など、さまざまな要素をサポートしています。

## 主な特徴

- **高速レンダリング**: WebGL/WebGPUを活用した高速2D描画
- **マルチプラットフォーム**: デスクトップからモバイルまで対応
- **豊富なフィルター**: Blur、DropShadow、Glow、Bevelなど多数のフィルターをサポート

## レンダリングパイプライン

Next2D Playerの高速レンダリングを実現するパイプラインの全体像です。

```mermaid
flowchart TB
    %% Main Drawing Flow Chart
    subgraph MainFlow["描画フローチャート - メインレンダリングパイプライン"]
        direction TB

        subgraph Inputs["表示オブジェクト"]
            Shape["Shape<br/>(Bitmap/Vector)"]
            TextField["TextField<br/>(canvas2d)"]
            Video["Video Element"]
        end

        Shape --> MaskCheck
        TextField --> MaskCheck
        Video --> MaskCheck

        MaskCheck{"マスク<br/>レンダリング?"}

        MaskCheck -->|YES| DirectRender["直接レンダリング"]
        DirectRender -->|drawArrays| FinalRender

        MaskCheck -->|NO| CacheCheck1{"キャッシュ<br/>あり?"}

        CacheCheck1 -->|NO| TextureAtlas["テクスチャアトラス<br/>(二分木パッキング)"]
        TextureAtlas --> Coordinates

        CacheCheck1 -->|YES| Coordinates["座標データベース<br/>(x, y, w, h)"]

        Coordinates --> FilterBlendCheck{"フィルター or<br/>ブレンド?"}

        FilterBlendCheck -->|NO| MainArrays
        FilterBlendCheck -->|YES| NeedCache{"キャッシュ<br/>あり?"}

        NeedCache -->|NO| CacheRender["キャッシュにレンダリング"]
        CacheRender --> TextureCache
        NeedCache -->|YES| TextureCache["テクスチャキャッシュ"]

        TextureCache -->|drawArrays| FinalRender

        MainArrays["インスタンス配列<br/>━━━━━━━━━━━━━━━<br/>matrix<br/>colorTransform<br/>Coordinates<br/>━━━━━━━━━━━━━━━<br/><b>バッチレンダリング</b>"]

        MainArrays -->|drawArraysInstanced<br/><b>複数オブジェクトを1回で描画</b>| FinalRender["最終レンダリング"]

        FinalRender -->|60fps| MainFramebuffer["メインフレームバッファ<br/>(ディスプレイ)"]
    end

    %% Branch Flow for Filter/Blend/Mask
    subgraph BranchFlow["フィルター/ブレンド/マスク - 分岐処理"]
        direction TB

        subgraph FilterInputs["表示オブジェクト"]
            Shape2["Shape<br/>(Bitmap/Vector)"]
            TextField2["TextField<br/>(canvas2d)"]
            Video2["Video Element"]
        end

        Shape2 --> CacheCheck2
        TextField2 --> CacheCheck2
        Video2 --> CacheCheck2

        CacheCheck2{"キャッシュ<br/>あり?"}

        CacheCheck2 -->|NO| EffectRender["エフェクトレンダリング"]
        CacheCheck2 -->|YES| BranchArrays
        EffectRender --> BranchArrays

        BranchArrays["インスタンス配列<br/>━━━━━━━━━━━━━━━<br/>matrix<br/>colorTransform<br/>Coordinates<br/>━━━━━━━━━━━━━━━<br/><b>バッチレンダリング</b>"]

        BranchArrays -->|drawArraysInstanced<br/><b>複数オブジェクトを1回で描画</b>| BranchRender["エフェクト結果"]

        BranchRender -->|filter/blend| TextureCache
    end

    %% Connections between flows
    FilterBlendCheck -.->|"分岐フローを<br/>トリガー"| BranchFlow
    BranchArrays -.->|"レンダリング情報<br/>(座標)"| MainArrays
```

### パイプラインの特徴

- **バッチレンダリング**: 複数のオブジェクトを1回のGPUコールで描画
- **テクスチャキャッシュ**: フィルターやブレンド効果を効率的に処理
- **二分木パッキング**: テクスチャアトラスで最適なメモリ使用
- **60fps描画**: 高フレームレートでのスムーズなアニメーション

## DisplayListアーキテクチャ

Next2D Playerは、Flash Playerと同様のDisplayListアーキテクチャを採用しています。

### 主要クラス階層

```
DisplayObject (基底クラス)
├── InteractiveObject
│   ├── DisplayObjectContainer
│   │   ├── Sprite
│   │   │   └── MovieClip
│   │   └── Stage
│   └── TextField
├── Shape
├── ShapeBatch
└── Video
```

### DisplayObjectContainer

子オブジェクトを持つことができるコンテナクラス：

- `addChild(child)`: 子要素を最前面に追加
- `addChildAt(child, index)`: 指定インデックスに子要素を追加
- `removeChild(child)`: 子要素を削除
- `getChildAt(index)`: インデックスから子要素を取得
- `getChildByName(name)`: 名前から子要素を取得

### MovieClip

タイムラインアニメーションを持つDisplayObject：

- `play()`: タイムラインを再生
- `stop()`: タイムラインを停止
- `gotoAndPlay(frame)`: 指定フレームに移動して再生
- `gotoAndStop(frame)`: 指定フレームに移動して停止
- `currentFrame`: 現在のフレーム番号
- `totalFrames`: 総フレーム数

## 基本的な使い方

Playerを起動するには、ステージの幅、高さ、フレームレート（1〜60fps）を指定します。`createRootMovieClip()` の戻り値は `Promise<Sprite>` です。`await` すると描画の準備が整った時点で、ステージに追加されたルートの `Sprite` を取得できます。タイムラインを使う場合は、ルートに `MovieClip` を追加します。

```typescript
const { MovieClip, Shape } = next2d.display;
const { DropShadowFilter } = next2d.filters;

const root = await next2d.createRootMovieClip(800, 600, 60, {
    bgColor: "#ffffff"
});

const mc = root.addChild(new MovieClip());
const shape = mc.addChild(new Shape());
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 100, 60).endFill();

mc.x = 100;
mc.y = 100;
mc.rotation = 15;
mc.filters = [new DropShadowFilter(4, 45, 0x000000, 0.5)];
```

### 起動オプション

`createRootMovieClip()` の第4引数と `next2d.load()` の第2引数には、次のオプションを指定できます。

| オプション | 型 | 説明 |
|-----------|------|------|
| `tagId` | string | Playerを配置するHTML要素のID |
| `width`, `height` | number | 表示領域の幅と高さ（ピクセル）。両方を指定します |
| `fullScreen` | boolean | ウィンドウ全体に表示するかどうか |
| `bgColor` | string | 背景色（例：`"#ffffff"`） |
| `cacheStoreLimit` | number | キャッシュの最大件数。未指定または0で無制限。上限を超えると、長く使われていないものから削除します |

### captureToCanvas

起動後に `next2d.captureToCanvas(displayObject, options?)` を呼ぶと、指定した表示オブジェクトをCanvasに描画できます。戻り値は `Promise<HTMLCanvasElement>` です。

```typescript
const { Shape } = next2d.display;
const shape = new Shape();
shape.graphics.beginFill(0x3498db).drawCircle(32, 32, 32).endFill();

const canvas = await next2d.captureToCanvas(shape, {
    bgColor: "#ffffff",
    bgAlpha: 1
});
console.log(canvas.toDataURL());
```

背景色と不透明度のほか、変換行列（`matrix`）、色変換（`colorTransform`）、出力先（`canvas`）、動画との同期（`videoSync`）を指定できます。

## JSONデータの読み込み

次の例では、Open Animation Toolで書き出した `animation.json` をHTMLと同じディレクトリに置きます。JSONからPlayerを起動するときは `next2d.load()` を使います。ステージのサイズとフレームレートにはJSONの設定が使われます。

```typescript
await next2d.load("animation.json");
```

起動済みのPlayerにアニメーションを追加する場合は `Loader` を使います。`Loader` 単体ではPlayerは起動しません。取得済みのJSONオブジェクトは `await loader.loadJSON(json)` で読み込めます。

```typescript
const { Loader, stage } = next2d.display;
const { URLRequest } = next2d.net;

const loader = new Loader();
await loader.load(new URLRequest("animation.json"));
const content = loader.content;
if (content) {
    stage.addChild(content);
}
```

## 関連ドキュメント

### 表示オブジェクト
- [DisplayObject](/ja/reference/player/display-object) - 全ての表示オブジェクトの基底クラス
- [MovieClip](/ja/reference/player/movie-clip) - タイムラインアニメーション
- [Sprite](/ja/reference/player/sprite) - 子オブジェクトの管理とポインター操作
- [Shape](/ja/reference/player/shape) - ベクター図形と画像の描画
- [ShapeBatch](/ja/reference/player/shape-batch) - 同じ図形や画像を大量にまとめて描画
- [TextField](/ja/reference/player/text-field) - テキスト表示と入力
- [Video](/ja/reference/player/video) - 動画再生

### システム
- [イベントシステム](/ja/reference/player/events) - マウス、キーボード、タッチイベント
- [フィルター](/ja/reference/player/filters) - Blur、DropShadow、Glowなど
- [サウンド](/ja/reference/player/sound) - 音声再生とサウンドエフェクト
- [Tweenアニメーション](/ja/reference/player/tween) - プログラムによるアニメーション
