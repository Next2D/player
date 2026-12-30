# TextField

TextField 是用于显示和编辑文本的 DisplayObject。它提供从标签显示到输入表单的文本相关功能。

## 继承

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

## 属性

### 文本相关

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `text` | string | 文本字段中的当前文本字符串 |
| `htmlText` | string | 以 HTML 表示文本字段内容的字符串 |
| `length` | number | 文本字段中的字符数（只读） |
| `maxChars` | number | 用户可输入的最大字符数（0 表示无限制） |
| `restrict` | string | 指示用户可以输入到文本字段中的字符集 |
| `defaultTextFormat` | TextFormat | 指定应用于文本的格式。读取时获取的是格式的副本，修改后需重新赋值 |
| `stopIndex` | number | 从开头显示的字符数（默认值为 -1，表示显示全部文字） |

### 显示相关

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `width` | number | 文本字段的宽度（像素，默认：100） |
| `height` | number | 文本字段的高度（像素，默认：100） |
| `textWidth` | number | 文本的宽度（像素）（只读） |
| `textHeight` | number | 文本的高度（像素）（只读） |
| `autoSize` | string | 根据文本自动调整字段大小（"none"、"left"、"center"、"right"，默认："none"） |
| `autoFontSize` | boolean | 当 `autoSize` 为 `"none"` 时，缩小字号以使文本适应显示区域（默认：false） |
| `wordWrap` | boolean | 表示文本字段是否自动换行的布尔值（默认：false） |
| `multiline` | boolean | 指示字段是否为多行文本字段（默认：false） |
| `numLines` | number | 文本行数（只读） |

可以使用 `TextField.namespace` 判断类的类型。实例的 `namespace` 也会返回相同的值（`"next2d.display.TextField"`）。创建实例时请使用 `next2d.text.TextField`。

### 边框和背景相关

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `background` | boolean | 指定文本字段是否具有背景填充（默认：false） |
| `backgroundColor` | number（赋值时也可用 string） | 文本字段背景的颜色（默认：0xffffff） |
| `border` | boolean | 指定文本字段是否具有边框（默认：false） |
| `borderColor` | number（赋值时也可用 string） | 文本字段边框的颜色（默认：0x000000） |

### 轮廓相关

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `thickness` | number | 文本轮廓的宽度。设为 0（默认值）时禁用 |
| `thicknessColor` | number | 文本轮廓的颜色（十六进制，默认：0） |

### 输入相关

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `type` | string | 仅用于显示的 `"static"`（默认）或允许输入的 `"input"` |
| `focus` | boolean | 输入字段是否具有焦点（默认：false） |
| `focusVisible` | boolean | 光标当前是否可见。获得焦点后每隔 0.5 秒切换一次（默认：false） |
| `focusIndex` | number | 文本字段焦点位置的索引（默认：-1） |
| `selectIndex` | number | 文本字段选择位置的索引（默认：-1） |
| `compositionStartIndex` | number | 输入法（IME）正在转换的文本范围的起始位置（默认：-1） |
| `compositionEndIndex` | number | 输入法（IME）正在转换的文本范围的结束位置（默认：-1） |

### 滚动相关

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `scrollX` | number | 水平滚动位置，范围为 0 到 `width`（默认：0） |
| `scrollY` | number | 垂直滚动位置，范围为 0 到 `height`（默认：0） |
| `scrollEnabled` | boolean | 控制滚动功能的开/关（默认：true） |
| `xScrollShape` | Shape | 用于 x 滚动条显示的 Shape 对象（只读） |
| `yScrollShape` | Shape | 用于 y 滚动条显示的 Shape 对象（只读） |

`scrollX` 和 `scrollY` 表示显示区域内的相对位置。例如，垂直方向的中点为 `height / 2`。仅当 `autoSize` 为 `"none"` 且 `scrollEnabled` 为 `true` 时才能设置。要启用垂直滚动，请开启 `multiline` 或 `wordWrap`。

## 方法

| 方法 | 返回类型 | 说明 |
|---------|--------|------|
| `appendText(newText: string)` | void | 将 newText 指定的字符串追加到文本末尾 |
| `insertText(newText: string)` | void | 在光标位置插入文本。如有选中的文本，则将其替换。受 `restrict` 和 `maxChars` 限制 |
| `deleteText()` | void | 删除选中的文本。未选中文本时，删除光标前的一个字符 |
| `getLineText(lineIndex: number)` | string | 返回 lineIndex 参数指定的行的文本 |
| `replaceText(newText: string, beginIndex: number, endIndex: number)` | void | 替换从 `beginIndex`（含）到 `endIndex`（不含）的文本 |
| `selectAll()` | void | 选择文本字段中的所有文本 |
| `copy()` | void | 复制文本字段中选中的文本 |
| `paste()` | void | 异步读取剪贴板内容并粘贴到光标位置或替换选中的文本 |
| `setFocusIndex(stageX: number, stageY: number, selected?: boolean)` | void | 设置文本字段的焦点位置 |
| `keyDown(event: KeyboardEvent)` | void | 接收浏览器的 `KeyboardEvent` 并处理按键操作 |

使用 `insertText()` 时必须有光标位置（`focusIndex` 不为 `-1`）。输入法正在转换文本时，`insertText()` 和 `deleteText()` 均无效。

## TextFormat

用于设置文本样式的类。

`new TextFormat(font, size, color, bold, italic, underline, align, leftMargin, rightMargin, leading, letterSpacing)` 的各个参数均可省略，省略的项为 `null`。TextField 的初始格式为 Times New Roman 字体、12 像素、黑色、左对齐。

### 属性

| 属性 | 类型 | 说明 |
|-----------|------|------|
| `font` | string \| null | 字体名称 |
| `size` | number \| null | 字体大小（像素） |
| `color` | number \| null | 文本颜色 |
| `bold` | boolean \| null | 粗体 |
| `italic` | boolean \| null | 斜体 |
| `underline` | boolean \| null | 下划线 |
| `align` | string \| null | 对齐（"left"、"center"、"right"） |
| `leftMargin` | number \| null | 左边距（像素） |
| `rightMargin` | number \| null | 右边距（像素） |
| `leading` | number \| null | 行间距（像素） |
| `letterSpacing` | number \| null | 字符间距（像素） |

`clone()` 返回具有相同格式的 TextFormat。`toObject()` 返回一个以各格式设置为属性的对象。

## 使用示例

### 基本文本显示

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

### 应用 TextFormat

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.autoSize = "left";
textField.text = "带样式的文本";

// 获取并修改当前格式
const format = textField.defaultTextFormat;
format.font = "Arial";
format.size = 24;
format.color = 0x3498db;
format.bold = true;

// 重新赋值以应用修改后的格式
textField.defaultTextFormat = format;

stage.addChild(textField);
```

### 自动大小

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.autoSize = "left";  // 根据文本自动扩展
textField.text = "字段大小会根据这段文本自动调整";

stage.addChild(textField);
```

### 多行文本

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.width = 200;
textField.multiline = true;
textField.wordWrap = true;
textField.text = "这是一段多行文本。超出宽度后会自动换行。";

stage.addChild(textField);
```

### 输入字段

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

// 输入限制（仅限数字）
inputField.restrict = "0-9";

// 输入事件
inputField.addEventListener(Event.CHANGE, () => {
    console.log("输入值：", inputField.text);
});

stage.addChild(inputField);
```

### HTML 文本

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.width = 300;
textField.multiline = true;
textField.htmlText = `
<font face="Arial" size="20" color="#3498db">
  <b>粗体文本</b><br/>
  <i>斜体文本</i><br/>
  <font color="#e74c3c">红色文本</font>
</font>
`;

stage.addChild(textField);
```

### 可滚动文本

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.width = 200;
textField.height = 100;
textField.multiline = true;
textField.wordWrap = true;
textField.border = true;
textField.text = "长文本...\n".repeat(20);

stage.addChild(textField);

// 滚动到垂直方向的中点
textField.scrollY = textField.height / 2;
```

### 动态文本更新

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

### 文本轮廓效果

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

textField.text = "带轮廓的文本";
textField.thickness = 2;
textField.thicknessColor = 0x000000;

stage.addChild(textField);
```

### 替换部分文本

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.autoSize = "left";
textField.text = "Hello World!";

// 将 "World" 替换为 "Next2D"
textField.replaceText("Next2D", 6, 11);
// 结果为 "Hello Next2D!"

stage.addChild(textField);
```

### RPG 游戏风格对话动画（stopIndex）

使用 `stopIndex` 可以实现从开头按顺序显示文本的打字机效果。
适用于 RPG 游戏对话框等场景。
`stopIndex` 的默认值为 `-1`（显示全部文字），设置为 `0` 时文字不可见。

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
textField.text = "勇者啊，请打败魔王吧！世界的命运就掌握在你手中。";
textField.stopIndex = 0; // 延迟期间也隐藏文字

stage.addChild(textField);

// 延迟 0.5 秒后，用 5 秒将 stopIndex 从 0 变为 text.length
const job = Tween.add(
    textField,
    { stopIndex: 0 },
    { stopIndex: textField.text.length },
    0.5,
    5
);

job.addEventListener(JobEvent.COMPLETE, () => {
    console.log("对话显示完毕");
});

job.start();
```

## 事件

| 事件 | 常量 | 说明 |
|----------|------|------|
| `change` | `Event.CHANGE` | 用户输入或设置 `text`、`htmlText` 导致内容变化时 |
| `input` | `Event.INPUT` | 收到并处理浏览器的文本输入时 |
| `focusin` | `FocusEvent.FOCUS_IN` | 输入字段获得焦点时 |
| `focusout` | `FocusEvent.FOCUS_OUT` | 输入字段失去焦点时 |
| `scroll` | `Event.SCROLL` | 滚动时 |

即使输入限制阻止了字符的添加，仍会触发 `input`。要检测值的变化，请使用 `change`。

输入字段处于选中状态时，会暂停派发 `keydown` 和 `keyup`，Enter 键会被当作换行处理。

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
    console.log("输入结束", inputField.text);
});

stage.addChild(inputField);
```

## 相关

- [DisplayObject](/cn/reference/player/display-object)
- [补间动画](/cn/reference/player/tween)
- [事件系统](/cn/reference/player/events)
