import type { IAjaxOption } from "./interface/IAjaxOption";
import type { ISprite } from "./interface/ISprite";
import type { IDisplayObject } from "./interface/IDisplayObject";
import type { IURLRequestHeader } from "./interface/IURLRequestHeader";
import type { IFilterArray } from "./interface/IFilterArray";
import type { DisplayObject } from "./DisplayObject";
import type { LoaderInfo } from "./LoaderInfo";
import type { Graphics } from "./Graphics";
import type { MovieClip } from "./MovieClip";
import type { IRenderCacheHolder } from "./interface/IRenderCacheHolder";
import { Point } from "@next2d/geom";
import { renderQueue } from "@next2d/render-queue";

/**
 * @description 現在のマウスの座標情報
 *              Current mouse coordinate information
 *
 * @type {Point}
 * @private
 */
export const $pointer: Point = new Point();

/**
 * @type {number}
 * @const
 */
export const $RENDERER_CONTAINER_TYPE: number = 0x00;

/**
 * @description 描画データを作った回数。変更の印は、この回数ごとに付け直す。
 *              描画の途中で読み飛ばした表示物には、前の回の印が残る。印の回数を見て、残った印で上への伝搬を止めない。
 *              The number of times the render queue was generated. A change mark is stamped with this count,
 *              so a mark left on a skipped object from an earlier pass does not stop the upward propagation.
 *
 * @type {object}
 * @private
 */
export const $changeFrame: { "value": number } = { "value": 0 };

/**
 * @description 描画データの使い回しの状態。
 *              block: 使い回せないもの（動画、作り直した Shape や文字、フィルターつきの入れ物など）を作るたびに増える。
 *                     入れ物は、自分の中を作るあいだにこれが増えなければ、中身ごと描画データを覚えてよい。
 *              reused: 直前に作った入れ物が、覚えた描画データを写したか。
 *              hitShapes: 作った描画データに含まれる、描画キャッシュを使う Shape と文字の一覧。
 *                         入れ物が写すときに、キャッシュが残っているかを調べるために覚える。
 *              assigned: Matrix か ColorTransform を外から渡されたものの一覧。写す前に値を比べるために覚える。
 *              id: 最後に付けた番号。覚え直すたびに新しい番号にするので、番号が同じなら描画データも同じ。
 *
 *              The state of render record reuse.
 *              block: incremented whenever something that cannot be reused (video, a regenerated Shape or text,
 *                     a container with filters and so on) is generated. A container may store the record of its
 *                     whole subtree only when this did not grow while its children were generated.
 *              reused: whether the container just generated copied its stored record.
 *              hitShapes: the Shapes and texts using a render cache in the generated records, kept so that a container
 *                         can check their caches remain before copying.
 *              assigned: the objects given a Matrix or ColorTransform from outside, whose values are compared
 *                        before copying.
 *              id: the last id given. A new one is given whenever a record is stored, so the same id means the same record.
 *
 * @type {object}
 * @private
 */
export const $renderRecordState: { "block": number; "reused": boolean; "hitShapes": IRenderCacheHolder[]; "assigned": DisplayObject[]; "id": number } = {
    "block": 0,
    "reused": false,
    "hitShapes": [],
    "assigned": [],
    "id": 0
};

/**
 * @description 入力が変わったものは、この回数のあいだ描画データを覚え直しません（動き続けるものに手間をかけないため）。
 *              The number of generations to wait before storing a record again after the inputs changed,
 *              so that moving objects do not pay for it every time.
 *
 * @type {number}
 * @const
 */
export const $RENDER_RECORD_BACKOFF: number = 7;

/**
 * @type {number}
 * @const
 */
export const $RENDERER_SHAPE_TYPE: number = 0x01;

/**
 * @type {number}
 * @const
 */
export const $RENDERER_TEXT_TYPE: number = 0x02;

/**
 * @type {number}
 * @const
 */
export const $RENDERER_VIDEO_TYPE: number = 0x03;

/**
 * @description 中身が前と同じ入れ物。後ろに番号と長さ、入れ物の描画データが続く
 *              A container with the same content as before, followed by its id, length and render record
 *
 * @type {number}
 * @const
 */
export const $RENDERER_RECORD_TYPE: number = 0x04;

/**
 * @description この要素数より短い入れ物には番号を付けない (覚える手間のほうが大きいため)
 *              Containers with shorter data get no id, as keeping them costs more than it saves
 *
 * @type {number}
 * @const
 */
export const $RENDER_RECORD_ID_MIN_LENGTH: number = 256;

/**
 * @description 描画データに付ける番号の上限。Float32 で正確に表せる整数の範囲
 *              Upper limit of the ids, within the integers a Float32 represents exactly
 *
 * @type {number}
 * @const
 */
export const $RENDER_RECORD_ID_LIMIT: number = 0x1000000;

/**
 * @typs {Float32Array}
 * @const
 */
export const $MATRIX_ARRAY_IDENTITY = new Float32Array([1, 0, 0, 1, 0, 0]);

/**
 * @type {number}
 */
let instanceId: number = 0;

/**
 * @description インスタンスユニークIDを返却
 *              Returns the instance unique ID
 *
 * @return {number}
 * @method
 * @public
 */
export const $getInstanceId = (): number =>
{
    return instanceId++;
};

/**
 * @description 使用済みになったArrayのプール配列
 *              Pool array of used Array.
 *
 * @type {array[]}
 * @const
 * @private
 */
const $arrays: any[] = [];

/**
 * @description 使用済みになったBoundsのArrayのプール配列
 *              Pool array of used Bounds Array.
 *
 * @type {Float32Array[]}
 * @const
 * @private
 */
const $boundsArrays: Float32Array[] = [];

/**
 * @description 使用済みになったFloat32Arrayをプール、サイズは6固定
 *              Pool used Float32Array, size fixed at 6.
 *
 * @type {Float32Array[]}
 * @const
 * @private
 */
const $float32Array6: Float32Array[] = [];

/**
 * @description 使用済みになったFloat32Arrayをプール、サイズは8固定
 *              Pool used Float32Array, size fixed at 8.
 *
 * @type {Float32Array[]}
 * @const
 * @private
 */
const $float32Array8: Float32Array[] = [];

/**
 * @description プールされたFloat32Arrayがあればプールから。なければ新規作成して返却、サイズは6固定
 *              If there is a pooled Float32Array, it is taken from the pool.
 *              If not, create a new one and return it. Size is fixed at 6.
 *
 * @param  {number} [f0=0]
 * @param  {number} [f0=0]
 * @param  {number} [f1=0]
 * @param  {number} [f2=0]
 * @param  {number} [f3=0]
 * @param  {number} [f4=0]
 * @param  {number} [f5=0]
 * @return {Float32Array}
 * @method
 * @protected
 */
export const $getFloat32Array6 = (
    f0: number = 0, f1: number = 0,
    f2: number = 0, f3: number = 0,
    f4: number = 0, f5: number = 0
): Float32Array => {

    const array: Float32Array = $float32Array6.pop() || new Float32Array(6);

    array[0] = f0;
    array[1] = f1;
    array[2] = f2;
    array[3] = f3;
    array[4] = f4;
    array[5] = f5;

    return array;
};

/**
 * @description 使用済みになったFloat32Arrayをプール
 *              Pool used Float32Array.
 *
 * @param  {Float32Array} array
 * @return {void}
 * @method
 * @protected
 */
export const $poolFloat32Array6 = (array: Float32Array): void =>
{
    $float32Array6.push(array);
};

/**
 * @description プールされたFloat32Arrayがあればプールから。なければ新規作成して返却、サイズは8固定
 *              If there is a pooled Float32Array, it is taken from the pool.
 *              If not, create a new one and return it. Size is fixed at 8.
 *
 * @param  {number} [f0=0]
 * @param  {number} [f1=0]
 * @param  {number} [f2=0]
 * @param  {number} [f3=0]
 * @param  {number} [f4=0]
 * @param  {number} [f5=0]
 * @param  {number} [f6=0]
 * @param  {number} [f7=0]
 * @return {Float32Array}
 * @method
 * @protected
 */
export const $getFloat32Array8 = (
    f0: number = 1, f1: number = 1,
    f2: number = 1, f3: number = 1,
    f4: number = 0, f5: number = 0,
    f6: number = 0, f7: number = 0
): Float32Array => {

    const array: Float32Array = $float32Array8.pop() || new Float32Array(8);

    array[0] = f0;
    array[1] = f1;
    array[2] = f2;
    array[3] = f3;
    array[4] = f4;
    array[5] = f5;
    array[6] = f6;
    array[7] = f7;

    return array;
};

/**
 * @description 使用済みになったFloat32Arrayをプール
 *              Pool used Float32Array.
 *
 * @param  {Float32Array} array
 * @return {void}
 * @method
 * @protected
 */
export const $poolFloat32Array8 = (array: Float32Array): void =>
{
    $float32Array8.push(array);
};

/**
 * @type {Map}
 * @private
 */
const $maps: Map<any, any>[] = [];

/**
 * @description プールされたMapがあればプールから、なければ新規作成して返却
 *              If there is a pooled Map, return it from the pool,
 *              otherwise create a new one and return it.
 *
 * @return {Map}
 * @method
 * @protected
 */
export const $getMap = (): Map<any, any> =>
{
    return $maps.pop() || new Map();
};

/**
 * @description 使用済みになったMapをプール
 *              Pool used Map.
 *
 * @param  {Map} map
 * @return {void}
 * @method
 * @protected
 */
export const $poolMap = (map: Map<any, any>): void =>
{
    map.clear();
    $maps.push(map);
};

/**
 * @description プールされたArrayがあればプールから、なければ新規作成して返却
 *              If there is a pooled Array, return it from the pool,
 *              otherwise create a new one and return it.
 *
 * @param  {array} args
 * @return {array}
 * @method
 * @protected
 */
export const $getArray = (...args: any[]): any[] =>
{
    const array: any[] = $arrays.pop() || [];
    if (args.length) {
        array.push(...args);
    }
    return array;
};

/**
 * @description 使用済みになったArrayをプール
 *              Pool used Array.
 *
 * @param  {array} array
 * @return {void}
 * @method
 * @protected
 */
export const $poolArray = (array: any[]): void =>
{
    if (array.length) {
        array.length = 0;
    }

    $arrays.push(array);
};

/**
 * @description プールされたArrayがあればプールから、なければ新規作成して返却
 *              If there is a pooled Array, return it from the pool,
 *              otherwise create a new one and return it.
 *
 * @param  {number} x_min
 * @param  {number} y_min
 * @param  {number} x_max
 * @param  {number} y_max
 * @return {number[]}
 * @method
 * @protected
 */
export const $getBoundsArray = (
    x_min: number, y_min: number,
    x_max: number, y_max: number
): Float32Array => {

    const array = $boundsArrays.length
        ? $boundsArrays.pop() as unknown as Float32Array
        : new Float32Array(4);

    array[0] = x_min;
    array[1] = y_min;
    array[2] = x_max;
    array[3] = y_max;

    return array;
};

/**
 * @description 使用済みになったBoundsのArrayをプール
 *              Pool used Bounds Array.
 *
 * @param {Float32Array} array
 * @method
 * @protected
 */
export const $poolBoundsArray = (array: Float32Array): void =>
{
    $boundsArrays.push(array);
};

/**
 * @description 直近の $prepareFilterBuffers 実行でフィルターの更新があったかどうか
 *              Whether any filter was updated in the last $prepareFilterBuffers call.
 *
 * @type {boolean}
 * @private
 */
let $filterUpdated: boolean = false;

/**
 * @description 直近の $prepareFilterBuffers 実行でフィルターの更新があったかどうかを返す
 *              Returns whether any filter was updated in the last $prepareFilterBuffers call.
 *
 * @return {boolean}
 * @method
 * @protected
 */
export const $getFilterUpdated = (): boolean => $filterUpdated;

/**
 * @description フィルターのシリアライズ結果($buffer)を$updated連動で最新化し、
 *              適用可能なフィルターのバウンディングボックスと合計パラメータ数を算出。
 *              Refresh each filter's serialized $buffer (invalidated by $updated),
 *              collect bounds of applicable filters and return the total parameter count.
 *              更新の有無は、その表示物が前回送った $buffer と比べて決める。フィルターは複数の表示物で
 *              共有でき、$updated は最初に処理した表示物が下ろすので、それだけでは残りに伝わらない。
 *              Whether anything changed is decided against the $buffers the display object sent last time.
 *              A filter can be shared, and $updated is cleared by the first object that handles it.
 *
 * @param  {array} filters
 * @param  {Float32Array} bounds
 * @param  {DisplayObject} owner
 * @return {number}
 * @method
 * @protected
 */
export const $prepareFilterBuffers = (
    filters: IFilterArray,
    bounds: Float32Array,
    owner: DisplayObject
): number => {

    const sent = owner.$sentFilterBuffers;
    $filterUpdated = !sent;

    let count  = 0;
    let length = 0;
    for (let idx = 0; idx < filters.length; idx++) {

        const filter = filters[idx];
        if (!filter || !filter.canApplyFilter()) {
            continue;
        }

        // フィルターが更新されたかをチェック
        if (filter.$updated) {
            filter.$buffer = null;
        }
        filter.$updated = false;

        filter.getBounds(bounds);

        if (!filter.$buffer) {
            filter.$buffer = filter.toNumberArray();
        }

        if (sent && sent[count] !== filter.$buffer) {
            $filterUpdated = true;
        }
        ++count;

        length += filter.$buffer.length;
    }

    if (sent && sent.length !== count) {
        $filterUpdated = true;
    }

    return length;
};

/**
 * @description $prepareFilterBuffers で最新化した各フィルターの$bufferをrenderQueueへ書き込む
 *              Write each filter's $buffer (refreshed by $prepareFilterBuffers) to the renderQueue.
 *
 * @param  {array} filters
 * @param  {DisplayObject} [owner] 渡すと、送った内容を次回の更新の判定のために覚える
 * @return {void}
 * @method
 * @protected
 */
export const $pushFilterBuffers = (filters: IFilterArray, owner?: DisplayObject): void =>
{
    let sent: Float32Array[] | null = null;
    if (owner) {
        sent = owner.$sentFilterBuffers || (owner.$sentFilterBuffers = []);
        sent.length = 0;
    }

    for (let idx = 0; idx < filters.length; idx++) {

        const filter = filters[idx];
        if (!filter || !filter.canApplyFilter() || !filter.$buffer) {
            continue;
        }

        renderQueue.set(filter.$buffer);
        if (sent) {
            sent.push(filter.$buffer);
        }
    }
};

/**
 * @param  {object} option
 * @return {void}
 * @method
 * @public
 */
export const $ajax = (option: IAjaxOption): void =>
{
    // get or post
    let postData: string | null = null;
    switch (option.method.toUpperCase()) {

        case "GET":
            if (option.data) {
                const urls = option.url.split("?");

                urls[1] = urls.length === 1
                    ? option.data.toString()
                    : `${urls[1]}&${option.data.toString()}`;

                option.url = urls.join("?");
            }
            break;

        case "PUT":
        case "POST":
            if (option.data) {
                postData = option.data.toString();
            }
            break;

        default:
            break;

    }

    // start
    const xmlHttpRequest = new XMLHttpRequest();

    // init
    xmlHttpRequest.open(option.method, option.url, true);

    // set mimeType
    xmlHttpRequest.responseType = option.format;

    // use cookie
    xmlHttpRequest.withCredentials = option.withCredentials;

    // add event
    if (option.event) {
        const keys: string[] = Object.keys(option.event);
        for (let idx = 0; idx < keys.length; ++idx) {

            const name: string = keys[idx];

            // @ts-ignore
            xmlHttpRequest.addEventListener(name, option.event[name]);
        }
    }

    // set request header
    for (let idx: number = 0; idx < option.headers.length; ++idx) {
        const header = option.headers[idx];
        if (!header) {
            continue;
        }
        xmlHttpRequest.setRequestHeader(header.name, header.value);
    }

    xmlHttpRequest.send(postData);
};

/**
 * @description ヘッダー文字列を配列に変換
 *              Convert header string to array
 *
 * @param  {string} header
 * @return {array}
 * @method
 * @public
 */
export const $headerStringToArray = (header: string): IURLRequestHeader[] =>
{
    const results = $getArray();
    if (header) {

        const headers = header.trim().split("\n");
        for (let idx = 0; idx < headers.length; ++idx) {

            const values = headers[idx].split(":");

            results.push({
                "name": values[0].trim(),
                "value": values[1].trim()
            });

        }

    }
    return results;
};

/**
 * @description 親子関係のマップデータ
 *              Parent-child relationship map data
 *
 * @type {Map}
 * @protected
 */
export const $loaderInfoMap: WeakMap<IDisplayObject<any>, LoaderInfo> = new WeakMap();

/**
 * @description 子孫のrootへのマップデータ
 *              Map data to the root of descendants
 *
 * @type {Map}
 * @protected
 */
export const $rootMap: WeakMap<IDisplayObject<any>, IDisplayObject<any>> = new WeakMap();

/**
 * @description Stageに追加したかどうかのマップデータ
 *              Map data of whether it was added to the Stage
 *
 * @type {Map}
 * @protected
 */
export const $stageAssignedMap: Set<IDisplayObject<any>> = new Set();

/**
 * @description GraphicsとDisplayObjectのマップデータ
 *              Map data of Graphics and DisplayObject
 *
 * @type {Map}
 * @protected
 */
export const $graphicMap: WeakMap<Graphics, IDisplayObject<any>> = new WeakMap();

const canvas = document.createElement("canvas");
canvas.width = canvas.height = 1;

/**
 * @type {CanvasRenderingContext2D}
 * @protected
 */
export const $colorContext: CanvasRenderingContext2D = canvas.getContext("2d") as CanvasRenderingContext2D;

/**
 * @description カラー文字列を数値に変換
 *              Convert color string to number
 * @param  {string} value
 * @return {number}
 * @method
 * @protected
 */
export const $convertColorStringToNumber = (value: string): number =>
{
    if (!$colorContext) {
        return 0;
    }

    $colorContext.fillStyle = value;
    return +`0x${$colorContext.fillStyle.slice(1)}`;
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
 * @description フレームアクションの発生したMovieClipを格納する配列
 *              Array to store MovieClip where frame actions occurred
 *
 * @type {array}
 * @protected
 */
export const $actions: MovieClip[] = [];

/**
 * @description フレームで実行するサウンドを格納する配列
 *              Array to store sounds to be played on the frame
 *
 * @type {array}
 * @protected
 */
export const $sounds: MovieClip[] = [];

/**
 * @description グローバル変数を格納するMap
 *              Map to store global variables
 *
 * @type {Map}
 * @protected
 */
export const $variables: Map<any, any> = new Map();

/**
 * @description ドラッグ中のDisplayObject
 *              DisplayObject being dragged
 *
 * @type {ISprite}
 * @private
 */
let $draggingDisplayObject: ISprite<any> | null = null;

/**
 * @description ドラッグ中のDisplayObjectを設定
 *              Set the DisplayObject being dragged
 *
 * @param  {ISprite} display_object
 * @return {void}
 * @method
 * @protected
 */
export const $setDraggingDisplayObject = (display_object: ISprite<any> | null): void =>
{
    $draggingDisplayObject = display_object;
};

/**
 * @description ドラッグ中のDisplayObjectを返却
 *              Returns the DisplayObject being dragged
 *
 * @return {ISprite}
 * @method
 * @protected
 */
export const $getDraggingDisplayObject = (): ISprite<any> | null =>
{
    return $draggingDisplayObject;
};