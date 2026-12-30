# TextField

TextField is a DisplayObject for displaying and editing text. It provides text-related functionality from label display to input forms.

## Inheritance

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

## Properties

### Text Related

| Property | Type | Description |
|-----------|------|------|
| `text` | string | A string that is the current text in the text field |
| `htmlText` | string | Contains the HTML representation of the text field contents |
| `length` | number | The number of characters in a text field (read-only) |
| `maxChars` | number | The maximum number of characters a user can enter (0 for unlimited) |
| `restrict` | string | Indicates the set of characters that a user can enter into the text field |
| `defaultTextFormat` | TextFormat | Specifies the formatting to be applied to the text. Reading this property returns a copy, so assign it back after making changes |
| `stopIndex` | number | Number of characters to display from the start of the text (default: -1, show all characters) |

### Display Related

| Property | Type | Description |
|-----------|------|------|
| `width` | number | Width of the text field in pixels (default: 100) |
| `height` | number | Height of the text field in pixels (default: 100) |
| `textWidth` | number | The width of the text in pixels (read-only) |
| `textHeight` | number | The height of the text in pixels (read-only) |
| `autoSize` | string | Resizes the field to fit its text ("none", "left", "center", "right", default: "none") |
| `autoFontSize` | boolean | When `autoSize` is `"none"`, reduces the font size to fit the text in the field (default: false) |
| `wordWrap` | boolean | A Boolean value that indicates whether the text field has word wrap (default: false) |
| `multiline` | boolean | Indicates whether field is a multiline text field (default: false) |
| `numLines` | number | Number of text lines (read-only) |

Use `TextField.namespace` to identify the class. The instance's `namespace` returns the same value (`"next2d.display.TextField"`). Use `next2d.text.TextField` to create an instance.

### Border and Background Related

| Property | Type | Description |
|-----------|------|------|
| `background` | boolean | Specifies whether the text field has a background fill (default: false) |
| `backgroundColor` | number (also accepts a string when set) | The color of the text field background (default: 0xffffff) |
| `border` | boolean | Specifies whether the text field has a border (default: false) |
| `borderColor` | number (also accepts a string when set) | The color of the text field border (default: 0x000000) |

### Outline Related

| Property | Type | Description |
|-----------|------|------|
| `thickness` | number | Width of the text outline. Set to 0 to disable it (default: 0) |
| `thicknessColor` | number | Color of the text outline in hexadecimal format (default: 0) |

### Input Related

| Property | Type | Description |
|-----------|------|------|
| `type` | string | `"static"` for display only (default) or `"input"` for editable text |
| `focus` | boolean | Whether the text field has focus (default: false) |
| `focusVisible` | boolean | Current visibility of the caret. Toggles every 0.5 seconds while the field has focus (default: false) |
| `focusIndex` | number | Index of the focus position of the text field (default: -1) |
| `selectIndex` | number | Index of the selected position of the text field (default: -1) |
| `compositionStartIndex` | number | Start index of the current IME composition range (default: -1) |
| `compositionEndIndex` | number | End index of the current IME composition range (default: -1) |

### Scroll Related

| Property | Type | Description |
|-----------|------|------|
| `scrollX` | number | Horizontal scroll position, from 0 to `width` (default: 0) |
| `scrollY` | number | Vertical scroll position, from 0 to `height` (default: 0) |
| `scrollEnabled` | boolean | Enables or disables scrolling (default: true) |
| `xScrollShape` | Shape | Shape used to display the horizontal scrollbar (read-only) |
| `yScrollShape` | Shape | Shape used to display the vertical scrollbar (read-only) |

`scrollX` and `scrollY` represent relative positions within the visible area. For example, `height / 2` is the vertical midpoint. You can set these properties when `autoSize` is `"none"` and `scrollEnabled` is `true`. Enable `multiline` or `wordWrap` to scroll vertically.

## Methods

| Method | Return Type | Description |
|---------|--------|------|
| `appendText(newText: string)` | void | Appends the string specified by the newText parameter to the end of the text of the text field |
| `insertText(newText: string)` | void | Inserts text at the caret or replaces the selection. Applies `restrict` and `maxChars` |
| `deleteText()` | void | Deletes the selection or, if there is no selection, the character immediately before the caret |
| `getLineText(lineIndex: number)` | string | Returns the text of the line specified by the lineIndex parameter |
| `replaceText(newText: string, beginIndex: number, endIndex: number)` | void | Replaces the characters from `beginIndex` up to but excluding `endIndex` |
| `selectAll()` | void | Selects all text in the text field |
| `copy()` | void | Copies the selected text |
| `paste()` | void | Reads the clipboard asynchronously and pastes its contents at the caret or over the selection |
| `setFocusIndex(stageX: number, stageY: number, selected?: boolean)` | void | Sets the focus position of the text field |
| `keyDown(event: KeyboardEvent)` | void | Handles a key press using the browser's `KeyboardEvent` |

`insertText()` requires a caret position (`focusIndex` must be set to a value other than `-1`). During IME composition, `insertText()` and `deleteText()` have no effect.

## TextFormat

A class for setting text styles.

All arguments to `new TextFormat(font, size, color, bold, italic, underline, align, leftMargin, rightMargin, leading, letterSpacing)` are optional and default to `null`. By default, a TextField displays left-aligned black text in 12-pixel Times New Roman.

### Properties

| Property | Type | Description |
|-----------|------|------|
| `font` | string \| null | Font name |
| `size` | number \| null | Font size in pixels |
| `color` | number \| null | Text color |
| `bold` | boolean \| null | Bold |
| `italic` | boolean \| null | Italic |
| `underline` | boolean \| null | Underline |
| `align` | string \| null | Alignment ("left", "center", "right") |
| `leftMargin` | number \| null | Left margin in pixels |
| `rightMargin` | number \| null | Right margin in pixels |
| `leading` | number \| null | Line spacing (pixels) |
| `letterSpacing` | number \| null | Letter spacing (pixels) |

`clone()` returns a TextFormat with the same formatting. `toObject()` returns an object with the formatting settings as properties.

## Usage Examples

### Basic Text Display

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

### Applying TextFormat

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.autoSize = "left";
textField.text = "Styled Text";

// Get the current format and modify it
const format = textField.defaultTextFormat;
format.font = "Arial";
format.size = 24;
format.color = 0x3498db;
format.bold = true;

// Assign the modified format back to the field
textField.defaultTextFormat = format;

stage.addChild(textField);
```

### Auto Size

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.autoSize = "left";  // Expand automatically to fit the text
textField.text = "This text will auto-size the field";

stage.addChild(textField);
```

### Multiline Text

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.width = 200;
textField.multiline = true;
textField.wordWrap = true;
textField.text = "This is multiline text. It will wrap automatically.";

stage.addChild(textField);
```

### Input Field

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

// Input restriction (numbers only)
inputField.restrict = "0-9";

// Input event
inputField.addEventListener(Event.CHANGE, () => {
    console.log("Input value:", inputField.text);
});

stage.addChild(inputField);
```

### HTML Text

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.width = 300;
textField.multiline = true;
textField.htmlText = `
<font face="Arial" size="20" color="#3498db">
  <b>Bold Text</b><br/>
  <i>Italic Text</i><br/>
  <font color="#e74c3c">Red Text</font>
</font>
`;

stage.addChild(textField);
```

### Scrollable Text

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.width = 200;
textField.height = 100;
textField.multiline = true;
textField.wordWrap = true;
textField.border = true;
textField.text = "Long text...\n".repeat(20);

stage.addChild(textField);

// Scroll to the vertical midpoint
textField.scrollY = textField.height / 2;
```

### Dynamic Text Update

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

### Text Outline Effect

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

textField.text = "Outlined Text";
textField.thickness = 2;
textField.thicknessColor = 0x000000;

stage.addChild(textField);
```

### Replace Part of Text

```typescript
const { stage } = next2d.display;
const { TextField } = next2d.text;

const textField = new TextField();
textField.autoSize = "left";
textField.text = "Hello World!";

// Replace "World" with "Next2D"
textField.replaceText("Next2D", 6, 11);
// Result: "Hello Next2D!"

stage.addChild(textField);
```

### RPG-Style Dialogue Animation (stopIndex)

Using `stopIndex` lets you implement a typewriter effect that displays text from the beginning in order.
It is suitable for effects such as the dialogue window in an RPG game.
The default value of `stopIndex` is `-1` (display all characters), and setting it to `0` hides the characters.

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
textField.text = "Hero, please defeat the Demon King! The fate of the world rests with you.";
textField.stopIndex = 0; // Keep the text hidden during the delay

stage.addChild(textField);

// Animate stopIndex from 0 → text.length over 5 seconds (with a 0.5 second delay)
const job = Tween.add(
    textField,
    { stopIndex: 0 },
    { stopIndex: textField.text.length },
    0.5,
    5
);

job.addEventListener(JobEvent.COMPLETE, () => {
    console.log("Dialogue display complete");
});

job.start();
```

## Events

| Event | Constant | Description |
|----------|------|------|
| `change` | `Event.CHANGE` | When user input or an assignment to `text` or `htmlText` changes the contents |
| `input` | `Event.INPUT` | When the field receives and processes text input from the browser |
| `focusin` | `FocusEvent.FOCUS_IN` | When the input field gains focus |
| `focusout` | `FocusEvent.FOCUS_OUT` | When the input field loses focus |
| `scroll` | `Event.SCROLL` | When the user scrolls |

`input` fires even if input restrictions prevent characters from being added. Use `change` to detect changes to the value.

While an input field is selected, the player suspends `keydown` and `keyup` events and treats Enter as a line break.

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
    console.log("Input ended", inputField.text);
});

stage.addChild(inputField);
```

## Related

- [DisplayObject](/en/reference/player/display-object)
- [Tween Animation](/en/reference/player/tween)
- [Event System](/en/reference/player/events)
