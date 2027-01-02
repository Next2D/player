import type { ICapsStyle } from "./interface/ICapsStyle";
import type { IJointStyle } from "./interface/IJointStyle";
import type { IGradientType } from "./interface/IGradientType";
import type { ISpreadMethod } from "./interface/ISpreadMethod";
import type { IInterpolationMethod } from "./interface/IInterpolationMethod";
import type { BitmapData } from "./BitmapData";
import type { Matrix } from "@next2d/geom";
import { GraphicsBitmapFill } from "./GraphicsBitmapFill";
import { GraphicsGradientFill } from "./GraphicsGradientFill";
import { execute as graphicsCalcStrokeBoundsUseCase } from "./Graphics/usecase/GraphicsCalcStrokeBoundsUseCase";
import { execute as graphicsCalcFillBoundsService } from "./Graphics/service/GraphicsCalcFillBoundsService";
import { execute as graphicsCalcBoundsUseCase } from "./Graphics/usecase/GraphicsCalcBoundsUseCase";
import {
    $MOVE_TO,
    $CURVE_TO,
    $LINE_TO,
    $CUBIC,
    $ARC,
    $FILL_STYLE,
    $STROKE_STYLE,
    $END_FILL,
    $END_STROKE,
    $BEGIN_PATH,
    $GRADIENT_FILL,
    $GRADIENT_STROKE,
    $CLOSE_PATH,
    $BITMAP_FILL,
    $BITMAP_STROKE
} from "./Graphics/GraphicsCommand";
import { execute as graphicsMargePathService } from "./Graphics/service/GraphicsMargePathService";
import { execute as graphicsDrawEllipseService } from "./Graphics/service/GraphicsDrawEllipseService";
import { execute as graphicsDrawRectService } from "./Graphics/service/GraphicsDrawRectService";
import { execute as graphicsDrawRoundRectService } from "./Graphics/service/GraphicsDrawRoundRectService";
import { execute as graphicsToBufferService } from "./Graphics/service/GraphicsToBufferService";
import { execute as graphicsInvalidateOwnerCacheUseCase } from "./Graphics/usecase/GraphicsInvalidateOwnerCacheUseCase";
import { execute as graphicsMarkChangedUseCase } from "./Graphics/usecase/GraphicsMarkChangedUseCase";
import {
    $getArray,
    $poolArray,
    $clamp,
    $convertColorStringToNumber
} from "./DisplayObjectUtil";

/**
 * @description Graphics クラスには、ベクターシェイプの作成に使用できる一連のメソッドがあります。
 *              描画をサポートする表示オブジェクトには、Sprite および Shape オブジェクトがあります。
 *              これらの各クラスには、Graphics オブジェクトである graphics プロパティがあります。
 *              以下は、簡単に使用できるように用意されているヘルパー関数の一例です。
 *              drawRect()、drawRoundRect()、drawCircle()、および drawEllipse()。
 *
 *              The Graphics class contains a set of methods that you can use to create a vector shape.
 *              Display objects that support drawing include Sprite and Shape objects.
 *              Each of these classes includes a graphics property that is a Graphics object.
 *              The following are among those helper functions provided for ease of use:
 *              drawRect(), drawRoundRect(), drawCircle(), and drawEllipse().
 *
 * @class
 * @memberOf next2d.display
 */
export class Graphics
{
    /**
     * @description グラフィックの確認フラグ
     *              Graphic confirmation flag
     *
     * @type {boolean}
     * @default false
     * @public
     */
    public isConfirmed: boolean;

    /**
     * @description グラフィックの最小x座標
     *              Minimum x coordinate of graphic
     *
     * @type {number}
     * @default Number.MAX_VALUE
     * @public
     */
    public xMin: number;

    /**
     * @description グラフィックの最小y座標
     *              Minimum y coordinate of graphic
     *
     * @type {number}
     * @default Number.MAX_VALUE
     * @public
     */
    public yMin: number;

    /**
     * @description グラフィックの最大x座標
     *              Maximum x coordinate of graphic
     *
     * @type {number}
     * @default -Number.MAX_VALUE
     * @public
     */
    public xMax: number;

    /**
     * @description グラフィックの最大y座標
     *              Maximum y coordinate of graphic
     *
     * @type {number}
     * @default -Number.MAX_VALUE
     * @public
     */
    public yMax: number;

    /**
     * @description グラフィックのコマンド配列
     *              Graphic command array
     *
     * @type {array}
     * @default null
     * @public
     */
    public $recodes: any[] | null;

    /**
     * @type {Float32Array}
     * @default null
     * @private
     */
    private _$buffer: Float32Array | null;

    /**
     * @type {number}
     * @default 0
     * @private
     */
    private _$maxAlpha: number;

    /**
     * @type {boolean}
     * @default false
     * @private
     */
    private _$isBeginning: boolean;

    /**
     * @type {number}
     * @default 0
     * @private
     */
    private _$positionX: number;

    /**
     * @type {number}
     * @default 0
     * @private
     */
    private _$positionY: number;

    /**
     * @type {boolean}
     * @default false
     * @private
     */
    private _$hasFillEnabled: boolean;

    /**
     * @type {number}
     * @default 0
     * @private
     */
    private _$fillType: number;

    /**
     * @type {number}
     * @default 0
     * @private
     */
    private _$fillColor: number;

    /**
     * @type {GraphicsGradientFill}
     * @default null
     * @private
     */
    private _$fillGradient: GraphicsGradientFill | null;

    /**
     * @type {GraphicsBitmapFill}
     * @default null
     * @private
     */
    private _$fillBitmap: GraphicsBitmapFill | null;

    /**
     * @type {array}
     * @default null
     * @private
     */
    private _$fills: any[] | null;

    /**
     * @type {boolean}
     * @default false
     * @private
     */
    private _$hasLineEnabled: boolean;

    /**
     * @type {number}
     * @default 0
     * @private
     */
    private _$lineType: number;

    /**
     * @type {number}
     * @default 0
     * @private
     */
    private _$lineColor: number;

    /**
     * @type {GraphicsGradientFill}
     * @default null
     * @private
     */
    private _$lineGradient: GraphicsGradientFill | null;

    /**
     * @type {GraphicsBitmapFill}
     * @default null
     * @private
     */
    private _$lineBitmap: GraphicsBitmapFill | null;

    /**
     * @type {string}
     * @default "round"
     * @private
     */
    private _$joints: IJointStyle;

    /**
     * @type {number}
     * @default 0
     * @private
     */
    private _$miterLimit: number;

    /**
     * @type {string}
     * @default "none"
     * @private
     */
    private _$caps: ICapsStyle;

    /**
     * @type {number}
     * @default 1
     * @private
     */
    private _$lineWidth: number;

    /**
     * @type {array}
     * @default null
     * @private
     */
    private _$lines: any[] | null;

    /**
     * @description 塗りのパスに最後に積んだ MOVE_TO の位置。無ければ -1
     *              Index of the last MOVE_TO pushed to the fill path, or -1
     *
     * @type {number}
     * @default -1
     * @private
     */
    private _$fillMoveIndex: number;

    /**
     * @description 線のパスに最後に積んだ MOVE_TO の位置。無ければ -1
     *              Index of the last MOVE_TO pushed to the line path, or -1
     *
     * @type {number}
     * @default -1
     * @private
     */
    private _$lineMoveIndex: number;

    /**
     * @description 最初の描画の途中で、持ち主に変更を最後に伝えた回
     *              The pass in which the owner was last told of a change while not confirmed yet
     *
     * @type {number}
     * @default -1
     * @protected
     */
    public $notifiedFrame: number;

    /**
     * @description 線を 1 度でも設定したか。線の無い図形で、描画範囲の計算を省くために使う
     *              Whether a line style was ever set; shapes without lines skip the render bounds
     *
     * @type {boolean}
     * @default false
     * @protected
     */
    public $hasStroke: boolean;

    /**
     * @description 描画命令が変わり、描画範囲を計算し直す必要があるか
     *              Whether the drawing commands changed since the render bounds were calculated
     *
     * @type {boolean}
     * @default true
     * @protected
     */
    public $strokeChanged: boolean;

    /**
     * @type {Float64Array}
     * @default null
     * @private
     */
    private _$renderBounds: Float64Array | null;

    /**
     * @type {boolean}
     * @default false
     * @private
     */
    private _$isExpanded: boolean;

    /**
     * @constructor
     * @public
     */
    constructor ()
    {
        this.isConfirmed = false;
        this.xMin        = Number.MAX_VALUE;
        this.yMin        = Number.MAX_VALUE;
        this.xMax        = -Number.MAX_VALUE;
        this.yMax        = -Number.MAX_VALUE;

        // private
        this.$recodes     = null;
        this._$buffer      = null;
        this._$positionX   = 0;
        this._$positionY   = 0;
        this._$maxAlpha    = 0;
        this._$isBeginning = false;
        this.$notifiedFrame = -1;
        this.$hasStroke     = false;
        this.$strokeChanged = true;
        this._$renderBounds = null;
        this._$isExpanded   = false;

        // fill
        this._$fills          = null;
        this._$fillMoveIndex  = -1;
        this._$hasFillEnabled = false;
        this._$fillType       = 0;
        this._$fillGradient   = null;
        this._$fillBitmap     = null;
        this._$fillColor      = 0;

        // stroke
        this._$caps           = "none";
        this._$lineWidth      = 1;
        this._$lines          = null;
        this._$lineMoveIndex  = -1;
        this._$hasLineEnabled = false;
        this._$lineType       = 0;
        this._$lineGradient   = null;
        this._$lineBitmap     = null;
        this._$joints         = "round";
        this._$miterLimit     = 0;
        this._$lineColor      = 0;
    }

    /**
     * @description 描画コマンド、MoveToの識別番号
     *              Drawing command, MoveTo identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get MOVE_TO (): number
    {
        return $MOVE_TO;
    }

    /**
     * @description 描画コマンド、2次ベジェ曲線の識別番号
     *              Drawing command, 2nd Bezier curve identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get CURVE_TO (): number
    {
        return $CURVE_TO;
    }

    /**
     * @description 描画コマンド、直線の識別番号
     *              Drawing command, straight line identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get LINE_TO (): number
    {
        return $LINE_TO;
    }

    /**
     * @description 描画コマンド、3次ベジェ曲線の識別番号
     *              Drawing command, 3rd Bezier curve identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get CUBIC (): number
    {
        return $CUBIC;
    }

    /**
     * @description 描画コマンド、円弧の識別番号
     *              Drawing command, arc identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get ARC (): number
    {
        return $ARC;
    }

    /**
     * @description 描画コマンド、塗りの識別番号
     *              Drawing command, fill identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get FILL_STYLE (): number
    {
        return $FILL_STYLE;
    }

    /**
     * @description 描画コマンド、線の識別番号
     *              Drawing command, line identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get STROKE_STYLE (): number
    {
        return $STROKE_STYLE;
    }

    /**
     * @description 描画コマンド、塗りの終了の識別番号
     *              Drawing command, fill end identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get END_FILL (): number
    {
        return $END_FILL;
    }

    /**
     * @description 描画コマンド、線の終了の識別番号
     *              Drawing command, line end identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get END_STROKE (): number
    {
        return $END_STROKE;
    }

    /**
     * @description 描画コマンド、描画開始の識別番号
     *              Drawing command, drawing start identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get BEGIN_PATH (): number
    {
        return $BEGIN_PATH;
    }

    /**
     * @description 描画コマンド、塗りのグラデーション開始の識別番号
     *              Drawing command, gradient fill start identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get GRADIENT_FILL (): number
    {
        return $GRADIENT_FILL;
    }

    /**
     * @description 描画コマンド、線のグラデーション開始の識別番号
     *              Drawing command, gradient line start identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get GRADIENT_STROKE (): number
    {
        return $GRADIENT_STROKE;
    }

    /**
     * @description 描画コマンド、描画結合の識別番号
     *              Drawing command, drawing join identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get CLOSE_PATH (): number
    {
        return $CLOSE_PATH;
    }

    /**
     * @description 描画コマンド、Bitmapの塗りの識別番号
     *              Drawing command, Bitmap fill identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get BITMAP_FILL (): number
    {
        return $BITMAP_FILL;
    }

    /**
     * @description 描画コマンド、Bitmapの線の識別番号
     *              Drawing command, Bitmap line identification number
     *
     * @return {number}
     * @const
     * @static
     */
    static get BITMAP_STROKE (): number
    {
        return $BITMAP_STROKE;
    }

    /**
     * @description 線のはみ出しを含む、描画に使う範囲 (xMin, yMin, xMax, yMax) を返します。
     *              図形の範囲で足りていれば null を返します。描画命令が変わったときだけ計算します。
     *              Returns the bounds used for rendering, including what strokes add outside the shape's
     *              own bounds, or null when those are enough. Calculated only when the commands changed.
     *
     * @type {Float64Array | null}
     * @readonly
     * @protected
     */
    get $renderBounds (): Float64Array | null
    {
        if (this.$strokeChanged) {
            this.$strokeChanged = false;

            const bounds = graphicsCalcStrokeBoundsUseCase(
                this.$recodes, this._$hasLineEnabled ? this._$lines : null,
                this._$lineWidth, this._$caps, this._$joints, this._$miterLimit,
                this._$renderBounds || (this._$renderBounds = new Float64Array(4))
            );

            // 計算の丸めだけの差で、描画先が 1 ピクセル大きくならないようにする
            const margin = 0.0001;
            const expandXMin = bounds[0] < this.xMin - margin;
            const expandYMin = bounds[1] < this.yMin - margin;
            const expandXMax = bounds[2] > this.xMax + margin;
            const expandYMax = bounds[3] > this.yMax + margin;
            if (!expandXMin) { bounds[0] = this.xMin }
            if (!expandYMin) { bounds[1] = this.yMin }
            if (!expandXMax) { bounds[2] = this.xMax }
            if (!expandYMax) { bounds[3] = this.yMax }
            this._$isExpanded = expandXMin || expandYMin || expandXMax || expandYMax;
        }

        return this._$isExpanded ? this._$renderBounds : null;
    }

    /**
     * @description 描画コマンドが実行可能かを返却
     *              Returns whether the drawing command can be executed
     *
     * @type {boolean}
     * @readonly
     * @public
     */
    get isDrawable (): boolean
    {
        if (!this._$isBeginning || !this._$maxAlpha) {
            return false;
        }

        const width  = Math.abs(this.xMax - this.xMin);
        const height = Math.abs(this.yMax - this.yMin);
        return width > 0 && height > 0;
    }

    /**
     * @description 描画領域をビットマップイメージで塗りつぶします。
     *              Fills a drawing area with a bitmap image.
     *
     * @param  {BitmapData} bitmap_data
     * @param  {Matrix}     [matrix=null]
     * @param  {boolean}    [repeat=true]
     * @param  {boolean}    [smooth=false]
     * @return {Graphics}
     * @method
     * @public
     */
    beginBitmapFill (
        bitmap_data: BitmapData,
        matrix: Matrix | null = null,
        repeat: boolean = true,
        smooth: boolean = false
    ): Graphics {

        // end fill
        if (this._$hasFillEnabled) {
            this.endFill();
        }

        // 塗りより前に描いた線は、塗りより先に描く
        this._$flushLine();

        // start
        this._$maxAlpha       = 1;
        this._$hasFillEnabled = true;
        this._$isBeginning    = true;

        // beginPath
        this._$beginFillPath();

        this._$fillType   = Graphics.BITMAP_FILL;
        this._$fillBitmap = new GraphicsBitmapFill(
            bitmap_data, matrix, repeat, smooth
        );

        return this;
    }

    /**
     * @description 描画のときに他の Graphics メソッド（lineTo() や drawCircle() など）
     *              に対する今後の呼び出しに使用する単純な一色塗りを指定します。
     *              Specifies a simple one-color fill that subsequent calls
     *              to other Graphics methods (such as lineTo() or drawCircle()) use when drawing.
     *
     * @param  {string|number} [color=0]
     * @param  {number} [alpha=1.0]
     * @return {Graphics}
     * @method
     * @public
     */
    beginFill (
        color: string | number = 0,
        alpha: number = 1
    ): Graphics {

        // end fill
        if (this._$hasFillEnabled) {
            this.endFill();
        }

        // 塗りより前に描いた線は、塗りより先に描く
        this._$flushLine();

        // valid
        if (typeof color === "string") {
            color = $convertColorStringToNumber(color);
        }

        color = $clamp(color, 0, 0xffffff, 0);
        alpha = $clamp(alpha, 0, 1, 1);

        // setup
        this._$maxAlpha       = Math.max(this._$maxAlpha, alpha);
        this._$hasFillEnabled = true;
        this._$isBeginning    = true;

        // beginPath
        this._$beginFillPath();

        this._$fillType = Graphics.FILL_STYLE;

        // Color Int 32bit(RGBA)
        const red   = color >>> 16 & 0xff;
        const green = color >>> 8 & 0xff;
        const blue  = color & 0xff;
        this._$fillColor = red << 24 | green << 16 | blue << 8 | alpha * 255;

        return this;
    }

    /**
     * @description Graphics の他のメソッド（lineTo()、drawCircle() など）に対する、
     *              オブジェクトの後続の呼び出しに使用するグラデーション塗りを指定します。
     *              Specifies a gradient fill used by subsequent calls
     *              to other Graphics methods (such as lineTo() or drawCircle()) for the object.
     *
     * @param  {string} type
     * @param  {array}  colors
     * @param  {array}  alphas
     * @param  {array}  ratios
     * @param  {Matrix} [matrix=null]
     * @param  {string} [spread_method=SpreadMethod.PAD]
     * @param  {string} [interpolation_method=InterpolationMethod.RGB]
     * @param  {number} [focal_point_ratio=0]
     * @return {Graphics}
     * @method
     * @public
     */
    beginGradientFill (
        type: IGradientType,
        colors: number[] | string[],
        alphas: number[],
        ratios: number[],
        matrix: Matrix | null = null,
        spread_method: ISpreadMethod = "pad",
        interpolation_method: IInterpolationMethod = "rgb",
        focal_point_ratio: number = 0
    ): Graphics {

        if (this._$hasFillEnabled) {
            this.endFill();
        }

        // 塗りより前に描いた線は、塗りより先に描く
        this._$flushLine();

        // setup
        for (let idx: number = 0; idx < alphas.length; ++idx) {
            this._$maxAlpha = Math.max(this._$maxAlpha, alphas[idx]);
        }
        this._$hasFillEnabled = true;
        this._$isBeginning    = true;

        // beginPath
        this._$beginFillPath();

        this._$fillType     = Graphics.GRADIENT_FILL;
        this._$fillGradient = new GraphicsGradientFill(
            type, colors, alphas, ratios, matrix,
            spread_method, interpolation_method,
            focal_point_ratio
        );

        return this;
    }

    /**
     * @description この Graphics オブジェクトに描画されているグラフィックをクリアし、
     *              塗りと線のスタイルの設定をリセットします。
     *              Clears the graphics that were drawn to this Graphics object,
     *              and resets fill and line style settings.
     *
     * @return {Graphics}
     * @method
     * @public
     */
    clear (): Graphics
    {
        // param clear
        this._$maxAlpha    = 0;
        this._$isBeginning = false;
        this._$positionX   = 0;
        this._$positionY   = 0;

        // fill
        this._$fillType       = 0;
        this._$fillGradient   = null;
        this._$fillBitmap     = null;
        this._$fillColor      = 0;
        this._$hasFillEnabled = false;

        // stroke
        this._$caps           = "none";
        this._$lineWidth      = 1;
        this._$lineType       = 0;
        this._$lineGradient   = null;
        this._$lineBitmap     = null;
        this._$joints         = "round";
        this._$miterLimit     = 0;
        this._$lineColor      = 0;
        this._$hasLineEnabled = false;

        // bounds size
        this.xMin = Number.MAX_VALUE;
        this.xMax = -Number.MAX_VALUE;
        this.yMin = Number.MAX_VALUE;
        this.yMax = -Number.MAX_VALUE;

        // init array
        if (this.$recodes) {
            $poolArray(this.$recodes);
        }
        if (this._$fills) {
            $poolArray(this._$fills);
        }
        if (this._$lines) {
            $poolArray(this._$lines);
        }

        this._$buffer  = null;
        this.$recodes = null;
        this._$fills   = null;
        this._$lines   = null;
        this._$fillMoveIndex = -1;
        this._$lineMoveIndex = -1;

        this.isConfirmed = false;
        this.$hasStroke  = false;

        // 所有DisplayObjectの描画キャッシュを破棄して再描画を画面に反映させる
        graphicsInvalidateOwnerCacheUseCase(this);

        return this;
    }

    /**
     * @description すべての描画コマンドをソース Graphics オブジェクトから、呼び出し Graphics オブジェクトにコピーします。
     *              Copies all of drawing commands from the source Graphics object into the calling Graphics object.
     *
     * @return {Graphics}
     * @method
     * @public
     */
    clone (): Graphics
    {
        const graphics = new Graphics();
        graphics.copyFrom(this);
        return graphics;
    }

    /**
     * @description すべての描画コマンドをソース Graphics オブジェクトから、呼び出し Graphics オブジェクトにコピーします。
     *              Copies all of drawing commands from the source Graphics object into the calling Graphics object.
     *
     * @param  {Graphics} graphics
     * @return {void}
     * @method
     * @public
     */
    copyFrom (graphics: Graphics): void
    {
        if (graphics._$fillGradient) {
            this._$fillGradient = graphics._$fillGradient.clone();
        }

        if (graphics._$fillBitmap) {
            this._$fillBitmap = graphics._$fillBitmap.clone();
        }

        // fill
        this._$hasFillEnabled = graphics._$hasFillEnabled;
        this._$fillType       = graphics._$fillType;
        this._$fillColor      = graphics._$fillColor;

        if (graphics._$lineGradient) {
            this._$lineGradient = graphics._$lineGradient.clone();
        }

        if (graphics._$lineBitmap) {
            this._$lineBitmap = graphics._$lineBitmap.clone();
        }

        // stroke
        this._$hasLineEnabled = graphics._$hasLineEnabled;
        this._$lineType       = graphics._$lineType;
        this._$caps           = graphics._$caps;
        this._$joints         = graphics._$joints;
        this._$miterLimit     = graphics._$miterLimit;
        this._$lineWidth      = graphics._$lineWidth;
        this._$lineColor      = graphics._$lineColor;

        // bounds
        this.xMin = graphics.xMin;
        this.xMax = graphics.xMax;
        this.yMin = graphics.yMin;
        this.yMax = graphics.yMax;

        // params
        this._$maxAlpha    = graphics._$maxAlpha;
        this._$positionX   = graphics._$positionX;
        this._$positionY   = graphics._$positionY;
        this._$isBeginning = graphics._$isBeginning;

        // path params
        if (graphics._$fills) {
            this._$fills = graphics._$fills.slice(0);
            this._$fillMoveIndex = graphics._$fillMoveIndex;
        }
        if (graphics._$lines) {
            this._$lines = graphics._$lines.slice(0);
            this._$lineMoveIndex = graphics._$lineMoveIndex;
        }
        if (graphics.$recodes) {
            this.$recodes = graphics.$recodes.slice(0);
        }

        this._$buffer       = null;
        this.isConfirmed    = false;
        this.$hasStroke     = graphics.$hasStroke;
        this.$strokeChanged = true;

        // 中身が入れ替わったので、所有する DisplayObject の描画キャッシュを破棄する
        graphicsInvalidateOwnerCacheUseCase(this);
    }

    /**
     * @description 現在の描画位置から指定されたアンカーポイントに 3 次ベジェ曲線を描画します。
     *              Draws a cubic Bezier curve from the current drawing position to the specified anchor point.
     *
     * @param  {number} control_x1
     * @param  {number} control_y1
     * @param  {number} control_x2
     * @param  {number} control_y2
     * @param  {number} anchor_x
     * @param  {number} anchor_y
     * @return {Graphics}
     * @method
     * @public
     */
    cubicCurveTo (
        control_x1: number, control_y1: number,
        control_x2: number, control_y2: number,
        anchor_x: number, anchor_y: number
    ): Graphics {

        anchor_x = +anchor_x || 0;
        anchor_y = +anchor_y || 0;

        if (this._$positionX === anchor_x
            && this._$positionY === anchor_y
        ) {
            return this;
        }

        control_x1 = +control_x1 || 0;
        control_y1 = +control_y1 || 0;
        control_x2 = +control_x2 || 0;
        control_y2 = +control_y2 || 0;

        // calc bounds
        // 線が無いときは、塗りの範囲だけをその場で広げる (関数呼び出しと Math.min / Math.max を避ける)
        if (this._$hasLineEnabled) {
            graphicsCalcBoundsUseCase(
                this, this._$hasLineEnabled,
                this._$positionX, this._$positionY,
                this._$lineWidth, this._$caps,
                control_x1, control_y1,
                control_x2, control_y2,
                anchor_x, anchor_y
            );
        } else {
            if (control_x1 < this.xMin) {
                this.xMin = control_x1;
            }
            if (control_x1 > this.xMax) {
                this.xMax = control_x1;
            }
            if (control_y1 < this.yMin) {
                this.yMin = control_y1;
            }
            if (control_y1 > this.yMax) {
                this.yMax = control_y1;
            }
            if (control_x2 < this.xMin) {
                this.xMin = control_x2;
            }
            if (control_x2 > this.xMax) {
                this.xMax = control_x2;
            }
            if (control_y2 < this.yMin) {
                this.yMin = control_y2;
            }
            if (control_y2 > this.yMax) {
                this.yMax = control_y2;
            }
            if (anchor_x < this.xMin) {
                this.xMin = anchor_x;
            }
            if (anchor_x > this.xMax) {
                this.xMax = anchor_x;
            }
            if (anchor_y < this.yMin) {
                this.yMin = anchor_y;
            }
            if (anchor_y > this.yMax) {
                this.yMax = anchor_y;
            }
        }

        // marge path
        graphicsMarkChangedUseCase(this);
        if (this._$hasFillEnabled && this._$fills) {
            if (this._$fills.length === 1) {
                this._$startPath(this._$fills);
                this._$fillMoveIndex = 1;
            }
            this._$fills.push($CUBIC, control_x1, control_y1, control_x2, control_y2, anchor_x, anchor_y);
        }
        if (this._$hasLineEnabled && this._$lines) {
            if (this._$lines.length === 1) {
                this._$startPath(this._$lines);
                this._$lineMoveIndex = 1;
            }
            this._$lines.push($CUBIC, control_x1, control_y1, control_x2, control_y2, anchor_x, anchor_y);
        }

        this._$positionX = anchor_x;
        this._$positionY = anchor_y;

        return this;
    }

    /**
     * @description (controlX, controlY) で指定されたコントロールポイントを使用し、
     *              現在の描画位置から (anchorX, anchorY) まで、現在の線のスタイルで 2 次ベジェ曲線を描画します。
     *              Draws a quadratic Bezier curve using the current line style from
     *              the current drawing position to (anchorX, anchorY)
     *              and using the control point that (controlX, controlY) specifies.
     *
     * @param  {number} control_x
     * @param  {number} control_y
     * @param  {number} anchor_x
     * @param  {number} anchor_y
     * @return {Graphics}
     * @method
     * @public
     */
    curveTo (
        control_x: number, control_y: number,
        anchor_x: number, anchor_y: number
    ): Graphics {

        anchor_x = +anchor_x || 0;
        anchor_y = +anchor_y || 0;

        if (this._$positionX === anchor_x
            && this._$positionY === anchor_y
        ) {
            return this;
        }

        control_x = +control_x || 0;
        control_y = +control_y || 0;

        // calc bounds
        // 線が無いときは、塗りの範囲だけをその場で広げる (関数呼び出しと Math.min / Math.max を避ける)
        if (this._$hasLineEnabled) {
            graphicsCalcBoundsUseCase(
                this, this._$hasLineEnabled,
                this._$positionX, this._$positionY,
                this._$lineWidth, this._$caps,
                control_x, control_y,
                anchor_x,  anchor_y
            );
        } else {
            if (control_x < this.xMin) {
                this.xMin = control_x;
            }
            if (control_x > this.xMax) {
                this.xMax = control_x;
            }
            if (control_y < this.yMin) {
                this.yMin = control_y;
            }
            if (control_y > this.yMax) {
                this.yMax = control_y;
            }
            if (anchor_x < this.xMin) {
                this.xMin = anchor_x;
            }
            if (anchor_x > this.xMax) {
                this.xMax = anchor_x;
            }
            if (anchor_y < this.yMin) {
                this.yMin = anchor_y;
            }
            if (anchor_y > this.yMax) {
                this.yMax = anchor_y;
            }
        }

        // marge path
        graphicsMarkChangedUseCase(this);
        if (this._$hasFillEnabled && this._$fills) {
            if (this._$fills.length === 1) {
                this._$startPath(this._$fills);
                this._$fillMoveIndex = 1;
            }
            this._$fills.push($CURVE_TO, control_x, control_y, anchor_x, anchor_y);
        }
        if (this._$hasLineEnabled && this._$lines) {
            if (this._$lines.length === 1) {
                this._$startPath(this._$lines);
                this._$lineMoveIndex = 1;
            }
            this._$lines.push($CURVE_TO, control_x, control_y, anchor_x, anchor_y);
        }

        this._$positionX = anchor_x;
        this._$positionY = anchor_y;

        return this;
    }

    /**
     * @description 円を描画します。
     *              Draws a circle.
     *
     * @param  {number} x
     * @param  {number} y
     * @param  {number} radius
     * @return {Graphics}
     * @method
     * @public
     */
    drawCircle (x: number, y: number, radius: number): Graphics
    {
        x      = +x || 0;
        y      = +y || 0;
        radius = +radius || 0;
        radius = Math.round(radius);

        // calc bounds
        graphicsCalcBoundsUseCase(
            this, this._$hasLineEnabled,
            this._$positionX, this._$positionY,
            this._$lineWidth, this._$caps,
            x - radius, y - radius,
            x + radius, y + radius
        );

        // marge path
        graphicsMarkChangedUseCase(this);
        graphicsMargePathService(
            this,
            this._$hasFillEnabled, this._$hasLineEnabled,
            this._$fills, this._$lines,
            Graphics.MOVE_TO, x + radius, y,
            Graphics.ARC, x, y, radius
        );
        if (this._$hasFillEnabled && this._$fills) {
            // 積んだ MOVE_TO (3 個) と ARC (4 個) の先頭
            this._$fillMoveIndex = this._$fills.length - 7;
        }

        this._$positionX = x;
        this._$positionY = y;

        return this;
    }

    /**
     * @description 楕円を描画します。
     *              Draws an ellipse.
     *
     * @param  {number} x
     * @param  {number} y
     * @param  {number} width
     * @param  {number} height
     * @return {Graphics}
     * @method
     * @public
     */
    drawEllipse (x: number, y: number, width: number, height: number): Graphics
    {
        return graphicsDrawEllipseService(this, x, y, width, height);
    }

    /**
     * @description 矩形を描画します。
     *              Draws a rectangle.
     *
     * @param  {number} x
     * @param  {number} y
     * @param  {number} width
     * @param  {number} height
     * @return {Graphics}
     * @method
     * @public
     */
    drawRect (x: number, y: number, width: number, height: number): Graphics
    {
        return graphicsDrawRectService(this, x, y, width, height);
    }

    /**
     * @description 角丸矩形を描画します。
     *              Draws a rounded rectangle.
     *
     * @param  {number} x
     * @param  {number} y
     * @param  {number} width
     * @param  {number} height
     * @param  {number} ellipse_width
     * @param  {number} [ellipse_height=NaN]
     * @return {Graphics}
     * @method
     * @public
     */
    drawRoundRect (
        x: number, y: number,
        width: number, height: number,
        ellipse_width: number, ellipse_height: number = NaN
    ): Graphics {
        return graphicsDrawRoundRectService(this, x, y, width, height, ellipse_width, ellipse_height);
    }

    /**
     * @description beginFill()、beginGradientFill()、または beginBitmapFill() メソッドへの
     *              最後の呼び出し以降に追加された線と曲線に塗りを適用します。
     *              Applies a fill to the lines and curves that were added since
     *              the last call to the beginFill(), beginGradientFill(),
     *              or beginBitmapFill() method.
     *
     * @return {Graphics}
     * @method
     * @public
     */
    endFill (): Graphics
    {
        if (!this._$hasFillEnabled || !this._$fills || 8 > this._$fills.length) {
            return this;
        }

        if (!this.$recodes) {
            this.$recodes = $getArray();
        }

        // 最後の図形を、その図形の始点へ戻して閉じる
        const startX = this._$fills[this._$fillMoveIndex + 1];
        const startY = this._$fills[this._$fillMoveIndex + 2];
        if (startX !== this._$fills[this._$fills.length - 2]
            || startY !== this._$fills[this._$fills.length - 1]
        ) {
            this._$fills.push(Graphics.LINE_TO, startX, startY);
        }
        this.$recodes.push(...this._$fills);

        $poolArray(this._$fills);
        this._$fills = null;
        this._$fillMoveIndex = -1;

        // fill
        switch (this._$fillType) {

            case Graphics.FILL_STYLE:
                this.$recodes.push(
                    this._$fillType,
                    this._$fillColor >>> 24 & 0xff,
                    this._$fillColor >>> 16 & 0xff,
                    this._$fillColor >>> 8 & 0xff,
                    this._$fillColor & 0xff,
                    Graphics.END_FILL
                );
                break;

            case Graphics.GRADIENT_FILL:
                if (this._$fillGradient) {
                    this.$recodes.push(
                        this._$fillType,
                        ...this._$fillGradient.toArray()
                    );
                }
                break;

            case Graphics.BITMAP_FILL:
                if (this._$fillBitmap) {
                    this.$recodes.push(
                        this._$fillType,
                        ...this._$fillBitmap.toArray()
                    );
                }
                break;

        }

        // 同じパスの線は塗りの上に、後から描く塗りの下に描く
        this._$flushLine();

        // reset
        this._$fillType       = 0;
        this._$fillColor      = 0;
        this._$fillGradient   = null;
        this._$fillBitmap     = null;
        this._$hasFillEnabled = false;

        return this;
    }

    /**
     * @description lineStyle()、または lineGradientStyle() メソッドへの
     *              最後の呼び出し以降に追加された線と曲線に塗りを適用します。
     *              Applies a fill to the lines and curves that were added since
     *              the last call to the beginFill() or beginGradientFill() method.
     *
     * @return {Graphics}
     * @method
     * @public
     */
    endLine (): Graphics
    {
        if (!this._$hasLineEnabled || !this._$lines) {
            return this;
        }

        this._$pushLine();

        // reset
        this._$lineType       = 0;
        this._$lineWidth      = 0;
        this._$lineGradient   = null;
        this._$lineBitmap     = null;
        this._$lineColor      = 0;
        this._$caps           = "none";
        this._$joints         = "round";
        this._$miterLimit     = 0;
        this._$hasLineEnabled = false;

        return this;
    }

    /**
     * @description 塗りのパスを空の状態から始める
     *              Starts the fill path from an empty state
     *
     * @return {void}
     * @method
     * @private
     */
    private _$beginFillPath (): void
    {
        // 描くものが無いまま終わった塗りは確定されずに残るので、捨ててから始める
        if (this._$fills) {
            this._$fills.length = 0;
        } else {
            this._$fills = $getArray();
        }
        this._$fills.push(Graphics.BEGIN_PATH);
        this._$fillMoveIndex = -1;
    }

    /**
     * @description 移動せずに描き始めたパスに、現在の描画位置を始点として積む。
     *              パスの要素が 1 個 (BEGIN_PATH だけ) のときに、描画命令を積む前に呼ぶ。
     *              Pushes the current drawing position as the start point of a path that begins without
     *              a move. Called before a command is pushed while the path holds BEGIN_PATH only.
     *
     * @param  {array} path
     * @return {void}
     * @method
     * @private
     */
    private _$startPath (path: any[]): void
    {
        path.push($MOVE_TO, this._$positionX, this._$positionY);
        graphicsCalcFillBoundsService(this, this._$positionX, this._$positionY);
    }

    /**
     * @description 線のパスに、移動以外の描画命令が含まれているかを返す
     *              Returns whether the line path contains any drawing command other than moves
     *
     * @return {boolean}
     * @method
     * @private
     */
    private _$hasLineSegment (): boolean
    {
        const lines = this._$lines;
        if (!lines) {
            return false;
        }

        for (let idx = 0; idx < lines.length; ) {
            switch (lines[idx]) {

                case $BEGIN_PATH:
                case $CLOSE_PATH:
                    idx += 1;
                    break;

                case $MOVE_TO:
                    idx += 3;
                    break;

                default:
                    return true;

            }
        }

        return false;
    }

    /**
     * @description 描きかけの線を、線のスタイルを保ったまま描画データに確定する。
     *              命令の順に描くため、塗りの開始・終了のたびに呼び、後から描く塗りが先の線を隠せるようにする。
     *              Commits the pending stroke while keeping the line style,
     *              so that strokes are drawn in command order with fills.
     *
     * @return {void}
     * @method
     * @private
     */
    private _$flushLine (): void
    {
        if (!this._$hasLineEnabled || !this._$lines || !this._$hasLineSegment()) {
            return ;
        }

        this._$pushLine();

        // 同じスタイルで、現在の描画位置から線を続ける
        this._$lines = $getArray();
        this._$lines.push(
            Graphics.BEGIN_PATH,
            Graphics.MOVE_TO,
            this._$positionX,
            this._$positionY
        );
        this._$lineMoveIndex = this._$lines.length - 3;
    }

    /**
     * @description 描きかけの線のパスとスタイルを描画データに追加する
     *              Pushes the pending line path and its style to the drawing data
     *
     * @return {void}
     * @method
     * @private
     */
    private _$pushLine (): void
    {
        if (!this._$lines) {
            return ;
        }

        // 移動しか無い線は描くものが無いので捨てる
        if (!this._$hasLineSegment()) {
            $poolArray(this._$lines);
            this._$lines = null;
            this._$lineMoveIndex = -1;
            return ;
        }

        if (!this.$recodes) {
            this.$recodes = $getArray();
        }

        this.$recodes.push(...this._$lines);

        // clear
        $poolArray(this._$lines);
        this._$lines = null;
        this._$lineMoveIndex = -1;

        // fill
        switch (this._$lineType) {

            case Graphics.STROKE_STYLE:
                this.$recodes.push(
                    this._$lineType,
                    this._$lineWidth,
                    this._$caps,
                    this._$joints,
                    this._$miterLimit,
                    this._$lineColor >>> 24 & 0xff,
                    this._$lineColor >>> 16 & 0xff,
                    this._$lineColor >>> 8 & 0xff,
                    this._$lineColor & 0xff,
                    Graphics.END_STROKE
                );
                break;

            case Graphics.GRADIENT_STROKE:
                if (this._$lineGradient) {
                    this.$recodes.push(
                        this._$lineType,
                        this._$lineWidth,
                        this._$caps,
                        this._$joints,
                        this._$miterLimit,
                        ...this._$lineGradient.toArray()
                    );
                }
                break;

            case Graphics.BITMAP_STROKE:
                if (this._$lineBitmap) {
                    this.$recodes.push(
                        this._$lineType,
                        this._$lineWidth,
                        this._$caps,
                        this._$joints,
                        this._$miterLimit,
                        ...this._$lineBitmap.toArray()
                    );
                }
                break;

        }
    }

    /**
     * @description 線の描画で、線として使用するビットマップを指定します。
     *              Specifies a bitmap to use for the line stroke when drawing lines.
     *
     * @param  {BitmapData} bitmap_data
     * @param  {Matrix}     [matrix=null]
     * @param  {boolean}    [repeat=true]
     * @param  {boolean}    [smooth=false]
     * @return {Graphics}
     * @method
     * @public
     */
    lineBitmapStyle (
        bitmap_data: BitmapData,
        matrix: Matrix | null = null,
        repeat: boolean = true,
        smooth: boolean = false
    ): Graphics {

        if (!this._$hasLineEnabled) {
            return this;
        }

        // ここまでに描いた線は、今の種類のまま確定する
        this._$flushLine();

        // start
        this._$maxAlpha       = 1;
        this._$hasLineEnabled = true;
        this._$isBeginning    = true;

        this._$lineType   = Graphics.BITMAP_STROKE;
        this._$lineBitmap = new GraphicsBitmapFill(
            bitmap_data, matrix, repeat, smooth
        );

        return this;
    }

    /**
     * @description 線の描画で使用するグラデーションを指定します。
     *              Specifies a gradient to use for the stroke when drawing lines.
     *
     * @param  {string} type
     * @param  {array}  colors
     * @param  {array}  alphas
     * @param  {array}  ratios
     * @param  {Matrix} [matrix=null]
     * @param  {string} [spread_method=SpreadMethod.PAD]
     * @param  {string} [interpolation_method=InterpolationMethod.RGB]
     * @param  {number} [focal_point_ratio=0]
     * @return {Graphics}
     * @method
     * @public
     */
    lineGradientStyle (
        type: IGradientType,
        colors: number[], alphas: number[], ratios: number[],
        matrix: Matrix | null = null,
        spread_method: ISpreadMethod = "pad",
        interpolation_method: IInterpolationMethod = "rgb",
        focal_point_ratio: number = 0
    ): Graphics {

        if (!this._$hasLineEnabled) {
            return this;
        }

        // ここまでに描いた線は、今の種類のまま確定する
        this._$flushLine();

        // setup
        for (let idx: number = 0; idx < alphas.length; ++idx) {
            this._$maxAlpha = Math.max(this._$maxAlpha, alphas[idx]);
        }

        this._$lineType     = Graphics.GRADIENT_STROKE;
        this._$lineGradient = new GraphicsGradientFill(
            type, colors, alphas, ratios, matrix,
            spread_method, interpolation_method,
            focal_point_ratio
        );

        return this;
    }

    /**
     * @description lineTo() メソッドや drawCircle() メソッドなど、
     *              Graphics のメソッドの後続の呼び出しに使用する線スタイルを指定します。
     *              Specifies a line style used for subsequent calls
     *              to Graphics methods such as the lineTo() method
     *              or the drawCircle() method.
     *              太さが 0 以下、または NaN のときは、線なしになります。
     *              A thickness of 0 or less, or NaN, means no line.
     *
     * @param  {number}  [thickness=1]
     * @param  {number|string} [color=0]
     * @param  {number}  [alpha=1]
     * @param  {string}  [caps=CapsStyle.ROUND]
     * @param  {string}  [joints=JointStyle.ROUND]
     * @param  {number}  [miter_limit=3]
     * @return {Graphics}
     * @method
     * @public
     */
    lineStyle (
        thickness: number = 1,
        color: string | number = 0,
        alpha: number = 1,
        caps: ICapsStyle = "round",
        joints: IJointStyle = "round",
        miter_limit: number = 3
    ): Graphics {

        if (this._$hasLineEnabled) {
            this.endLine();
        }

        // 太さの無い線は何も見えないのに、点の積み込みとメッシュの生成だけが増えるので、線なしにする
        // A line without thickness is invisible yet still costs path and mesh work, so treat it as no line
        if (!(thickness > 0)) {
            return this;
        }

        if (!this._$lines) {
            this._$lines = $getArray();
        }

        // setup
        this._$maxAlpha       = Math.max(this._$maxAlpha, alpha);
        this._$hasLineEnabled = true;
        this.$hasStroke       = true;
        this.$strokeChanged   = true;
        this._$isBeginning    = true;

        // beginPath
        if (this._$positionX || this._$positionY) {
            this._$lines.push(
                Graphics.BEGIN_PATH,
                Graphics.MOVE_TO,
                this._$positionX,
                this._$positionY
            );
            this._$lineMoveIndex = this._$lines.length - 3;
        } else {
            this._$lines.push(Graphics.BEGIN_PATH);
        }

        // color
        this._$lineType = Graphics.STROKE_STYLE;

        // valid
        if (typeof color === "string") {
            color = $convertColorStringToNumber(color);
        }

        color = $clamp(color, 0, 0xffffff, 0);
        alpha = $clamp(alpha, 0, 1, 1);

        // Color Int 32bit(RGBA)
        const red   = color >>> 16 & 0xff;
        const green = color >>> 8 & 0xff;
        const blue  = color & 0xff;
        this._$lineColor = red << 24 | green << 16 | blue << 8 | alpha * 255;

        // param
        this._$lineWidth = thickness;
        this._$caps      = `${caps}`;
        this._$joints    = `${joints}`;

        // set miter limit
        if (this._$joints === "miter") {
            this._$miterLimit = miter_limit;
        }

        return this;
    }

    /**
     * @description 現在の描画位置から (x, y) まで、現在の線のスタイルを使用して線を描画します。
     *              その後で、現在の描画位置は (x, y) に設定されます。
     *              Draws a line using the current line style from the current drawing position to (x, y);
     *              the current drawing position is then set to (x, y).
     *
     * @param   {number} x
     * @param   {number} y
     * @returns {Graphics}
     * @method
     * @public
     */
    lineTo (x: number, y: number): Graphics
    {
        x = +x || 0;
        y = +y || 0;

        if (this._$positionX === x && this._$positionY === y) {
            return this;
        }

        // calc bounds
        // 線が無いときは、塗りの範囲だけをその場で広げる (関数呼び出しと Math.min / Math.max を避ける)
        if (this._$hasLineEnabled) {
            graphicsCalcBoundsUseCase(
                this, this._$hasLineEnabled,
                this._$positionX, this._$positionY,
                this._$lineWidth, this._$caps,
                x, y
            );
        } else {
            if (x < this.xMin) {
                this.xMin = x;
            }
            if (x > this.xMax) {
                this.xMax = x;
            }
            if (y < this.yMin) {
                this.yMin = y;
            }
            if (y > this.yMax) {
                this.yMax = y;
            }
        }

        // marge path
        graphicsMarkChangedUseCase(this);
        if (this._$hasFillEnabled && this._$fills) {
            if (this._$fills.length === 1) {
                this._$startPath(this._$fills);
                this._$fillMoveIndex = 1;
            }
            this._$fills.push($LINE_TO, x, y);
        }
        if (this._$hasLineEnabled && this._$lines) {
            if (this._$lines.length === 1) {
                this._$startPath(this._$lines);
                this._$lineMoveIndex = 1;
            }
            this._$lines.push($LINE_TO, x, y);
        }

        this._$positionX = x;
        this._$positionY = y;

        return this;
    }

    /**
     * @description 現在の描画位置を (x, y) に移動します。
     *              Moves the current drawing position to (x, y).
     *
     * @param   {number} x
     * @param   {number} y
     * @returns {Graphics}
     * @method
     * @public
     */
    moveTo (x: number, y: number): Graphics
    {
        x = +x || 0;
        y = +y || 0;

        this._$positionX = x;
        this._$positionY = y;

        // calc bounds
        // 線が無いときは、塗りの範囲だけをその場で広げる (関数呼び出しと Math.min / Math.max を避ける)
        if (this._$hasLineEnabled) {
            graphicsCalcBoundsUseCase(
                this, this._$hasLineEnabled,
                this._$positionX, this._$positionY,
                this._$lineWidth, this._$caps,
                x, y
            );
        } else {
            if (x < this.xMin) {
                this.xMin = x;
            }
            if (x > this.xMax) {
                this.xMax = x;
            }
            if (y < this.yMin) {
                this.yMin = y;
            }
            if (y > this.yMax) {
                this.yMax = y;
            }
        }

        // 移動が続いたときは、最後の移動だけを残す。塗りと線は別々のパスなので、別々に判定する
        // (まとめて判定すると、片方だけが移動で終わっているときに、もう片方の始点が欠ける)
        // Keep only the last of consecutive moves. The fill and the line are separate paths, so each is
        // checked on its own; a shared check drops the start point of one when only the other ends in a move
        graphicsMarkChangedUseCase(this);
        const fills = this._$fills;
        if (this._$hasFillEnabled && fills) {
            const index = fills.length - 3;
            if (index > 0 && this._$fillMoveIndex === index) {
                fills[index + 1] = x;
                fills[index + 2] = y;
            } else {
                this._$fillMoveIndex = fills.length;
                fills.push($MOVE_TO, x, y);
            }
        }

        const lines = this._$lines;
        if (this._$hasLineEnabled && lines) {
            const index = lines.length - 3;
            if (index > 0 && this._$lineMoveIndex === index) {
                lines[index + 1] = x;
                lines[index + 2] = y;
            } else {
                this._$lineMoveIndex = lines.length;
                lines.push($MOVE_TO, x, y);
            }
        }

        return this;
    }

    /**
     * @description この Graphics オブジェクトに描画されているパス情報をFloat32Arrayで返却
     *              Returns the path information drawn to this Graphics object in Float32Array.
     *
     * @member {Float32Array}
     * @method
     * @public
     */
    get buffer (): Float32Array
    {
        if (this.isConfirmed && this._$buffer) {
            return this._$buffer;
        }

        // fixed logic
        if (this._$hasLineEnabled) {
            this.endLine();
        }

        // fixed logic
        if (this._$hasFillEnabled) {
            this.endFill();
        }

        this._$buffer = graphicsToBufferService(this.$recodes);

        // レコードの確定フラグを更新
        this.isConfirmed = true;

        return this._$buffer;
    }
    set buffer (buffer: Float32Array)
    {
        this._$buffer      = buffer;
        this.isConfirmed   = true;
        this.$hasStroke    = false;
        this._$isBeginning = true;
        this._$maxAlpha    = 1;
    }
}