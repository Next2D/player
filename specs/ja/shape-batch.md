# ShapeBatch

ShapeBatchは、同じ図形や画像を大量に並べるときに、1つの表示オブジェクトでまとめて描画するクラスです。画像ごとにShapeを置く代わりに使うと、毎フレーム処理する表示オブジェクトの数が減り、CPU負荷を下げられます。

> Player 3.36.0 以降で使えます。画素データを使う `addBitmapSource()` / `setSourceBitmap()` は 3.37.0 以降です。

## 継承関係

```mermaid
classDiagram
    DisplayObject <|-- ShapeBatch

    class ShapeBatch {
        +numInstances: number
        +matrices: Float32Array
        +addSource() number
        +addBitmapSource() number
        +addInstance() number
        +setMatrix() void
        +setVisible() void
    }
```

## 仕組み

ShapeBatchは「元」と「画像」の2つで構成されます。

| 用語 | 説明 |
|------|------|
| 元（source） | 描く内容。`Graphics` の描画命令、またはRGBAの画素データ。同じ条件で描くかぎり、キャッシュを再利用する |
| 画像（instance） | 元を画面に置いた1枚。行列（位置・拡大・回転）と表示の有無を画像ごとに持つ |

1つの元から、何枚でも画像を作れます。画像は番号で指定し、番号の大きいもの（後から足したもの）ほど手前に描かれます。

## プロパティ

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `isShapeBatch` | boolean | ShapeBatchの機能を所持しているかを返却（読み取り専用） |
| `numInstances` | number | 画像の数（読み取り専用） |
| `matrices` | Float32Array | 画像ごとの行列。1枚につき `a, b, c, d, tx, ty` の6つが並ぶ。値を直接書き換えた後は `invalidate()` を呼ぶ（読み取り専用） |

## メソッド

### 元の操作

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `addSource(graphics: Graphics, resolutionX?: number, resolutionY?: number)` | number | 描画命令を元として追加し、元の番号を返す。解像度のデフォルトは1で、`resolutionY` を省略すると `resolutionX` と同じになる |
| `addBitmapSource(width: number, height: number, pixels: Uint8Array)` | number | RGBAの画素データ（幅 × 高さ × 4バイト）を元として追加し、元の番号を返す |
| `setSourceResolution(index: number, resolutionX: number, resolutionY?: number)` | void | `addSource()` で追加した元の解像度を変更する |
| `setSourceBitmap(index: number, width: number, height: number, pixels: Uint8Array)` | void | `addBitmapSource()` で追加した元の画素データを差し替える |
| `invalidateSource(index: number)` | void | 元の `Graphics` を描き直した後に呼び、キャッシュを作り直す |

### 画像の操作

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `addInstance(sourceIndex: number)` | number | 画像を1枚追加し、画像の番号を返す。最初は拡大・回転・移動なしで、表示される |
| `setMatrix(index: number, a: number, b: number, c: number, d: number, tx: number, ty: number)` | void | 画像の行列を設定する |
| `setVisible(index: number, visible: boolean)` | void | 画像の表示・非表示を切り替える |
| `setSourceIndex(index: number, sourceIndex: number)` | void | 画像が使う元を変更する |
| `invalidate()` | void | `matrices` を直接書き換えた後に呼び、変更を反映する |
| `clear()` | void | 元と画像をすべて取り除き、キャッシュを手放す |

画像を1枚だけ取り除くメソッドはありません。使わない画像は `setVisible(index, false)` で隠し、必要になったら再利用します。

## 使用例

### 同じ図形を大量に並べる

```typescript
const { ShapeBatch, Graphics, stage } = next2d.display;

const graphics = new Graphics();
graphics.beginFill(0x3498db).drawCircle(0, 0, 8).endFill();

const batch = new ShapeBatch();
const source = batch.addSource(graphics);

for (let i = 0; i < 1000; ++i) {
    const index = batch.addInstance(source);
    batch.setMatrix(index, 1, 0, 0, 1, Math.random() * 800, Math.random() * 600);
}

stage.addChild(batch);
```

### 毎フレームまとめて動かす

多くの画像を動かすときは、`matrices` を直接書き換えて、最後に `invalidate()` を1回だけ呼びます。

```typescript
const { ShapeBatch, Graphics, stage } = next2d.display;
const { Event } = next2d.events;

const graphics = new Graphics();
graphics.beginFill(0x3498db).drawCircle(0, 0, 8).endFill();

const batch  = new ShapeBatch();
const source = batch.addSource(graphics);
for (let i = 0; i < 500; ++i) {
    const index = batch.addInstance(source);
    batch.setMatrix(index, 1, 0, 0, 1, Math.random() * 800, Math.random() * 600);
}
stage.addChild(batch);

stage.addEventListener(Event.ENTER_FRAME, () => {
    const matrices = batch.matrices;
    for (let i = 0; i < batch.numInstances; ++i) {
        const ty = i * 6 + 5;
        matrices[ty] = (matrices[ty] + 2) % 600; // 下に動かし、端まで来たら上に戻す
    }
    batch.invalidate();
});
```

`addInstance()` で画像を増やすと、`matrices` は別の配列に置き換わることがあります。変数に持ち続けず、使うたびに `batch.matrices` から取得してください。配列は画像の数より長いことがあるので、繰り返しの回数には `numInstances` を使います。

### 拡大して表示する

解像度は、キャッシュする画像の細かさだけを決めます。表示の大きさは `setMatrix()` で決まります。拡大して表示する場合は、表示する倍率に合わせて解像度を上げると、ぼやけずに表示できます。

```typescript
const { ShapeBatch, Graphics, stage } = next2d.display;

const graphics = new Graphics();
graphics.beginFill(0x3498db).drawCircle(0, 0, 8).endFill();

const batch  = new ShapeBatch();
const source = batch.addSource(graphics, 3); // 3倍の細かさでキャッシュ
const index  = batch.addInstance(source);
batch.setMatrix(index, 3, 0, 0, 3, 100, 100); // 3倍に拡大して表示

stage.addChild(batch);
```

### 画素データを使う

```typescript
const { ShapeBatch, stage } = next2d.display;

const width  = 16;
const height = 16;
const pixels = new Uint8Array(width * height * 4).fill(255); // 白い四角

const batch  = new ShapeBatch();
const source = batch.addBitmapSource(width, height, pixels);
batch.addInstance(source);

stage.addChild(batch);
```

幅・高さと画素の内容が同じ元どうしは、描画側の画像を共有します。

## 制限事項

- `filters`・`mask`・`scale9Grid`・`cacheAsBitmap` には対応していないので、設定しないでください。フィルターやマスクが必要な場合は、ShapeBatchを `Sprite` に入れて、その `Sprite` に設定します
- ShapeBatchを、ほかの表示オブジェクトのマスクとして使うことはできません
- 色（`colorTransform` / `alpha`）と `blendMode` は、ShapeBatch全体に設定します。画像ごとには設定できません。合成は1枚ずつ行われるので、画像どうしが重なった部分にもかかります
- ポインターイベントは発行しません。クリックなどを受け取るには、親の `Sprite` にリスナーを登録します
- `hitTestPoint(x, y, true)` は画像ごとに判定しますが、どの画像に当たったかは取得できません。`addBitmapSource()` の元は、透明な部分も含めた矩形で判定します。`hitTestPoint(x, y)` と `hitTestObject()` は、全体を囲む矩形で判定します

## ShapeとShapeBatchの使い分け

| 用途 | 推奨 |
|------|------|
| 数が少ない、または1つずつ色・フィルター・イベントを変えたい | `Shape` / `Sprite` |
| 同じ見た目のものを数百以上並べる（弾、パーティクル、タイルなど） | `ShapeBatch` |

## 関連項目

- [Shape](/ja/reference/player/shape)
- [DisplayObject](/ja/reference/player/display-object)
