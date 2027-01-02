import type { IRGBA } from "./interface/IRGBA";
import type { IElementPosition } from "./interface/IElementPosition";
import type { TextField } from "./TextField";

/**
 * @description 選択中のテキストフィールド
 *              Selected text field
 *
 * @type {TextField | null}
 * @private
 */
let $selectedTextField: TextField | null = null;

/**
 * @description 選択したテキストフィールドをセット
 *              Set the selected text field
 *
 * @param {TextField | null} text_field
 * @method
 * @public
 */
export const $setSelectedTextField = (text_field: TextField | null): void =>
{
    $selectedTextField = text_field;
};

/**
 * @description 選択中のテキストフィールドを返却
 *              Returns the selected text field
 *
 * @return {TextField | null}
 * @method
 * @public
 */
export const $getSelectedTextField = (): TextField | null =>
{
    return $selectedTextField;
};

/**
 * @description フォーカスを切り替えている間の、相手のテキストフィールド
 *              The other text field while focus is moving between text fields
 *
 * @type {TextField | null}
 * @default null
 * @private
 */
let $relatedTextField: TextField | null = null;

/**
 * @description フォーカスの切り替えの相手をセット
 *              Set the other side of the focus change
 *
 * @param {TextField | null} text_field
 * @method
 * @protected
 */
export const $setRelatedTextField = (text_field: TextField | null): void =>
{
    $relatedTextField = text_field;
};

/**
 * @description フォーカスの切り替えの相手を返却
 *              Returns the other side of the focus change
 *
 * @return {TextField | null}
 * @method
 * @protected
 */
export const $getRelatedTextField = (): TextField | null =>
{
    return $relatedTextField;
};

/**
 * @description テキスト変更用の TextArea Element(hidden)
 *              TextArea Element(hidden) for changing text
 *
 * @type {HTMLTextAreaElement}
 * @protected
 */
export const $textArea: HTMLTextAreaElement = document.createElement("textarea") as HTMLTextAreaElement;

$textArea.tabIndex = -1;

let style = "";
style += "position: fixed;";
style += "top: 0;";
style += "left: 0;";
style += "font-size: 16px;";
style += "border: 0;";
style += "resize: none;";
style += "opacity: 0;";
style += "z-index: -1;";
style += "pointer-events: none;";
$textArea.setAttribute("style", style);

/**
 * @type {HTMLCanvasElement}
 * @private
*/
const canvas: HTMLCanvasElement = document.createElement("canvas");
canvas.width = canvas.height = 1;
export const $context = canvas.getContext("2d") as CanvasRenderingContext2D;

/**
 * @type {number}
 * @private
 */
let $currentWidth: number = 0;

/**
 * @description 分解中のテキストの現在の幅を取得
 *              Get the current width of the text being decomposed
 *
 * @return {number}
 * @method
 * @protected
 */
export const $getCurrentWidth = (): number =>
{
    return $currentWidth;
};

/**
 * @description 分解中のテキストの現在の幅をセット
 *              Set the current width of the text being decomposed
 *
 * @return {void}
 * @method
 * @protected
 */
export const $setCurrentWidth = (width: number): void =>
{
    $currentWidth = width;
};

/**
 * @description 最後に$contextへ設定したフォントスタイル文字列
 *              The font style string last assigned to $context
 *
 * @type {string}
 * @private
 */
let $currentFontStyle: string = "";

/**
 * @description $context.fontの設定をラップし、同一スタイルの再代入をスキップする。
 *              font代入はブラウザ内部でフォント文字列のパースを伴う重い操作のため、
 *              1文字ごとのレイアウト処理で同一フォーマットが続く場合の負荷を除去する。
 *              Wraps assignment to $context.font and skips redundant assignment
 *              of the same style. Assigning font triggers font-string parsing
 *              inside the browser, so this removes the cost for consecutive
 *              characters that share the same format.
 *
 * @param  {string} font_style
 * @return {void}
 * @method
 * @protected
 */
export const $setContextFont = (font_style: string): void =>
{
    if ($currentFontStyle !== font_style) {
        $currentFontStyle = font_style;
        $context.font = font_style;
    }
};

/**
 * @description カラー文字列→数値変換のキャッシュ。
 *              canvasのfillStyle往復はコストが高いため、一意なカラー文字列ごとに1度だけ変換する。
 *              Cache for color-string-to-number conversion. The canvas fillStyle
 *              round trip is expensive, so convert each unique color string once.
 *
 * @type {Map<string, number>}
 * @private
 */
const $colorStringCache: Map<string, number> = new Map();

/**
 * @description カラー文字列を数値に変換
 *              Convert color string to number
 *
 * @param  {string} value
 * @return {number}
 * @method
 * @protected
 */
export const $convertColorStringToNumber = (value: string): number =>
{
    if (!$context) {
        return 0;
    }

    const cachedColor = $colorStringCache.get(value);
    if (cachedColor !== undefined) {
        return cachedColor;
    }

    $context.fillStyle = value;
    const color = +`0x${$context.fillStyle.slice(1)}`;

    if (256 > $colorStringCache.size) {
        $colorStringCache.set(value, color);
    }

    return color;
};

/**
 * @description カラー文字列を数値に変換
 *              Convert color string to number
 *
 * @param  {*} value
 * @return {number}
 * @method
 * @static
 */
export const $toColorInt = (value: any): number =>
{
    return isNaN(+value)
        ? $convertColorStringToNumber(`${value}`)
        : +value;
};

/**
 * @param   {number} color
 * @param   {number} [alpha=1]
 * @returns {IRGBA}
 * @method
 * @static
 */
export const $intToRGBA = (color: number, alpha: number = 1): IRGBA =>
{
    return {
        "R": (color & 0xff0000) >> 16,
        "G": (color & 0x00ff00) >> 8,
        "B": color & 0x0000ff,
        "A": alpha * 255
    };
};

/**
 * @description 値が最小値と最大値の間に収まるように調整します。
 *              Adjust the value so that it falls between the minimum and maximum values.
 *
 * @param  {number} value
 * @param  {number} min
 * @param  {number} max
 * @param  {number} [default_value=null]
 * @return {number}
 * @method
 * @protected
 */
export const $clamp = (
    value: number,
    min: number,
    max: number,
    default_value: number | null = null
): number => {

    const number: number = +value;

    return isNaN(number) && default_value !== null
        ? default_value
        : Math.min(Math.max(min, isNaN(number) ? 0 : number), max);
};

/**
 * @type {number}
 * @private
 */
let $timerId: number | void;

/**
 * @description テキスト点滅のタイマーIDを返却
 *              Returns the timer ID for text blinking
 *
 * @return {number}
 * @protected
 */
export const $getBlinkingTimerId = (): number | void =>
{
    return $timerId;
};

/**
 * @description テキスト点滅のタイマーIDをセット
 *              Set the timer ID for text blinking
 *
 * @param  {number} timer_id
 * @return {void}
 * @protected
 */
export const $setBlinkingTimerId = (timer_id: number | void): void =>
{
    $timerId = timer_id;
};

/**
 * @description canvasの位置をセット
 *              Set the position of the canvas
 *
 * @type {IElementPosition}
 * @public
 */
export const $mainCanvasPosition: IElementPosition = {
    "x": 0,
    "y": 0
};

/**
 * @description 文字ラスタの更新番号。Main側のキャッシュ照合にのみ使用する。
 *              Unique raster revision, used only by the main-thread cache.
 */
let $textRasterRevision: number = 0;

export const $getNextTextRasterRevision = (): number => ++$textRasterRevision;
