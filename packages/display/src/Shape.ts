import type { ICharacter } from "./interface/ICharacter";
import type { LoaderInfo } from "./LoaderInfo";
import type { IShapeCharacter } from "./interface/IShapeCharacter";
import { DisplayObject } from "./DisplayObject";
import { Graphics } from "./Graphics";
import { BitmapData } from "./BitmapData";
import { execute as shapeClearBitmapBufferService } from "./Shape/usecase/ShapeClearBitmapBufferUseCase";
import { execute as shapeSetBitmapBufferUseCase } from "./Shape/usecase/ShapeSetBitmapBufferUseCase";
import { execute as shapeLoadSrcUseCase } from "./Shape/usecase/ShapeLoadSrcUseCase";
import { execute as shapeBuildFromCharacterUseCase } from "./Shape/usecase/ShapeBuildFromCharacterUseCase";
import { execute as shapeLoadAsyncUseCase } from "./Shape/usecase/ShapeLoadAsyncUseCase";
import {
    $graphicMap,
    $getArray
} from "./DisplayObjectUtil";

/**
 * @description Shape クラスは、ベクターグラフィックスを表示するための表示オブジェクトです。
 *              The Shape class is a display object for displaying vector graphics.
 *
 * @class
 * @memberOf next2d.display
 * @extends  DisplayObject
 */
export class Shape extends DisplayObject
{
    /**
     * @type {Graphics}
     * @default null
     * @private
     */
    private _$graphics: Graphics | null;

    /**
     * @type {string}
     * @default ""
     * @private
     */
    private _$src: string;

    /**
     * @description Shapeの機能を所持しているかを返却
     *              Returns whether the display object has Shape functionality.
     *
     * @type {boolean}
     * @readonly
     * @public
     */
    public readonly isShape: boolean;

    /**
     * @description ビルドされたキャッシュキー
     *              Built cache key
     *
     * @type {number}
     * @default 0
     * @public
     */
    public cacheKey: number;

    /**
     * @description キャッシュのビルドに利用されるパラメータ
     *              Parameters used to build the cache
     *
     * @type {number[]}
     * @public
     */
    public readonly cacheParams: number[];

    /**
     * @description cacheKey を文字列にした値と、その元の cacheKey(レンダーキュー生成で使い回す)
     *              The cacheKey as a string and the cacheKey it was made from (reused by render queue generation)
     *
     * @type {string}
     * @default ""
     * @public
     */
    public $cacheKeyString: string;
    public $cacheKeyStringOf: number;

    /**
     * @description ビットマップ描画の判定フラグ
     *              Bitmap drawing judgment flag
     *
     * @type {boolean}
     * @default false
     * @protected
     */
    public isBitmap: boolean;

    /**
     * @description 画像RGBAのUint8Array
     *              Image RGBA Uint8Array
     *
     * @type {Uint8Array|null}
     * @default null
     * @protected
     */
    public $bitmapBuffer: Uint8Array | null;

    /**
     * @description アセットから組み立てた後に、図形が描き換えられたかどうか。
     *              描き換えた Shape はアセットの絵と違うので、キャッシュのキーをアセットではなく中身から決める。
     *              Whether the graphics were changed after the shape was built from an asset.
     *              A changed shape no longer matches the asset, so its cache key comes from its content.
     *
     * @type {boolean}
     * @default false
     * @protected
     */
    public $graphicsEdited: boolean;

    /**
     * @description 前の回に作って覚えた描画データ。
     *              The render record stored in an earlier generation.
     *
     * @type {Float32Array|null}
     * @default null
     * @private
     */
    public $renderRecord: Float32Array | null;

    /**
     * @description 描画データを作ったときの入力の値。
     *              The input values the render record was made with.
     *
     * @type {Float64Array|null}
     * @default null
     * @private
     */
    public $renderRecordInput: Float64Array | null;

    /**
     * @description 描画データを作ったときの入力の参照。
     *              The input references the render record was made with.
     *
     * @type {array|null}
     * @default null
     * @private
     */
    public $renderRecordRefs: unknown[] | null;

    /**
     * @description 覚えた描画データを、次に写してよいか。
     *              Whether the stored render record may be copied next time.
     *
     * @type {boolean}
     * @default false
     * @private
     */
    public $renderRecordValid: boolean;

    /**
     * @description 入力が変わったあと、描画データを覚え直さずに待つ残りの回数。
     *              The remaining generations to wait before storing a record again after the inputs changed.
     *
     * @type {number}
     * @default 0
     * @private
     */
    public $renderRecordSkip: number;

    /**
     * @description 前に描画データを作ったとき、画面の外だったか
     *              Whether it was off-screen the last time its render data was generated
     *
     * @type {boolean}
     * @default false
     * @public
     */
    public $offscreen: boolean;

    /**
     * @constructor
     * @public
     */
    constructor ()
    {
        super();

        this.isShape     = true;
        this.cacheKey    = 0;
        this.cacheParams = $getArray(0, 0, 0);
        this.$cacheKeyString   = "";
        this.$cacheKeyStringOf = NaN;

        // private
        this._$graphics = null;
        this._$src      = "";

        // bitmap
        this.$bitmapBuffer = null;
        this.isBitmap      = false;

        this.$graphicsEdited = false;

        this.$renderRecord      = null;
        this.$renderRecordInput = null;
        this.$renderRecordRefs  = null;
        this.$renderRecordValid = false;
        this.$renderRecordSkip  = 0;
        this.$offscreen         = false;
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
        return "next2d.display.Shape";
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
        return "next2d.display.Shape";
    }

    /**
     * @description この Shape オブジェクトに描画されるベクターの描画コマンドを保持する Graphics オブジェクトです。
     *              The Graphics object that belongs to this Shape object, where vector drawing commands can occur.
     *
     * @member  {Graphics}
     * @readonly
     * @public
     */
    get graphics (): Graphics
    {
        if (!this._$graphics) {
            this._$graphics = new Graphics();
            $graphicMap.set(this._$graphics, this);
        }
        return this._$graphics;
    }

    /**
     * @description 指定されたパスから画像を読み込み、Graphicsを生成します
     *              Reads images from the specified path and generates Graphics.
     *
     * @member  {string}
     * @readonly
     * @public
     */
    get src (): string
    {
        return this._$src;
    }
    set src (src: string)
    {
        if (this._$src === src) {
            return ;
        }

        this._$src = src;

        shapeLoadSrcUseCase(this, src);
    }

    /**
     * @description 指定されたURLから画像を非同期で読み込み、Graphicsを生成します
     *              Asynchronously loads images from the specified URL and generates Graphics.
     *
     * @param  {string} url
     * @return {Promise<void>}
     * @method
     * @public
     */
    load (url: string): Promise<void>
    {
        return shapeLoadAsyncUseCase(this, url);
    }

    /**
     * @description ビットマップデータを返します
     *              Returns the bitmap data.
     *
     * @return {BitmapData}
     * @readonly
     * @public
     */
    get bitmapData (): BitmapData
    {
        const bitmapData = new BitmapData(this.width, this.height);
        if (this.$bitmapBuffer) {
            bitmapData.buffer = this.$bitmapBuffer;
        }
        return bitmapData;
    }

    /**
     * @description ビットマップデータを解放します
     *              Releases bitmap data.
     *
     * @return {void}
     * @method
     * @public
     */
    clearBitmapBuffer (): void
    {
        shapeClearBitmapBufferService(this);
    }

    /**
     * @description RGBAの画像データを設定します
     *              Sets the RGBA image data.
     *
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array} buffer
     * @method
     * @public
     */
    setBitmapBuffer (width: number, height: number, buffer: Uint8Array): void
    {
        shapeSetBitmapBufferUseCase(
            this,
            width,
            height,
            buffer
        );
    }

    /**
     * @description character 情報を元に DisplayObject を構築
     *              Build DisplayObject based on character
     *
     * @param  {ICharacter} character
     * @param  {LoaderInfo} [loader_info=null]
     * @return {void}
     * @method
     * @protected
     */
    $sync (character: ICharacter, loader_info: LoaderInfo | null = null): void
    {
        if (loader_info) {
            super.$syncLoaderInfo(loader_info);
        }
        shapeBuildFromCharacterUseCase(this, character as IShapeCharacter);

        // アセットの絵に戻ったので、アセットのキーで共有してよい
        this.$graphicsEdited = false;
    }
}