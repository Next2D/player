# Shape

Shapeは、ベクター図形やビットマップ画像を描画する軽量な表示オブジェクトです。子オブジェクトは持てません。ポインター操作を受け付ける場合はSpriteに追加します。

## 継承関係

```mermaid
classDiagram
    DisplayObject <|-- Shape

    class Shape {
        +graphics: Graphics
    }
```

## プロパティ

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `graphics` | Graphics | この Shape オブジェクトに描画されるベクターの描画コマンドを保持する Graphics オブジェクト（読み取り専用） |
| `isShape` | boolean | Shapeの機能を所持しているかを返却（読み取り専用） |
| `isBitmap` | boolean | ビットマップ描画の判定フラグ |
| `src` | string | 指定したURLから画像を読み込み、ビットマップとして表示します |
| `bitmapData` | BitmapData | 現在の幅と高さで作成したBitmapDataを返します（読み取り専用） |
| `namespace` | string | クラスの名前空間を含む文字列 `"next2d.display.Shape"`（読み取り専用） |

## メソッド

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `load(url: string)` | Promise\<void\> | 指定したURLから画像を読み込み、ビットマップとして表示します |
| `clearBitmapBuffer()` | void | ビットマップと既存のGraphicsの描画内容を消去します |
| `setBitmapBuffer(width: number, height: number, buffer: Uint8Array)` | void | 既存の描画内容を消去し、RGBA形式の画素データを設定します |

## SpriteとShapeの違い

| 特徴 | Shape | Sprite |
|------|-------|--------|
| 子オブジェクト | 持てない | 持てる |
| インタラクション | なし | クリック等可能 |
| パフォーマンス | 軽量 | やや重い |
| 用途 | 静的な背景、装飾 | ボタン、コンテナ |

## Imageの読み込み（推奨）

画像を読み込むには `await shape.load(url)` を使います。`src` への代入と `load()` のどちらでも、読み込みが完了するとShapeから `Event.COMPLETE`（`complete`）が配信されます。

| 用途 | 推奨API | 備考 |
|------|---------|------|
| 単一の画像を読み込む | `shape.load(url)` | 指定したURLから画像を読み込み、ビットマップとして表示します |
| 画像の繰り返し描画（タイル） | `graphics.beginBitmapFill(bitmapData, matrix?, repeat?, smooth?)` | `repeat: true` でタイル状に繰り返し描画 |
| 画像の塗りつぶし | `graphics.beginBitmapFill(bitmapData, ...)` | 矩形・円などの図形をビットマップで塗りつぶす |

`shape.bitmapData` は取得するたびに新しいオブジェクトを返します。画素配列は元の画像と共有します。ベクター図形だけのShapeでは `bitmapData.buffer` は `null` です。

### BitmapData

`new next2d.display.BitmapData(width, height)` で作成します。幅と高さを省略すると、どちらも0になります。画像やCanvasから取り込んだ画素は、[ビットマップ塗りつぶし](/ja/reference/player/shape#ビットマップ塗りつぶし) に使えます。

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `width`, `height` | number | 画像の幅と高さ（ピクセル） |
| `buffer` | Uint8Array \| null | RGBA順の画素データ。初期値はnull |
| `image` | HTMLImageElement \| null | 読み込み済みの画像から画素とサイズを取り込みます（書き込み専用） |
| `canvas` | HTMLCanvasElement \| null | Canvasから画素とサイズを取り込みます（書き込み専用） |

画素配列も複製するには `bitmapData.clone()` を使います。

## 使用例

### 基本的な描画

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();

// 塗りつぶし矩形
shape.graphics.beginFill(0x3498db);
shape.graphics.drawRect(0, 0, 150, 100);
shape.graphics.endFill();

stage.addChild(shape);
```

### 複合図形の描画

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

// 背景
g.beginFill(0xecf0f1);
g.drawRoundRect(0, 0, 200, 150, 10, 10);
g.endFill();

// 枠線
g.lineStyle(2, 0x2c3e50);
g.drawRoundRect(0, 0, 200, 150, 10, 10);
g.endLine();

// 内側の装飾
g.beginFill(0xe74c3c);
g.drawCircle(100, 75, 30);
g.endFill();

stage.addChild(shape);
```

### パスの描画

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

g.beginFill(0x9b59b6);

// 星形を描画
g.moveTo(50, 0);
g.lineTo(61, 35);
g.lineTo(98, 35);
g.lineTo(68, 57);
g.lineTo(79, 91);
g.lineTo(50, 70);
g.lineTo(21, 91);
g.lineTo(32, 57);
g.lineTo(2, 35);
g.lineTo(39, 35);
g.lineTo(50, 0);

g.endFill();

stage.addChild(shape);
```

### ベジェ曲線

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

g.lineStyle(3, 0x1abc9c);

// 二次ベジェ曲線
g.moveTo(0, 100);
g.curveTo(50, 0, 100, 100);  // 制御点, 終点

g.curveTo(150, 200, 200, 100);
g.endLine();

stage.addChild(shape);
```

### グラデーション背景

```typescript
const { Shape, stage } = next2d.display;
const { Matrix } = next2d.geom;

const shape = new Shape();
const g = shape.graphics;

// グラデーション用マトリックス
const matrix = new Matrix();
matrix.createGradientBox(
    stage.stageWidth,
    stage.stageHeight,
    Math.PI / 2,  // 90度（縦方向）
    0, 0
);

// 放射状グラデーション
g.beginGradientFill(
    "radial",
    [0x667eea, 0x764ba2],
    [1, 1],
    [0, 255],
    matrix
);
g.drawRect(0, 0, stage.stageWidth, stage.stageHeight);
g.endFill();

// 最背面に配置
stage.addChildAt(shape, 0);
```

### 動的な再描画

```typescript
const { Shape, stage } = next2d.display;
const { Event } = next2d.events;

const shape = stage.addChild(new Shape());
let angle = 0;

// フレームごとに再描画
stage.addEventListener(Event.ENTER_FRAME, () => {
    const g = shape.graphics;

    // 前の描画をクリア
    g.clear();

    // 新しい位置に描画
    const x = 200 + Math.cos(angle) * 100;
    const y = 150 + Math.sin(angle) * 100;

    g.beginFill(0xe74c3c);
    g.drawCircle(x, y, 20);
    g.endFill();

    angle += 0.05;
});
```

### 複数のShapeで構成

```typescript
const { Shape, stage } = next2d.display;

// 背景レイヤー
const bgShape = new Shape();
bgShape.graphics.beginFill(0x2c3e50);
bgShape.graphics.drawRect(0, 0, 400, 300);
bgShape.graphics.endFill();

// 装飾レイヤー
const decorShape = new Shape();
decorShape.graphics.beginFill(0x3498db, 0.5);
decorShape.graphics.drawCircle(100, 100, 80);
decorShape.graphics.drawCircle(300, 200, 60);
decorShape.graphics.endFill();

// 前面レイヤー
const frontShape = new Shape();
frontShape.graphics.lineStyle(2, 0xecf0f1);
frontShape.graphics.drawRect(50, 50, 300, 200);
frontShape.graphics.endLine();

stage.addChild(bgShape);
stage.addChild(decorShape);
stage.addChild(frontShape);
```

## パフォーマンスのヒント

- 位置だけが変わる場合は、図形を一度描き、`x` と `y` を更新します。描き直すときは `graphics.clear()` で前の図形を消去します。
- 1枚の画像を繰り返して領域を塗るには `beginBitmapFill()` を使います。
- 弾やパーティクルのように、同じ図形や画像を異なる位置や角度で大量に表示する場合は、[ShapeBatch](/ja/reference/player/shape-batch) でまとめて描画できます。

### graphicsのパスキャッシュ

別々のShapeでも、塗りや線を含む描画内容と描画倍率などが一致すると、キャッシュを再利用できます。同じパスでも塗りの色が異なると別の描画内容になります。再利用時にもGPUによる描画は行われます。

`x`、`y`、`rotation`、`alpha` を変えてもキャッシュは再利用されます。`scaleX`、`scaleY` を変えると、その倍率のキャッシュを新しく作ります。

```typescript
const { Shape, stage } = next2d.display;
const { Matrix } = next2d.geom;

for (const x of [50, 150]) {
    const shape = new Shape();
    shape.graphics.beginFill(0x3498db).drawCircle(0, 0, 40).endFill();
    shape.x = x;
    shape.y = 50;
    shape.cacheAsBitmap = new Matrix();
    stage.addChild(shape);
}
```

[`cacheAsBitmap`](/ja/reference/player/display-object#cacheasbitmapの例) は等倍での使用が基本です。Matrixの倍率は表示サイズにもかかります。Matrixを2倍、`scaleX` と `scaleY` を0.5にすると、表示サイズもキャッシュの解像度も等倍に戻ります。

## Graphics クラス

Graphicsクラスは、ベクターグラフィックスを描画するための描画APIを提供します。Shape.graphicsプロパティを通じてアクセスします。

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `isDrawable` | boolean | 描画可能な図形があるかどうか（読み取り専用） |
| `xMin`, `yMin` | number | 描画範囲の左端と上端の座標 |
| `xMax`, `yMax` | number | 描画範囲の右端と下端の座標 |

### 塗りつぶしメソッド

| メソッド | 説明 |
|---------|------|
| `beginFill(color: string \| number = 0, alpha = 1)` | 単色の塗りつぶしを開始。色は数値または文字列で指定 |
| `beginGradientFill(type, colors, alphas, ratios, matrix?, spreadMethod?, interpolationMethod?, focalPointRatio?)` | グラデーション塗りつぶしを開始 |
| `beginBitmapFill(bitmapData, matrix?, repeat?, smooth?)` | ビットマップ塗りつぶしを開始 |
| `endFill()` | 塗りつぶしを終了 |

#### beginGradientFill パラメータ

| パラメータ | 型 | 説明 |
|-----------|------|------|
| `type` | string | "linear" または "radial" |
| `colors` | number[] \| string[] | 色の配列（数値または文字列） |
| `alphas` | number[] | 各色の透明度（0-1） |
| `ratios` | number[] | 各色の位置（0-255） |
| `matrix` | Matrix \| null | グラデーションの変換行列（デフォルト: null） |
| `spreadMethod` | string | "pad", "reflect", "repeat"（デフォルト: "pad"） |
| `interpolationMethod` | string | "rgb" または "linearRGB"（デフォルト: "rgb"） |
| `focalPointRatio` | number | 放射状グラデーションの焦点位置（-1 to 1） |

### 線スタイルメソッド

| メソッド | 説明 |
|---------|------|
| `lineStyle(thickness?, color?, alpha?, caps?, joints?, miterLimit?)` | 線のスタイルを設定 |
| `lineGradientStyle(type, colors, alphas, ratios, matrix?, spreadMethod?, interpolationMethod?, focalPointRatio?)` | グラデーション線スタイルを設定 |
| `lineBitmapStyle(bitmapData, matrix?, repeat?, smooth?)` | ビットマップ線スタイルを設定 |
| `endLine()` | 線スタイルを終了 |

`lineGradientStyle()` と `lineBitmapStyle()` は、先に `lineStyle()` で線の太さなどを設定してから呼び出します。

#### lineStyle パラメータ

| パラメータ | 型 | デフォルト | 説明 |
|-----------|------|---------|------|
| `thickness` | number | 1 | 線の太さ（ピクセル）。0以下で線なし |
| `color` | string \| number | 0 | 線の色 |
| `alpha` | number | 1 | 透明度（0-1） |
| `caps` | string | "round" | "none", "round", "square" |
| `joints` | string | "round" | "bevel", "miter", "round" |
| `miterLimit` | number | 3 | マイター結合の限界値 |

### パスメソッド

| メソッド | 説明 |
|---------|------|
| `moveTo(x: number, y: number)` | 描画位置を移動 |
| `lineTo(x: number, y: number)` | 現在位置から指定座標まで直線を描画 |
| `curveTo(controlX, controlY, anchorX, anchorY)` | 二次ベジェ曲線を描画 |
| `cubicCurveTo(controlX1, controlY1, controlX2, controlY2, anchorX, anchorY)` | 三次ベジェ曲線を描画 |

### 図形メソッド

| メソッド | 説明 |
|---------|------|
| `drawRect(x, y, width, height)` | 矩形を描画 |
| `drawRoundRect(x, y, width, height, ellipseWidth, ellipseHeight?)` | 角丸矩形を描画 |
| `drawCircle(x, y, radius)` | 円を描画 |
| `drawEllipse(x, y, width, height)` | 楕円を描画 |

### ユーティリティメソッド

| メソッド | 説明 |
|---------|------|
| `clear()` | すべての描画コマンドをクリア |
| `clone()` | Graphicsオブジェクトを複製 |
| `copyFrom(source: Graphics)` | 別のGraphicsから描画コマンドをコピー |

`clone()` と `copyFrom()` はGraphicsのメソッドで描いた図形の複製に使います。読み込んだアニメーションの図形は、描画内容が複製されない場合があります。

### 詳細な使用例

#### 線形グラデーション

```typescript
const { Shape, stage } = next2d.display;
const { Matrix } = next2d.geom;

const shape = new Shape();
const g = shape.graphics;

const matrix = new Matrix();
matrix.createGradientBox(200, 100, 0, 0, 0);  // 幅, 高さ, 回転, x, y

g.beginGradientFill(
    "linear",                    // タイプ
    [0xff0000, 0x00ff00, 0x0000ff],  // 色
    [1, 1, 1],                   // 透明度
    [0, 127, 255],               // 比率
    matrix
);
g.drawRect(0, 0, 200, 100);
g.endFill();

stage.addChild(shape);
```

#### 三次ベジェ曲線

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

g.lineStyle(2, 0x3498db);

// 滑らかなS字曲線
g.moveTo(0, 100);
g.cubicCurveTo(
    50, 0,     // 制御点1
    150, 200,  // 制御点2
    200, 100   // 終点
);
g.endLine();

stage.addChild(shape);
```

#### ビットマップ塗りつぶし

```typescript
const { Shape, stage } = next2d.display;

// サンプル用のタイル画像を作成
const tile = document.createElement("canvas");
tile.width = tile.height = 32;
const ctx = tile.getContext("2d");
if (ctx) {
    ctx.fillStyle = "#3498db";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillRect(16, 16, 16, 16);
}

const textureShape = new Shape();
await textureShape.load(tile.toDataURL());

// 読み込んだbitmapDataを使ってビットマップ塗りつぶし
const shape = new Shape();
const g = shape.graphics;

g.beginBitmapFill(textureShape.bitmapData, null, true, true);
g.drawRect(0, 0, 400, 300);
g.endFill();

stage.addChild(shape);
```

#### グラデーション線

```typescript
const { Shape, stage } = next2d.display;
const { Matrix } = next2d.geom;

const shape = new Shape();
const g = shape.graphics;

const matrix = new Matrix();
matrix.createGradientBox(200, 200, 0, 0, 0);

g.lineStyle(5);
g.lineGradientStyle(
    "linear",
    [0xff0000, 0x0000ff],
    [1, 1],
    [0, 255],
    matrix
);

g.moveTo(10, 10);
g.lineTo(190, 10);
g.lineTo(190, 190);
g.lineTo(10, 190);
g.lineTo(10, 10);
g.endLine();

stage.addChild(shape);
```

#### 複雑な図形の組み合わせ

```typescript
const { Shape, stage } = next2d.display;

const shape = new Shape();
const g = shape.graphics;

// 外側の矩形（塗りつぶし）
g.beginFill(0x2c3e50);
g.drawRoundRect(0, 0, 200, 150, 15, 15);
g.endFill();

// 内側の円（別の色で塗りつぶし）
g.beginFill(0xe74c3c);
g.drawCircle(100, 75, 40);
g.endFill();

// 装飾線
g.lineStyle(2, 0xecf0f1);
g.moveTo(20, 20);
g.lineTo(180, 20);
g.moveTo(20, 130);
g.lineTo(180, 130);
g.endLine();

stage.addChild(shape);
```

## 関連項目

- [DisplayObject](/ja/reference/player/display-object)
- [ShapeBatch](/ja/reference/player/shape-batch)
- [Sprite](/ja/reference/player/sprite)
- [フィルター](/ja/reference/player/filters)
