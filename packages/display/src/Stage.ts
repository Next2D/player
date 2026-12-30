import type { DisplayObject } from "./DisplayObject";
import type { IPlayerHitObject } from "./interface/IPlayerHitObject";
import type { Point } from "@next2d/geom";
import { DisplayObjectContainer } from "./DisplayObjectContainer";
import { execute as stageReadyUseCase } from "./Stage/usecase/StageReadyUseCase";
import { execute as stageGenerateRenderQueueUseCase } from "./Stage/usecase/StageGenerateRenderQueueUseCase";
import { execute as stageTickerUseCase } from "./Stage/usecase/StageTickerUseCase";
import { execute as displayObjectContainerMouseHitUseCase } from "./DisplayObjectContainer/usecase/DisplayObjectContainerMouseHitUseCase";
import {
    $pointer,
    $rootMap,
    $stageAssignedMap,
    $changeFrame
} from "./DisplayObjectUtil";

/**
 * @description Stage クラスはメイン描画領域を表します。
 *              The Stage class represents the main drawing area.
 *
 * @class
 * @memberOf next2d.display
 * @extends  DisplayObjectContainer
 */
export class Stage extends DisplayObjectContainer
{
    /**
     * @description 初期起動の準備完了したかどうか
     *              Whether the initial startup is ready
     *
     * @type {boolean}
     * @default false
     * @private
     */
    private _$ready: boolean;

    /**
     * @description ステージ幅
     *              Stage width
     *
     * @type {number}
     * @public
     */
    public stageWidth: number;

    /**
     * @description ステージ高さ
     *              Stage height
     *
     * @type {number}
     * @public
     */
    public stageHeight: number;

    /**
     * @description フレームレート
     *              Frame rate
     *
     * @type {number}
     * @public
     */
    public frameRate: number;

    /**
     * @description devicePixelRatioを含んだcanvasの描画領域の拡大率
     *              The magnification of the drawing area of the canvas including devicePixelRatio
     *
     * @member {number}
     * @default 1
     * @public
     */
    public rendererScale: number;

    /**
     * @description devicePixelRatioを含んだcanvasの描画領域の幅
     *              The width of the drawing area of the canvas including devicePixelRatio
     *
     * @member {number}
     * @default 0
     * @public
     */
    public rendererWidth: number;

    /**
     * @description devicePixelRatioを含んだcanvasの描画領域の高さ
     *              The height of the drawing area of the canvas including devicePixelRatio
     *
     * @member {number}
     * @default 0
     * @public
     */
    public rendererHeight: number;

    /**
     * @description 描画側で作れるテクスチャの一辺の上限 (px)。描画側の準備が終わったときに届く
     *              Maximum side length (px) of a texture in the renderer, received when the renderer is ready
     *
     * @member {number}
     * @default Infinity
     * @protected
     */
    public $maxTextureSize: number;

    /**
     * @description 背景色
     *              Background color
     *
     * @type {number}
     * @public
     */
    private _$backgroundColor: number;

    /**
     * @description Stageの機能を所持しているかを返却
     *              Returns whether Stage functions are possessed.
     *
     * @type {boolean}
     * @readonly
     * @public
     */
    public readonly isStage: boolean;

    /**
     * @constructor
     * @public
     */
    constructor ()
    {
        super();

        this.stageWidth  = 0;
        this.stageHeight = 0;
        this.frameRate   = 1;

        this.rendererScale  = 1;
        this.rendererWidth  = 0;
        this.rendererHeight = 0;
        this.$maxTextureSize = Infinity;

        // private
        this._$ready           = false;
        this._$backgroundColor = -1;
        this.isStage           = true;
    }

    /**
     * @description 指定されたクラスの空間名を返します。
     *              Returns the space name of the specified class.
     *
     * @return {string}
     * @const
     * @static
     */
    static get namespace (): string
    {
        return "next2d.display.Stage";
    }

    /**
     * @description 指定されたオブジェクトの空間名を返します。
     *              Returns the space name of the specified object.
     *
     * @return {string}
     * @const
     * @public
     */
    get namespace (): string
    {
        return "next2d.display.Stage";
    }

    /**
     * @description 描画データを作った回数。変更の印をこの回数ごとに付け直すために使う。
     *              The number of render passes, used to stamp change marks.
     *
     * @member {number}
     * @readonly
     * @private
     */
    get $changeFrame (): number
    {
        return $changeFrame.value;
    }

    /**
     * @description 背景色
     *              Background color
     *
     * @member {number}
     * @public
     */
    get backgroundColor (): number
    {
        return this._$backgroundColor;
    }
    set backgroundColor (color: string)
    {
        this._$backgroundColor = color === "transparent"
            ? -1
            : parseInt(color.replace("#", ""), 16);
    }

    /**
     * @description ポインターの最終座標
     *              The final coordinates of the pointer
     *
     * @type {Point}
     * @readonly
     * @public
     */
    get pointer (): Point
    {
        return $pointer;
    }

    /**
     * @description 初期起動の準備完了したかどうか
     *              Whether the initial startup is ready
     *
     * @type {boolean}
     * @writeonly
     * @public
     */
    set ready (ready: boolean)
    {
        if (!ready || this._$ready) {
            return ;
        }

        this._$ready = ready;

        // Stage の起動準備完了のUseCase
        stageReadyUseCase(this);
    }

    /**
     * @description Stage に追加した DisplayObject は rootとして rootMap に追加
     *              DisplayObject added to Stage is added to rootMap as root
     *
     * @param  {DisplayObject} display_object
     * @return {DisplayObject}
     * @method
     * @public
     */
    addChild<T extends DisplayObject>(display_object: T): T
    {
        $stageAssignedMap.add(display_object.instanceId);

        // fixed logic
        $rootMap.set(this, display_object);
        super.addChild(display_object);

        // fixed logic for root map
        $rootMap.delete(this);
        $rootMap.set(display_object, display_object);

        return display_object;
    }

    /**
     * @description Stage に追加した DisplayObject の定期処理、描画処理を実行
     *              Execute regular processing and drawing processing of DisplayObject added to Stage
     *
     * @return {void}
     * @method
     * @protected
     */
    $ticker (): void
    {
        stageTickerUseCase();
    }

    /**
     * @description renderer workerに渡す描画データを生成
     *              Generate drawing data to pass to the renderer worker
     *
     * @param  {ImageBitmap[]} image_bitmaps
     * @param  {Float32Array} matrix
     * @return {void}
     * @method
     * @protected
     */
    $generateRenderQueue <D extends DisplayObject> (
        display_object: D,
        image_bitmaps: ImageBitmap[],
        matrix: Float32Array,
        color_transform: Float32Array
    ): void {
        stageGenerateRenderQueueUseCase(
            display_object,
            image_bitmaps,
            matrix,
            color_transform,
            this.rendererWidth,
            this.rendererHeight
        );
    }

    /**
     * @description タップポイントの当たり判定
     *              Hit test of tap point
     *
     * @param  {CanvasRenderingContext2D} hit_context
     * @param  {Float32Array} matrix
     * @param  {IPlayerHitObject} hit_object
     * @return {void}
     * @method
     * @protected
     */
    $mouseHit (
        hit_context: CanvasRenderingContext2D,
        matrix: Float32Array,
        hit_object: IPlayerHitObject
    ): void {
        displayObjectContainerMouseHitUseCase(
            this, hit_context, matrix, hit_object, true
        );
    }
}

/**
 * @type {Stage}
 * @public
 */
export const stage: Stage = new Stage();
$stageAssignedMap.add(stage.instanceId);