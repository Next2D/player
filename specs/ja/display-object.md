# DisplayObject

DisplayObjectは、Next2D Playerにおける全ての表示オブジェクトの基底クラスです。

## プロパティ (Properties)

### 読み取り専用プロパティ

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `instanceId` | number | DisplayObjectのユニークなインスタンスID |
| `isSprite` | boolean | Spriteの機能を所持しているかを返却 |
| `isInteractive` | boolean | InteractiveObjectの機能を所持しているかを返却 |
| `isContainerEnabled` | boolean | コンテナの機能を所持しているかを返却 |
| `isTimelineEnabled` | boolean | MovieClipの機能を所持しているかを返却 |
| `isShape` | boolean | Shapeの機能を所持しているかを返却 |
| `isShapeBatch` | boolean | ShapeBatchの場合はtrue、それ以外はfalse |
| `isVideo` | boolean | Videoの機能を所持しているかを返却 |
| `isText` | boolean | Textの機能を所持しているかを返却 |
| `concatenatedMatrix` | Matrix | ルートレベルまでの結合された変換行列 |
| `dropTarget` | Sprite \| null | 現在ドラッグしているSprite自身。ドラッグ終了後はnull |
| `loaderInfo` | LoaderInfo \| null | この表示オブジェクトが属するファイルの読み込み情報 |
| `mouseX` | number | 対象のDisplayObjectの基準点からのマウスのX座標（ピクセル） |
| `mouseY` | number | 対象のDisplayObjectの基準点からのマウスのY座標（ピクセル） |
| `root` | MovieClip \| Sprite \| null | ステージ直下のルート。例えば `stage.addChild(shape)` で直接追加したShapeでは、型の宣言にかかわらず `shape.root` はShape自身です |

### 読み書きプロパティ

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `name` | string | 名前。getChildByName()で使用される（デフォルト: ""） |
| `startFrame` | number | タイムラインに配置されたときの開始フレーム（デフォルト: 1） |
| `endFrame` | number | タイムラインに配置されたときの終了フレーム（デフォルト: 0） |
| `isMask` | boolean | マスクとしてDisplayObjectにセットされているかを示す（デフォルト: false） |
| `parent` | DisplayObjectContainer \| null | 親コンテナ。ステージ直下では `stage` |
| `alpha` | number | 不透明度（デフォルト: 1）。代入値は0〜1に制限されます。ColorTransformによっては取得値がこの範囲を超えます |
| `blendMode` | IBlendMode | 使用するブレンドモード（デフォルト: BlendMode.NORMAL） |
| `filters` | IFilterArray \| null | [フィルター](/ja/reference/player/filters)（9種類）の配列、またはnull |
| `height` | number | 表示オブジェクトの高さ（ピクセル単位） |
| `width` | number | 表示オブジェクトの幅（ピクセル単位） |
| `colorTransform` | ColorTransform | 表示オブジェクトのColorTransform |
| `matrix` | Matrix | 表示オブジェクトのMatrix |
| `rotation` | number | DisplayObjectインスタンスの回転角度（度単位） |
| `scale9Grid` | Rectangle \| null | Shapeの9分割拡大・縮小で中央にあたる領域。Shape自体に回転や傾きがある場合や、マスクとして描画する場合は無効 |
| `scaleX` | number | 基準点から適用されるオブジェクトの水平スケール値 |
| `scaleY` | number | 基準点から適用されるオブジェクトの垂直スケール値 |
| `visible` | boolean | 表示オブジェクトが可視かどうか（デフォルト: true） |
| `cacheAsBitmap` | Matrix \| null | 描画をビットマップとしてキャッシュします。指定した倍率は表示サイズにも反映されます（デフォルト: null） |
| `x` | number | 親DisplayObjectContainerのローカル座標を基準にしたX座標 |
| `y` | number | 親DisplayObjectContainerのローカル座標を基準にしたY座標 |

## メソッド (Methods)

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `getBounds(targetDisplayObject = null)` | Rectangle | 指定した座標系での外接矩形を返します。省略時はステージ座標を使います |
| `globalToLocal(point)` | Point | pointオブジェクトをステージ（グローバル）座標から表示オブジェクトの（ローカル）座標に変換 |
| `localToGlobal(point)` | Point | pointオブジェクトを表示オブジェクトの（ローカル）座標からステージ（グローバル）座標に変換 |
| `hitTestObject(targetDisplayObject)` | boolean | 2つの表示オブジェクトの外接矩形が交差するかどうかを調べます |
| `hitTestPoint(x, y, shapeFlag = false)` | boolean | ステージ座標の点を外接矩形で判定します。trueを指定すると形状で判定します |
| `getLocalVariable(key)` | any | クラスのローカル変数空間から値を取得 |
| `setLocalVariable(key, value)` | void | クラスのローカル変数空間へ値を保存 |
| `hasLocalVariable(key)` | boolean | クラスのローカル変数空間に値があるかどうかを判断 |
| `deleteLocalVariable(key)` | void | クラスのローカル変数空間の値を削除 |
| `getGlobalVariable(key)` | any | グローバル変数空間から値を取得 |
| `setGlobalVariable(key, value)` | void | グローバル変数空間へ値を保存 |
| `hasGlobalVariable(key)` | boolean | グローバル変数空間に値があるかどうかを判断 |
| `deleteGlobalVariable(key)` | void | グローバル変数空間の値を削除 |
| `clearGlobalVariable()` | void | グローバル変数空間の値を全てクリア |
| `remove()` | void | 親子関係を解除 |

## ブレンドモード

| 定数 | 説明 |
|------|------|
| `BlendMode.NORMAL` | 通常表示 |
| `BlendMode.LAYER` | 子オブジェクトを1つのレイヤーにまとめて合成 |
| `BlendMode.SUBTRACT` | 減算 |
| `BlendMode.ADD` | 加算 |
| `BlendMode.MULTIPLY` | 乗算 |
| `BlendMode.SCREEN` | スクリーン |
| `BlendMode.DARKEN` | 暗くする |
| `BlendMode.LIGHTEN` | 明るくする |
| `BlendMode.DIFFERENCE` | 差分 |
| `BlendMode.OVERLAY` | オーバーレイ |
| `BlendMode.HARDLIGHT` | ハードライト |
| `BlendMode.INVERT` | 反転 |
| `BlendMode.ALPHA` | アルファ |
| `BlendMode.ERASE` | 消去 |

文字列 `"copy"` を指定すると、描画先の色を描画元の色で置き換えます。

## 使用例

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { BlurFilter } = next2d.filters;

const sprite = new Sprite();
const shape = sprite.addChild(new Shape());
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 100, 60).endFill();

// 位置・倍率・回転
sprite.x = 100;
sprite.y = 200;
sprite.scaleX = 1.5;
sprite.scaleY = 1.5;
sprite.rotation = 30;

// 表示制御
sprite.alpha = 0.8;
sprite.visible = true;
sprite.blendMode = "normal";

// フィルター
sprite.filters = [
    new BlurFilter(4, 4)
];

// ステージに追加
stage.addChild(sprite);
```

### 座標変換の例

```typescript
const { Shape } = next2d.display;
const { Point } = next2d.geom;
const displayObject = new Shape();
displayObject.x = 40;
displayObject.y = 20;

// グローバル座標をローカル座標に変換
const globalPoint = new Point(100, 100);
const localPoint = displayObject.globalToLocal(globalPoint); // (60, 80)

// ローカル座標をグローバル座標に変換
const localPos = new Point(0, 0);
const globalPos = displayObject.localToGlobal(localPos); // (40, 20)
```

### 衝突判定の例

```typescript
const { Shape } = next2d.display;
const circle = new Shape();
circle.graphics.beginFill(0x3498db).drawCircle(50, 50, 50).endFill();

console.log(circle.hitTestPoint(5, 5));       // true（外接矩形の内側）
console.log(circle.hitTestPoint(5, 5, true)); // false（円の外側）

const box = new Shape();
box.graphics.beginFill(0xff0000).drawRect(40, 40, 20, 20).endFill();
console.log(circle.hitTestObject(box)); // true
```

`hitTestPoint(x, y, true)` はShapeの塗りを判定します。線の太さは判定に含まれず、線だけの図形には当たりません。読み込んだ画像は透明な部分も含めた矩形で判定します。

### 変数操作の例

```typescript
const { Sprite } = next2d.display;
const displayObject = new Sprite();

// ローカル変数の操作
displayObject.setLocalVariable("score", 100);
const score = displayObject.getLocalVariable("score");
if (displayObject.hasLocalVariable("score")) {
    displayObject.deleteLocalVariable("score");
}

// グローバル変数の操作
displayObject.setGlobalVariable("gameState", "playing");
const state = displayObject.getGlobalVariable("gameState");
displayObject.deleteGlobalVariable("gameState");
```

### cacheAsBitmapの例

`cacheAsBitmap` は、Shapeのベクター図形、TextFieldのテキスト、SpriteやMovieClipの表示内容をビットマップとして再利用します。VideoとShapeBatchの描画には適用されません。

次のような、見た目が変わらないものに使うと描画の負荷を減らせます。

- 動かさない背景や、パネル・アイコンなどのUI部品
- パスの多い複雑な図形
- 位置や透明度だけを変えて動かすもの

自身のスケールを毎フレーム変える場合は、キャッシュも毎回作り直されるため効果がありません。

基本は等倍の `new Matrix()` を使います。**Matrixの倍率はキャッシュの解像度と表示サイズの両方にかかります。** `new Matrix(a, b, c, d, tx, ty)` の横倍率は `√(a² + b²)`、縦倍率は `√(c² + d²)` です。移動量 `tx`、`ty` は使いません。

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { Matrix } = next2d.geom;

const parent = stage.addChild(new Sprite());
const shape = parent.addChild(new Shape());
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 100, 80).endFill();
shape.cacheAsBitmap = new Matrix(2, 0, 0, 2, 0, 0);

console.log(shape.width, shape.height);       // 200, 160
console.log(shape.scaleX, shape.scaleY);       // 2, 2
console.log(shape.hitTestPoint(150, 40));      // true
console.log(shape.getBounds(shape).width);    // 100
console.log(shape.getBounds(parent).width);   // 100

// 元の表示サイズに戻す
shape.scaleX = 0.5;
shape.scaleY = 0.5;
console.log(shape.width, shape.height);       // 100, 80
```

- `width` と `height` の取得値にはキャッシュ倍率が反映されます。例えば、100×80の図形は2倍の指定で200×160と表示されます。
- `scaleX`、`scaleY` は取得時にキャッシュ倍率を含みます。代入値にはさらに倍率がかかるため、`shape.scaleX = shape.scaleX` のような再代入は避けてください。
- `hitTestPoint()` は矩形判定でも形状判定でも自身のキャッシュ倍率を反映します。`getBounds()` と `hitTestObject()` は自身の倍率を含まないため、見た目と判定がずれることがあります。
- `matrix`、`concatenatedMatrix`、`localToGlobal()`、`globalToLocal()` にキャッシュ倍率は含まれません。

キャッシュの解像度は、横と縦それぞれで「Matrixの倍率 × 自身に設定したスケールの大きさ × ステージの倍率」で決まります。上の例でスケールを0.5にすると、解像度も `2 × 0.5` で等倍に戻ります。

### DisplayObjectContainerでのcacheAsBitmap

`Sprite`や`MovieClip`などの`DisplayObjectContainer`に対しても`cacheAsBitmap`を設定できます。
コンテナの全子要素をまとめてテクスチャにキャッシュし、以降のフレームではキャッシュされたテクスチャを再利用します。

```typescript
const { Shape, Sprite, stage } = next2d.display;
const { Matrix } = next2d.geom;

// 複数の子要素を持つSprite
const sprite = new Sprite();
const rect = new Shape();
rect.graphics.beginFill(0xFF0000).drawRect(0, 0, 100, 80).endFill();
sprite.addChild(rect);
const circle = new Shape();
circle.graphics.beginFill(0x00FF00).drawCircle(50, 40, 30).endFill();
sprite.addChild(circle);

// コンテナ全体をビットマップキャッシュ
sprite.cacheAsBitmap = new Matrix();
stage.addChild(sprite);
```

位置を動かしたり、親などの先祖のスケールを変えたりしても、キャッシュは再利用されます。自身のスケールやステージの描画倍率が変わると、キャッシュを作り直します。

キャッシュの再利用中は、子の変更が表示に反映されないことがあります。内容が変わる間は `sprite.cacheAsBitmap = null` で解除してください。

**SpriteとMovieClipでは、`cacheAsBitmap` を設定すると自身の `filters` の効果が表示されません。** ShapeとTextFieldでは併用できます。

## クラス判定（namespace）

表示オブジェクトの機能は `isSprite`、`isShape`、`isShapeBatch`、`isTimelineEnabled` などのフラグで判定できます。例えばMovieClipでは `isSprite` と `isTimelineEnabled` がどちらもtrueです。

`constructor.name` はビルド時に変わることがあるため、クラス名の比較には `namespace` を使います。DisplayObjectとShapeBatchには `namespace` がありません。ステージは `next2d.display.stage` から取得します。

```typescript
const { MovieClip, stage } = next2d.display;
const mc = new MovieClip();
console.log(mc.isTimelineEnabled); // true
console.log(mc.namespace === MovieClip.namespace); // true
console.log(stage.namespace); // "next2d.display.Stage"
```

| クラス | namespace の値 |
|--------|----------------|
| `Stage` | `"next2d.display.Stage"` |
| `Sprite` | `"next2d.display.Sprite"` |
| `MovieClip` | `"next2d.display.MovieClip"` |
| `Shape` | `"next2d.display.Shape"` |
| `Loader` | `"next2d.display.Loader"` |
| `TextField` | `"next2d.display.TextField"` |
| `Video` | `"next2d.media.Video"` |

## 関連項目

- [MovieClip](/ja/reference/player/movie-clip)
- [Sprite](/ja/reference/player/sprite)
