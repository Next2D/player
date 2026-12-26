import { Graphics } from "./Graphics";
import type { IShapeBatchSource } from "./interface/IShapeBatchSource";
import { DisplayObject } from "./DisplayObject";
import { $cacheIdRegistry } from "@next2d/cache";
import { execute as displayObjectApplyChangesService } from "./DisplayObject/service/DisplayObjectApplyChangesService";
import { $getInstanceId } from "./DisplayObjectUtil";

/**
 * @description ShapeBatch クラスは、描画命令をラスタライズしたキャッシュ画像を、1 つの表示オブジェクトで
 *              何枚も、それぞれの行列で描きます。画像ごとに Shape を置く代わりに使うと、毎フレームたどる
 *              表示オブジェクトの数が減ります (JIT の無い実行環境で効きます)。
 *              画像の元 (addSource) は、描画命令とラスタライズする倍率です。倍率は画像の解像度だけを決め、
 *              表示の大きさは、画像ごとの行列 (setMatrix) と ShapeBatch 自身の行列で決まります。
 *              マウスの判定は画像の描画命令で行います。マスク・フィルター・9 分割には対応しません。
 *
 *              The ShapeBatch class draws many cached images (rasterized drawing commands), each with its
 *              own matrix, as one display object. Using it instead of one Shape per image reduces the
 *              number of display objects walked every frame (which matters on runtimes without a JIT).
 *              A source (addSource) is a set of drawing commands and a rasterization scale. The scale only
 *              decides the resolution of the image; the displayed size comes from the image's matrix
 *              (setMatrix) and the ShapeBatch's own matrix.
 *              Hit testing uses the drawing commands of the images. Masks, filters and scale9Grid are
 *              not supported.
 *
 * @class
 * @memberOf next2d.display
 * @extends  DisplayObject
 */
export class ShapeBatch extends DisplayObject
{
    /**
     * @description ShapeBatch の機能を所持しているかを返却
     *              Returns whether the display object has ShapeBatch functionality.
     *
     * @type {boolean}
     * @readonly
     * @public
     */
    public readonly isShapeBatch: boolean;

    /**
     * @description 画像の元の一覧
     *              The list of sources
     *
     * @type {IShapeBatchSource[]}
     * @readonly
     * @public
     */
    public readonly $sources: IShapeBatchSource[];

    /**
     * @description 画像の数
     *              The number of images
     *
     * @type {number}
     * @public
     */
    public $count: number;

    /**
     * @description 画像ごとの行列 (a, b, c, d, tx, ty を 6 つずつ)
     *              The matrix of each image (a, b, c, d, tx, ty, six values each)
     *
     * @type {Float32Array}
     * @public
     */
    public $matrices: Float32Array;

    /**
     * @description 画像ごとの元の番号
     *              The source index of each image
     *
     * @type {Int32Array}
     * @public
     */
    public $sourceIndexes: Int32Array;

    /**
     * @description 画像ごとの表示の有無 (1 なら表示)
     *              Whether each image is visible (1 when visible)
     *
     * @type {Uint8Array}
     * @public
     */
    public $visibles: Uint8Array;

    /**
     * @description 前の回の描画データ (止まっているあいだ使い回す)
     *              The render data of the previous pass (reused while nothing moves)
     *
     * @type {Float32Array | null}
     * @public
     */
    public $renderRecord: Float32Array | null;

    /**
     * @description $renderRecord の使う長さ
     *              The used length of $renderRecord
     *
     * @type {number}
     * @public
     */
    public $renderRecordLength: number;

    /**
     * @description $renderRecord を作ったときの入力 (行列 6・色 8・画面の幅と高さ・画面の拡大率)
     *              The inputs when $renderRecord was made (matrix 6, colour 8, renderer size, renderer scale)
     *
     * @type {Float32Array}
     * @public
     */
    public readonly $renderRecordInput: Float32Array;

    /**
     * @description $renderRecord が使えるか
     *              Whether $renderRecord can be used
     *
     * @type {boolean}
     * @public
     */
    public $renderRecordValid: boolean;

    /**
     * @description $renderRecord の中でキャッシュを使っている画像の元
     *              The sources whose caches $renderRecord uses
     *
     * @type {IShapeBatchSource[]}
     * @public
     */
    public readonly $renderRecordSources: IShapeBatchSource[];

    /**
     * @constructor
     * @public
     */
    constructor ()
    {
        super();

        this.isShapeBatch   = true;
        this.$sources       = [];
        this.$count         = 0;
        this.$matrices      = new Float32Array(48);
        this.$sourceIndexes = new Int32Array(8);
        this.$visibles      = new Uint8Array(8);

        this.$renderRecord        = null;
        this.$renderRecordLength  = 0;
        this.$renderRecordInput   = new Float32Array(17);
        this.$renderRecordValid   = false;
        this.$renderRecordSources = [];
    }

    /**
     * @description 画像の数を返します
     *              Returns the number of images
     *
     * @member {number}
     * @readonly
     * @public
     */
    get numInstances (): number
    {
        return this.$count;
    }

    /**
     * @description 画像ごとの行列 (a, b, c, d, tx, ty を 6 つずつ) を返します。
     *              まとめて書き換えたあとは invalidate を呼んでください。
     *              Returns the matrices of the images (a, b, c, d, tx, ty, six values each).
     *              Call invalidate after writing to it directly.
     *
     * @member {Float32Array}
     * @readonly
     * @public
     */
    get matrices (): Float32Array
    {
        return this.$matrices;
    }

    /**
     * @description 画像の元を足し、その番号を返します。
     *              resolution は、描画命令の座標 1 に対して何ピクセルでラスタライズするかです
     *              (画面の拡大率 rendererScale はこれに掛かります)。
     *              Adds a source and returns its index. resolution is the number of pixels per unit of
     *              the drawing commands when rasterizing (the renderer scale is multiplied on top).
     *
     * @param  {Graphics} graphics
     * @param  {number}   [resolution_x=1]
     * @param  {number}   [resolution_y=resolution_x]
     * @return {number}
     * @method
     * @public
     */
    addSource (graphics: Graphics, resolution_x: number = 1, resolution_y: number = resolution_x): number
    {
        this.$sources.push({
            "graphics": graphics,
            "bitmap": null,
            "resolutionX": resolution_x,
            "resolutionY": resolution_y,
            "owner": { "instanceId": $getInstanceId() },
            "buffer": null,
            "uniqueKey": "",
            "cacheKey": 0,
            "$cacheKeyString": "",
            "$cache": null,
            "keyScaleX": NaN,
            "keyScaleY": NaN,
            "keyAlpha": NaN,
            "usedTick": -1
        });
        this.invalidate();
        return this.$sources.length - 1;
    }

    /**
     * @description RGBA の画素 (幅 × 高さ × 4 バイト) を画像の元として足し、その番号を返します。
     *              画素の座標 1 が、画像の行列で変換する前の 1 になります (Shape.setBitmapBuffer と同じ)。
     *              同じ配列を渡した元どうしは、描画側の画像を共有します。
     *              Adds RGBA pixels (width × height × 4 bytes) as a source and returns its index.
     *              One pixel is one unit before the image's matrix (the same as Shape.setBitmapBuffer).
     *              Sources given the same array share the renderer's image.
     *
     * @param  {number}     width
     * @param  {number}     height
     * @param  {Uint8Array} pixels
     * @return {number}
     * @method
     * @public
     */
    addBitmapSource (width: number, height: number, pixels: Uint8Array): number
    {
        const graphics = new Graphics();
        this.$sources.push({
            "graphics": graphics,
            "bitmap": null,
            "resolutionX": 1,
            "resolutionY": 1,
            "owner": { "instanceId": $getInstanceId() },
            "buffer": null,
            "uniqueKey": "",
            "cacheKey": 0,
            "$cacheKeyString": "0",
            "$cache": null,
            "keyScaleX": NaN,
            "keyScaleY": NaN,
            "keyAlpha": NaN,
            "usedTick": -1
        });
        const index = this.$sources.length - 1;
        this.setSourceBitmap(index, width, height, pixels);
        return index;
    }

    /**
     * @description 画素の元の画素を差し替えます。前の画像のキャッシュを手放します。
     *              Replaces the pixels of a pixel source. Releases the cache of the previous image.
     *
     * @param  {number}     index
     * @param  {number}     width
     * @param  {number}     height
     * @param  {Uint8Array} pixels
     * @return {void}
     * @method
     * @public
     */
    setSourceBitmap (index: number, width: number, height: number, pixels: Uint8Array): void
    {
        const source = this.$sources[index];
        if (!source) {
            return ;
        }
        $cacheIdRegistry.release(source.owner);
        source.bitmap    = pixels;
        source.uniqueKey = "";
        source.$cache    = null;
        const graphics = source.graphics;
        graphics.xMin = 0;
        graphics.yMin = 0;
        graphics.xMax = width;
        graphics.yMax = height;
        this.invalidate();
    }

    /**
     * @description 画像に使う画像の元を変えます
     *              Changes the source an image uses
     *
     * @param  {number} index
     * @param  {number} source_index
     * @return {void}
     * @method
     * @public
     */
    setSourceIndex (index: number, source_index: number): void
    {
        if (index < 0 || index >= this.$count || this.$sourceIndexes[index] === source_index) {
            return ;
        }
        this.$sourceIndexes[index] = source_index;
        this.invalidate();
    }

    /**
     * @description 画像の元のラスタライズする倍率を変えます
     *              Changes the rasterization scale of a source
     *
     * @param  {number} index
     * @param  {number} resolution_x
     * @param  {number} [resolution_y=resolution_x]
     * @return {void}
     * @method
     * @public
     */
    setSourceResolution (index: number, resolution_x: number, resolution_y: number = resolution_x): void
    {
        const source = this.$sources[index];
        if (!source || source.resolutionX === resolution_x && source.resolutionY === resolution_y) {
            return ;
        }
        source.resolutionX = resolution_x;
        source.resolutionY = resolution_y;
        this.invalidate();
    }

    /**
     * @description 画像の元の描画命令を書き換えたあとに呼びます。古いキャッシュを手放します。
     *              Call after changing the drawing commands of a source. Releases the old cache.
     *
     * @param  {number} index
     * @return {void}
     * @method
     * @public
     */
    invalidateSource (index: number): void
    {
        const source = this.$sources[index];
        if (!source) {
            return ;
        }
        $cacheIdRegistry.release(source.owner);
        source.buffer    = null;
        source.uniqueKey = "";
        source.$cache    = null;
        this.invalidate();
    }

    /**
     * @description 画像の元と画像をすべて取り除き、キャッシュを手放します
     *              Removes all sources and images, and releases their caches
     *
     * @return {void}
     * @method
     * @public
     */
    clear (): void
    {
        const sources = this.$sources;
        for (let idx = 0; idx < sources.length; ++idx) {
            $cacheIdRegistry.release(sources[idx].owner);
        }
        sources.length = 0;
        this.$renderRecordSources.length = 0;
        this.$count = 0;
        this.invalidate();
    }

    /**
     * @description 画像を足し、その番号を返します。行列は単位行列、表示する状態で始まります。
     *              Adds an image and returns its index. It starts with the identity matrix, visible.
     *
     * @param  {number} source_index
     * @return {number}
     * @method
     * @public
     */
    addInstance (source_index: number): number
    {
        const index = this.$count;
        if (index === this.$visibles.length) {
            const capacity = index * 2;
            const matrices = new Float32Array(capacity * 6);
            matrices.set(this.$matrices);
            const sourceIndexes = new Int32Array(capacity);
            sourceIndexes.set(this.$sourceIndexes);
            const visibles = new Uint8Array(capacity);
            visibles.set(this.$visibles);
            this.$matrices      = matrices;
            this.$sourceIndexes = sourceIndexes;
            this.$visibles      = visibles;
        }

        const offset = index * 6;
        this.$matrices[offset    ] = 1;
        this.$matrices[offset + 1] = 0;
        this.$matrices[offset + 2] = 0;
        this.$matrices[offset + 3] = 1;
        this.$matrices[offset + 4] = 0;
        this.$matrices[offset + 5] = 0;
        this.$sourceIndexes[index] = source_index;
        this.$visibles[index]      = 1;
        this.$count = index + 1;
        this.invalidate();
        return index;
    }

    /**
     * @description 画像の行列を設定します
     *              Sets the matrix of an image
     *
     * @param  {number} index
     * @param  {number} a
     * @param  {number} b
     * @param  {number} c
     * @param  {number} d
     * @param  {number} tx
     * @param  {number} ty
     * @return {void}
     * @method
     * @public
     */
    setMatrix (
        index: number,
        a: number, b: number, c: number, d: number,
        tx: number, ty: number
    ): void {
        if (index < 0 || index >= this.$count) {
            return ;
        }
        const matrices = this.$matrices;
        const offset = index * 6;
        matrices[offset    ] = a;
        matrices[offset + 1] = b;
        matrices[offset + 2] = c;
        matrices[offset + 3] = d;
        matrices[offset + 4] = tx;
        matrices[offset + 5] = ty;
        this.invalidate();
    }

    /**
     * @description 画像の表示の有無を設定します
     *              Sets whether an image is visible
     *
     * @param  {number}  index
     * @param  {boolean} visible
     * @return {void}
     * @method
     * @public
     */
    setVisible (index: number, visible: boolean): void
    {
        if (index < 0 || index >= this.$count) {
            return ;
        }
        const value = visible ? 1 : 0;
        if (this.$visibles[index] === value) {
            return ;
        }
        this.$visibles[index] = value;
        this.invalidate();
    }

    /**
     * @description 画像の行列・表示の有無を直接書き換えたあとに呼び、変わったことを伝えます
     *              Call after writing the matrices or visibility directly, to signal the change
     *
     * @return {void}
     * @method
     * @public
     */
    invalidate (): void
    {
        this.$renderRecordValid = false;
        displayObjectApplyChangesService(this);
    }
}
