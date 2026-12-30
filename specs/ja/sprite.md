# Sprite

SpriteはDisplayObjectContainerです。MovieClipの基底クラスであり、タイムラインを持たない動的なオブジェクト管理に使用します。

## 継承関係

```mermaid
classDiagram
    DisplayObject <|-- InteractiveObject
    InteractiveObject <|-- DisplayObjectContainer
    DisplayObjectContainer <|-- Sprite
    Sprite <|-- MovieClip

    class Sprite {
        +buttonMode: Boolean
        +useHandCursor: Boolean
    }
```

## プロパティ

### Sprite固有のプロパティ

| プロパティ | 型 | 読取専用 | デフォルト | 説明 |
|-----------|------|:--------:|------------|------|
| `isSprite` | boolean | Yes | true | Spriteの機能を所持しているかを返却 |
| `buttonMode` | boolean | No | false | このスプライトのボタンモードを指定します |
| `useHandCursor` | boolean | No | true | buttonModeがtrueの場合にハンドカーソルを表示するかどうか |
| `hitArea` | Sprite \| null | No | null | ポインター判定に使う別のSpriteを指定します。設定先のSpriteにも子が必要です |
| `soundTransform` | SoundTransform \| null | No | null | MovieClip自身のフレームサウンドを制御します。親Spriteの設定は子に引き継がれません |

### DisplayObjectContainerから継承されるプロパティ

| プロパティ | 型 | 読取専用 | デフォルト | 説明 |
|-----------|------|:--------:|------------|------|
| `isContainerEnabled` | boolean | Yes | true | コンテナの機能を所持しているかを返却 |
| `mouseChildren` | boolean | No | true | オブジェクトの子がマウスまたはユーザー入力デバイスに対応しているかどうか |
| `children` | DisplayObject[] | Yes | [] | 直下の子を表示順に並べた配列。追加や削除にはコンテナのメソッドを使います |
| `numChildren` | number | Yes | - | このオブジェクトの子の数を返します |
| `mask` | DisplayObject \| null | No | null | Shape、Sprite、MovieClipをマスクに指定できます |

### InteractiveObjectから継承されるプロパティ

| プロパティ | 型 | 読取専用 | デフォルト | 説明 |
|-----------|------|:--------:|------------|------|
| `isInteractive` | boolean | Yes | true | InteractiveObjectの機能を所持しているかを返却 |
| `mouseEnabled` | boolean | No | true | このオブジェクトでマウスまたはその他のユーザー入力メッセージを受け取るかどうか |

### DisplayObjectから継承されるプロパティ

| プロパティ | 型 | 読取専用 | デフォルト | 説明 |
|-----------|------|:--------:|------------|------|
| `instanceId` | number | Yes | - | DisplayObjectのユニークなインスタンスID |
| `name` | string | No | "" | 名前を返却します。getChildByName()で使用されます |
| `parent` | DisplayObjectContainer \| null | No | null | 親コンテナ。ステージ直下では `stage` |
| `x` | number | No | 0 | 親DisplayObjectContainerのローカル座標を基準にしたx座標 |
| `y` | number | No | 0 | 親DisplayObjectContainerのローカル座標を基準にしたy座標 |
| `width` | number | No | - | 表示オブジェクトの幅（ピクセル単位） |
| `height` | number | No | - | 表示オブジェクトの高さ（ピクセル単位） |
| `scaleX` | number | No | 1 | 基準点から適用されるオブジェクトの水平スケール値 |
| `scaleY` | number | No | 1 | 基準点から適用されるオブジェクトの垂直スケール値 |
| `rotation` | number | No | 0 | DisplayObjectインスタンスの元の位置からの回転角（度単位） |
| `alpha` | number | No | 1 | 不透明度。代入時の範囲は0〜1 |
| `visible` | boolean | No | true | 表示オブジェクトが可視かどうか |
| `blendMode` | IBlendMode | No | "normal" | 使用するブレンドモードを指定するBlendModeクラスの値 |
| `filters` | IFilterArray \| null | No | null | 表示オブジェクトに関連付けられた各フィルターオブジェクトの配列 |
| `cacheAsBitmap` | Matrix \| null | No | null | 子を含めて全体をキャッシュします。設定中はこのSpriteの `filters` の効果が表示されません |
| `matrix` | Matrix | No | - | 表示オブジェクトのMatrixを返します |
| `colorTransform` | ColorTransform | No | - | 表示オブジェクトのColorTransformを返します |
| `concatenatedMatrix` | Matrix | Yes | - | この表示オブジェクトとすべての親オブジェクトの結合されたMatrix |
| `scale9Grid` | Rectangle \| null | No | null | 9分割による拡大・縮小は子のShapeに設定します。Sprite自体には適用されません |
| `loaderInfo` | LoaderInfo \| null | Yes | null | この表示オブジェクトが属するファイルの読み込み情報 |
| `root` | MovieClip \| Sprite \| null | Yes | null | ステージ直下のルート。`stage.addChild()` で直接追加したSpriteでは自分自身 |
| `mouseX` | number | Yes | - | 対象のDisplayObjectの基準点からのx軸の位置（ピクセル） |
| `mouseY` | number | Yes | - | 対象のDisplayObjectの基準点からのy軸の位置（ピクセル） |
| `dropTarget` | Sprite \| null | Yes | null | 現在ドラッグしているSprite自身。終了後はnull |
| `isMask` | boolean | No | false | マスクとしてDisplayObjectにセットされているかを示します |

## メソッド

### Sprite固有のメソッド

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `startDrag(lockCenter: boolean = false, bounds: Rectangle \| null = null)` | void | `lockCenter` がtrueなら、幅と高さの半分だけずらした位置をポインターに合わせます。描画範囲の左上が (0, 0) のとき、中心が合います。`bounds` で基準点の移動範囲を指定できます |
| `stopDrag()` | void | ドラッグを終了します |

### DisplayObjectContainerから継承されるメソッド

`D` はDisplayObjectまたはその派生クラスです。

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `addChild<D>(child: D)` | D | 子を追加し、追加した子を返します |
| `addChildAt<D>(child: D, index: number)` | D | 指定した位置に子を追加し、追加した子を返します |
| `removeChild(child: DisplayObject)` | void | 指定した子を削除します |
| `removeChildAt(index: number)` | void | 指定のインデックス位置から子DisplayObjectを削除します |
| `removeChildren(...indexes: number[])` | void | `removeChildren(0, 2)` のように番号を並べて指定します。引数なしでは削除しません |
| `getChildAt<D>(index: number)` | D \| null | 指定した位置の子を返します。見つからない場合はnull |
| `getChildByName<D>(name: string)` | D \| null | 名前が一致する直下の子を返します。見つからない場合はnull |
| `getChildIndex(child: DisplayObject)` | number | 子のインデックスを返します。子でない場合は-1 |
| `setChildIndex(child: DisplayObject, index: number)` | void | 表示オブジェクトコンテナの既存の子の位置を変更します |
| `contains(child: DisplayObject)` | boolean | 指定したオブジェクトが自分自身または子孫ならtrueを返します |
| `swapChildren(child1: DisplayObject, child2: DisplayObject)` | void | 指定された2つの子オブジェクトのz順序を入れ替えます |
| `swapChildrenAt(index1: number, index2: number)` | void | 指定されたインデックス位置の2つの子オブジェクトのz順序を入れ替えます |

子を削除すると、`enterFrame`、`keydown`、`keyup` の通常のリスナー（`useCapture = false`）は、ほかのオブジェクトや `stage` の登録も含めてPlayer全体で解除されます。

### DisplayObjectから継承されるメソッド

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `getBounds(targetDisplayObject: DisplayObject \| null = null)` | Rectangle | 指定した座標系での外接矩形を返します。省略時はステージ座標を使います |
| `globalToLocal(point: Point)` | Point | pointオブジェクトをステージ（グローバル）座標から表示オブジェクトの（ローカル）座標に変換します |
| `localToGlobal(point: Point)` | Point | pointオブジェクトを表示オブジェクトの（ローカル）座標からステージ（グローバル）座標に変換します |
| `hitTestObject(target: DisplayObject)` | boolean | 2つの表示オブジェクトの外接矩形が交差するかどうかを調べます |
| `hitTestPoint(x: number, y: number, shapeFlag: boolean = false)` | boolean | ステージ座標の点を外接矩形で判定します。trueを指定すると形状で判定します |
| `remove()` | void | 親子関係を解除します |
| `getLocalVariable(key: any)` | any | クラスのローカル変数空間から値を取得 |
| `setLocalVariable(key: any, value: any)` | void | クラスのローカル変数空間へ値を保存 |
| `hasLocalVariable(key: any)` | boolean | クラスのローカル変数空間に値があるかどうかを判断します |
| `deleteLocalVariable(key: any)` | void | クラスのローカル変数空間の値を削除 |
| `getGlobalVariable(key: any)` | any | グローバル変数空間から値を取得 |
| `setGlobalVariable(key: any, value: any)` | void | グローバル変数空間へ値を保存 |
| `hasGlobalVariable(key: any)` | boolean | グローバル変数空間に値があるかどうかを判断します |
| `deleteGlobalVariable(key: any)` | void | グローバル変数空間の値を削除 |
| `clearGlobalVariable()` | void | グローバル変数空間に値を全てクリアします |

## 使用例

### ボタンとして使用

```typescript
const { Sprite, Shape, stage } = next2d.display;
const { PointerEvent } = next2d.events;

const button = new Sprite();

// ボタンモードを有効化
button.buttonMode = true;
button.useHandCursor = true;

// 背景用のShapeを作成
const bg = new Shape();
bg.graphics.beginFill(0x3498db);
bg.graphics.drawRoundRect(0, 0, 120, 40, 8, 8);
bg.graphics.endFill();
button.addChild(bg);

// ポインターを押した瞬間に反応
button.addEventListener(PointerEvent.POINTER_DOWN, () => {
    console.log("ボタンが押されました");
});

stage.addChild(button);
```

### マスクとして使用

マスクの位置は、`mask` を設定した側のローカル座標で指定します。次の例では、コンテナを右に100ピクセル動かすとマスクも一緒に動き、円の中心はステージ座標の (200, 100) になります。

```typescript
const { Sprite, Shape, stage } = next2d.display;

const container = new Sprite();

// コンテンツ用のShape
const content = new Shape();
content.graphics.beginFill(0xFF0000);
content.graphics.drawRect(0, 0, 200, 200);
content.graphics.endFill();
container.addChild(content);

// マスク用のShape
const maskShape = new Shape();
maskShape.graphics.beginFill(0xFFFFFF);
maskShape.graphics.drawCircle(100, 100, 50);
maskShape.graphics.endFill();

// マスクを適用
container.mask = maskShape;

container.x = 100;
stage.addChild(container);
```

### ドラッグ＆ドロップ

```typescript
const { Sprite, Shape, stage } = next2d.display;
const { PointerEvent } = next2d.events;
const { Rectangle } = next2d.geom;

const draggable = new Sprite();

// 背景用のShapeを作成
const bg = new Shape();
bg.graphics.beginFill(0x3498db);
bg.graphics.drawRect(0, 0, 100, 100);
bg.graphics.endFill();
draggable.addChild(bg);

// ドラッグ開始
draggable.addEventListener(PointerEvent.POINTER_DOWN, () => {
    // ドラッグを開始（中心をロック、境界を指定）
    draggable.startDrag(true, new Rectangle(0, 0, 400, 300));
});

// ドラッグ終了
draggable.addEventListener(PointerEvent.POINTER_UP, () => {
    draggable.stopDrag();
});

stage.addChild(draggable);
```

### 子オブジェクトの管理

```typescript
const { Sprite, Shape, stage } = next2d.display;

const container = new Sprite();

// 複数のShapeを子として追加
for (let i = 0; i < 5; i++) {
    const shape = new Shape();
    shape.graphics.beginFill(0xFF0000 + i * 0x003300);
    shape.graphics.drawCircle(0, 0, 20);
    shape.graphics.endFill();
    shape.x = 25 + i * 50;
    shape.y = 25;
    shape.name = "circle" + i;
    container.addChild(shape);
}

// 名前で子オブジェクトを取得
const circle2 = container.getChildByName("circle2");
if (circle2) {
    circle2.alpha = 0.5;
}

// 子の数を取得
console.log(container.numChildren); // 5

stage.addChild(container);
```

## 関連項目

- [DisplayObject](/ja/reference/player/display-object)
- [MovieClip](/ja/reference/player/movie-clip)
- [Shape](/ja/reference/player/shape)
