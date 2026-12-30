# TextField

TextFieldは、テキストの表示と編集を行うDisplayObjectです。ラベル表示から入力フォームまで、テキスト関連の機能を提供します。

## 継承関係

```mermaid
classDiagram
    DisplayObject <|-- InteractiveObject
    InteractiveObject <|-- TextField

    class TextField {
        +text: String
        +defaultTextFormat: TextFormat
        +type: String
        +appendText(newText)
    }
```

## プロパティ

### テキスト関連

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `text` | string | 現在のテキスト |
| `htmlText` | string | テキストフィールドの内容をHTMLで表した文字列 |
| `length` | number | テキストフィールド内の文字数（読み取り専用） |
| `maxChars` | number | ユーザーが入力できる最大文字数（0で無制限） |
| `restrict` | string | ユーザーがテキストフィールドに入力できる文字のセットを指定 |
| `defaultTextFormat` | TextFormat | テキストに適用する書式。取得した書式は複製なので、変更後に再代入します |
| `stopIndex` | number | 先頭から表示する文字数（デフォルトの -1 で全文表示） |

### 表示関連

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `width` | number | フィールドの幅（ピクセル単位、デフォルト: 100） |
| `height` | number | フィールドの高さ（ピクセル単位、デフォルト: 100） |
| `textWidth` | number | テキストの幅（ピクセル単位、読み取り専用） |
| `textHeight` | number | テキストの高さ（ピクセル単位、読み取り専用） |
| `autoSize` | string | テキストに合わせてフィールドのサイズを調整します（"none", "left", "center", "right"。デフォルトは "none"） |
| `autoFontSize` | boolean | `autoSize` が `"none"` のとき、領域に収まるようにフォントサイズを縮小します（デフォルト: false） |
| `wordWrap` | boolean | テキストフィールドのテキストを折り返すかどうか（デフォルト: false） |
| `multiline` | boolean | 複数行テキストフィールドであるかどうか（デフォルト: false） |
| `numLines` | number | テキストの行数（読み取り専用） |

クラス判定には `TextField.namespace` を使えます。インスタンスの `namespace` も同じ値（`"next2d.display.TextField"`）を返します。生成には `next2d.text.TextField` を使います。

### 境界線・背景関連

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `background` | boolean | テキストフィールドに背景の塗りつぶしがあるかどうか（デフォルト: false） |
| `backgroundColor` | number（設定時は string も可） | テキストフィールドの背景の色（デフォルト: 0xffffff） |
| `border` | boolean | テキストフィールドに境界線があるかどうか（デフォルト: false） |
| `borderColor` | number（設定時は string も可） | テキストフィールドの境界線の色（デフォルト: 0x000000） |

### 輪郭関連

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `thickness` | number | 輪郭のテキスト幅。0（デフォルト値）で無効 |
| `thicknessColor` | number | 輪郭のテキストの色（16進数形式、デフォルト: 0） |

### 入力関連

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `type` | string | 表示専用の `"static"`（デフォルト）または入力可能な `"input"` |
| `focus` | boolean | 入力フィールドがフォーカスを持つかどうか（デフォルト: false） |
| `focusVisible` | boolean | カーソルの現在の表示状態。フォーカス中は0.5秒ごとに切り替わります（デフォルト: false） |
| `focusIndex` | number | テキストフィールドのフォーカス位置のインデックス（デフォルト: -1） |
| `selectIndex` | number | テキストフィールドの選択位置のインデックス（デフォルト: -1） |
| `compositionStartIndex` | number | IME変換中の範囲の開始位置（デフォルト: -1） |
| `compositionEndIndex` | number | IME変換中の範囲の終了位置（デフォルト: -1） |

### スクロール関連

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `scrollX` | number | 横方向のスクロール位置。範囲は0～`width`（デフォルト: 0） |
| `scrollY` | number | 縦方向のスクロール位置。範囲は0～`height`（デフォルト: 0） |
| `scrollEnabled` | boolean | スクロール機能のON/OFFの制御（デフォルト: true） |
| `xScrollShape` | Shape | xスクロールバーの表示用のShapeオブジェクト（読み取り専用） |
| `yScrollShape` | Shape | yスクロールバーの表示用のShapeオブジェクト（読み取り専用） |

`scrollX` と `scrollY` は表示範囲内の相対位置を表します。例えば、縦方向の中央は `height / 2` です。`autoSize` が `"none"` で `scrollEnabled` が `true` のときに設定できます。縦方向にスクロールするには `multiline` または `wordWrap` を有効にします。

## メソッド

| メソッド | 戻り値 | 説明 |
|---------|--------|------|
| `appendText(newText: string)` | void | テキストの末尾に文字列を追加します |
| `insertText(newText: string)` | void | カーソル位置に挿入し、選択範囲があれば置き換えます。`restrict` と `maxChars` が適用されます |
| `deleteText()` | void | 選択範囲を削除します。選択範囲がない場合はカーソル直前の1文字を削除します |
| `getLineText(lineIndex: number)` | string | 指定された行のテキストを返します |
| `replaceText(newText: string, beginIndex: number, endIndex: number)` | void | `beginIndex` から `endIndex` の直前までを置き換えます |
| `selectAll()` | void | テキストフィールドのすべてのテキストを選択します |
| `copy()` | void | テキストフィールドの選択範囲をコピーします |
| `paste()` | void | クリップボードを非同期で読み取り、カーソル位置または選択範囲に貼り付けます |
| `setFocusIndex(stageX: number, stageY: number, selected?: boolean)` | void | テキストフィールドのフォーカス位置を設定します |
| `keyDown(event: KeyboardEvent)` | void | ブラウザの `KeyboardEvent` を受け取り、キー操作を処理します |

`insertText()` にはカーソル位置（`focusIndex` が `-1` 以外）が必要です。IME変換中は `insertText()` と `deleteText()` は動作しません。

## TextFormat

テキストのスタイルを設定するクラスです。

`new TextFormat(font, size, color, bold, italic, underline, align, leftMargin, rightMargin, leading, letterSpacing)` の各引数は省略でき、省略した項目は `null` になります。TextFieldの初期書式は Times New Roman、12ピクセル、黒、左揃えです。

### プロパティ

| プロパティ | 型 | 説明 |
|-----------|------|------|
| `font` | string \| null | フォント名 |
| `size` | number \| null | フォントサイズ（ピクセル） |
| `color` | number \| null | テキストの色 |
| `bold` | boolean \| null | 太字 |
| `italic` | boolean \| null | 斜体 |
| `underline` | boolean \| null | 下線 |
| `align` | string \| null | 配置（"left", "center", "right"） |
| `leftMargin` | number \| null | 左の余白（ピクセル） |
| `rightMargin` | number \| null | 右の余白（ピクセル） |
| `leading` | number \| null | 行間（ピクセル） |
| `letterSpacing` | number \| null | 文字間隔（ピクセル） |

`clone()` は同じ書式のTextFormatを返します。`toObject()` は書式をプロパティに持つオブジェクトを返します。

## 使用例

### 基本的なテキスト表示

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.autoSize = "left";
textField.text = "Hello, Next2D!";
textField.x = 100;
textField.y = 100;

stage.addChild(textField);
```

### TextFormatの適用

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.autoSize = "left";
textField.text = "スタイル付きテキスト";

// 現在の書式を取得して変更
const format = textField.defaultTextFormat;
format.font = "Arial";
format.size = 24;
format.color = 0x3498db;
format.bold = true;

// 変更した書式を再代入
textField.defaultTextFormat = format;

stage.addChild(textField);
```

### 自動サイズ調整

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.autoSize = "left";  // テキストに合わせて自動拡張
textField.text = "このテキストに合わせてサイズが調整されます";

stage.addChild(textField);
```

### 複数行テキスト

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.width = 200;
textField.multiline = true;
textField.wordWrap = true;
textField.text = "これは複数行のテキストです。自動的に折り返されます。";

stage.addChild(textField);
```

### 入力フィールド

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;
const { Event } = next2d.events;

const inputField = new TextField();
inputField.type = "input";
inputField.width = 200;
inputField.height = 30;
inputField.border = true;
inputField.borderColor = 0xcccccc;
inputField.background = true;
inputField.backgroundColor = 0xffffff;

// 入力制限（数字のみ）
inputField.restrict = "0-9";

// 入力イベント
inputField.addEventListener(Event.CHANGE, () => {
    console.log("入力値:", inputField.text);
});

stage.addChild(inputField);
```

### HTMLテキスト

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.width = 300;
textField.multiline = true;
textField.htmlText = `
<font face="Arial" size="20" color="#3498db">
  <b>太字テキスト</b><br/>
  <i>斜体テキスト</i><br/>
  <font color="#e74c3c">赤いテキスト</font>
</font>
`;

stage.addChild(textField);
```

### スクロール可能なテキスト

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.width = 200;
textField.height = 100;
textField.multiline = true;
textField.wordWrap = true;
textField.border = true;
textField.text = "長いテキスト...\n".repeat(20);

stage.addChild(textField);

// 縦方向の中央までスクロール
textField.scrollY = textField.height / 2;
```

### 動的なテキスト更新

```typescript
const { stage } = next2d.display;
const { TextField, TextFormat } = next2d.text;

const scoreField = new TextField();
scoreField.autoSize = "left";

const format = new TextFormat();
format.font = "Arial";
format.size = 32;
format.color = 0x2255aa;
scoreField.defaultTextFormat = format;

let score = 0;

function updateScore(points: number) {
    score += points;
    scoreField.text = `Score: ${score}`;
}

updateScore(0);
stage.addChild(scoreField);
```

### テキストの輪郭効果

```typescript
const { stage } = next2d.display;
const { TextField, TextFormat } = next2d.text;

const textField = new TextField();
textField.autoSize = "left";

const format = new TextFormat();
format.font = "Arial";
format.size = 48;
format.color = 0xffffff;
textField.defaultTextFormat = format;

textField.text = "輪郭付きテキスト";
textField.thickness = 2;
textField.thicknessColor = 0x000000;

stage.addChild(textField);
```

### テキストの一部置換

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.autoSize = "left";
textField.text = "Hello World!";

// "World"を"Next2D"に置き換え
textField.replaceText("Next2D", 6, 11);
// 結果: "Hello Next2D!"

stage.addChild(textField);
```

### RPGゲーム風台詞アニメーション（stopIndex）

`stopIndex` を使うと、テキストを先頭から順番に表示するタイプライター効果を実現できます。
RPGゲームの台詞ウィンドウのような演出に適しています。
`stopIndex` のデフォルト値は `-1`（全文字を表示）で、`0` にすると文字が非表示になります。

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;
const { Tween } = next2d.ui;
const { JobEvent } = next2d.events;

const textField = new TextField();
textField.width = 300;
textField.height = 80;
textField.multiline = true;
textField.wordWrap = true;
textField.text = "勇者よ、魔王を倒してくれ！世界の命運はそなたにかかっている。";
textField.stopIndex = 0; // 遅延中も文字を隠す

stage.addChild(textField);

// stopIndex を 0 → text.length まで 5秒かけてアニメーション（0.5秒の遅延あり）
const job = Tween.add(
    textField,
    { stopIndex: 0 },
    { stopIndex: textField.text.length },
    0.5,
    5
);

job.addEventListener(JobEvent.COMPLETE, () => {
    console.log("台詞表示完了");
});

job.start();
```

## イベント

| イベント | 定数 | 説明 |
|----------|------|------|
| `change` | `Event.CHANGE` | 入力や `text`、`htmlText` の設定で内容が変わったとき |
| `input` | `Event.INPUT` | ブラウザから文字入力を受け取って処理したとき |
| `focusin` | `FocusEvent.FOCUS_IN` | 入力フィールドがフォーカスを得たとき |
| `focusout` | `FocusEvent.FOCUS_OUT` | 入力フィールドがフォーカスを失ったとき |
| `scroll` | `Event.SCROLL` | スクロール操作時 |

入力制限で文字が追加されなくても `input` は発生します。値の変更を検知するには `change` を使います。

入力フィールドの選択中は `keydown` と `keyup` の配信が止まり、Enterキーは改行として処理されます。

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;
const { FocusEvent } = next2d.events;

const inputField = new TextField();
inputField.type = "input";
inputField.width = 200;
inputField.height = 30;
inputField.border = true;

inputField.addEventListener(FocusEvent.FOCUS_OUT, () => {
    console.log("入力終了", inputField.text);
});

stage.addChild(inputField);
```

## 関連項目

- [DisplayObject](/ja/reference/player/display-object)
- [Tweenアニメーション](/ja/reference/player/tween)
- [イベントシステム](/ja/reference/player/events)
