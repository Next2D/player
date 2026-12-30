import { execute as cacheStoreResetService } from "./CacheStore/service/CacheStoreResetService";
import { execute as cacheStoreDestroyService } from "./CacheStore/service/CacheStoreDestroyService";
import { execute as cacheStoreRemoveService } from "./CacheStore/service/CacheStoreRemoveService";
import { execute as cacheStoreRemoveByIdService } from "./CacheStore/service/CacheStoreRemoveByIdService";
import { execute as cacheStoreGetService } from "./CacheStore/service/CacheStoreGetService";
import { execute as cacheStoreSetService } from "./CacheStore/service/CacheStoreSetService";
import { execute as cacheStoreHasService } from "./CacheStore/service/CacheStoreHasService";
import { execute as cacheStoreGenerateKeysService } from "./CacheStore/service/CacheStoreGenerateKeysService";
import { execute as cacheStoreGenerateFilterKeysService } from "./CacheStore/service/CacheStoreGenerateFilterKeysService";
import { execute as cacheStoreRemoveTimerService } from "./CacheStore/service/CacheStoreRemoveTimerService";
import { execute as cacheStoreRemoveTimerScheduledCacheService } from "./CacheStore/service/CacheStoreRemoveTimerScheduledCacheService";
import { execute as cacheStoreCancelRemoveTimerService } from "./CacheStore/service/CacheStoreCancelRemoveTimerService";
import { execute as cacheStoreEvictOverLimitService } from "./CacheStore/service/CacheStoreEvictOverLimitService";

/**
 * @description キャッシュ管理クラス
 *              Cache management class
 *
 * @class
 * @private
 */
export class CacheStore
{
    /**
     * @description キャッシュプール
     *              Cache pool
     *
     * @type {HTMLCanvasElement[]}
     * @private
     */
    private readonly _$pool: HTMLCanvasElement[];

    /**
     * @description キャッシュストア
     *              Cache store
     *
     * @type {Map<string, any>}
     * @private
     */
    private readonly _$store: Map<string, any>;

    /**
     * @description キャッシュトラッシュ
     *              Cache trash
     *
     * @type {Map<string, any>}
     * @private
     */
    private readonly _$trash: Map<string, any>;

    /**
     * @description キャッシュ削除用のタイマーID
     *              Timer ID for cache deletion
     *
     * @type {number | null}
     * @public
     */
    public $timerId: number | null;

    /**
     * @description キャッシュタイマーの削除フラグ
     *              Deletion flag of cache timer
     *
     * @type {boolean}
     * @default false
     * @public
     */
    public $removeCache: boolean;

    /**
     * @description キャッシュ削除用のIDリスト
     *              ID list for cache deletion
     *
     * @type {number[]}
     * @public
     */
    public readonly $removeIds: number[];

    /**
     * @description キャッシュストアの最大エントリ数(LRU)。0は無制限(デフォルト・従来挙動)。
     *              上限はメインスレッド側でのみ設定し、evictしたIDは$removeIds経由で
     *              worker側のGPUリソース(アトラスノード等)も解放される。
     *              Maximum number of cache entries (LRU). 0 means unlimited
     *              (default, legacy behavior). Set only on the main thread;
     *              evicted IDs are propagated to the worker via $removeIds so
     *              GPU resources (atlas nodes etc.) are released as well.
     *
     * @type {number}
     * @default 0
     * @public
     */
    public $maxStoreSize: number;

    /**
     * @description エントリ数がLRU上限($maxStoreSize)を超えているかどうか。
     *              毎フレーム参照されるため、関数を介さず直接参照する。
     *              trueのとき、描画情報をworkerに送ったあとで evictOverLimit() を呼ぶ。
     *              Whether the number of entries exceeds the LRU limit ($maxStoreSize).
     *              Read directly (not through a function) because it is checked every frame.
     *              When true, call evictOverLimit() after posting the render queue.
     *
     * @type {boolean}
     * @default false
     * @public
     */
    public $overLimit: boolean;

    /**
     * @constructor
     */
    constructor ()
    {
        this._$pool       = [];
        this._$store      = new Map();
        this._$trash      = new Map();
        this.$timerId     = null;
        this.$removeIds   = [];
        this.$removeCache = false;
        this.$maxStoreSize = 0;
        this.$overLimit    = false;
    }

    /**
     * @description 登録された全てのキャッシュをリセット・破棄する
     *              Reset and destroy all registered caches
     *
     * @return {void}
     * @method
     * @public
     */
    reset (): void
    {
        cacheStoreResetService(this, this._$store, this._$trash);
    }

    /**
     * @description 指定のオブジェクトを破棄する
     *              Destroy the specified object
     *
     * @param  {object} [object=null]
     * @return {void}
     * @method
     * @public
     */
    destroy (object: any = null): void
    {
        cacheStoreDestroyService(this._$pool, object);
    }

    /**
     * @description HTMLCanvasElementを返却
     *              Returns HTMLCanvasElement
     *
     * @return {HTMLCanvasElement}
     * @method
     * @public
     */
    getCanvas (): HTMLCanvasElement
    {
        return this._$pool.pop() || document.createElement("canvas");
    }

    /**
     * @description HTMLCanvasElementを再利用する為に、内部配列にプール
     *              Pool in an internal array to reuse HTMLCanvasElement
     *
     * @param   {string} id
     * @param   {string} type
     * @returns {void}
     * @method
     * @public
     */
    remove (id: string, type: string): void
    {
        cacheStoreRemoveService(this._$store, id, type);
    }

    /**
     * @description 指定IDのキャッシュを削除タイマーに登録
     *              Register the cache for the specified ID in the delete timer
     *
     * @param   {string} id
     * @returns {void}
     * @method
     * @public
     */
    removeTimer (id: string): void
    {
        cacheStoreRemoveTimerService(this, this._$store, this._$trash, id);
    }

    /**
     * @description 指定IDの削除タイマー登録を取り消す（再利用時に呼ぶ）
     *              Cancel the deletion timer registration for the specified ID (call on reuse)
     *
     * @param   {string} id
     * @returns {void}
     * @method
     * @public
     */
    cancelRemoveTimer (id: string): void
    {
        cacheStoreCancelRemoveTimerService(this._$store, this._$trash, id);
    }

    /**
     * @description タイマーでセットされた削除フラグを持つIDをキャッシュストアから削除する
     *              Remove the ID with the deletion flag set by the timer from the cache store
     *
     * @returns {void}
     * @method
     * @public
     */
    removeTimerScheduledCache () : void
    {
        cacheStoreRemoveTimerScheduledCacheService(this, this._$trash);
    }

    /**
     * @description LRU上限を超えた分のキャッシュを、参照が古い順に削除する。
     *              描画情報をworkerに送ったあとに呼ぶこと。
     *              Removes caches beyond the LRU limit, least recently used first.
     *              Call this after the render queue has been posted to the worker.
     *
     * @returns {void}
     * @method
     * @public
     */
    evictOverLimit () : void
    {
        cacheStoreEvictOverLimitService(this, this._$store);
    }

    /**
     * @description 保存しているすべての値を順に渡す (参照した順序の記録は変えない)
     *              Passes every stored value in turn (the usage order is left as it is)
     *
     * @param   {function} callback
     * @returns {void}
     * @method
     * @public
     */
    forEach (callback: (value: any) => void): void
    {
        for (const data of this._$store.values()) {
            for (const value of data.values()) {
                callback(value);
            }
        }
    }

    /**
     * @description 指定IDのキャッシュを削除する
     *              Delete the cache for the specified ID
     *
     * @param   {string} id
     * @returns {void}
     * @method
     * @public
     */
    removeById (id: string): void
    {
        cacheStoreRemoveByIdService(this, this._$store, id);
    }

    /**
     * @description 指定IDのキャッシュデータを返却
     *              Returns the cache data for the specified ID
     *
     * @param  {string} id
     * @return {Map<string, any>}
     * @method
     * @public
     */
    /**
     * @description 指定IDのキャッシュを、削除待ちのものも含めて消します (Worker へは送りません)
     *              Removes the cache of the ID, including one waiting for removal (nothing is sent to the worker)
     *
     * @param  {string} id
     * @return {void}
     * @method
     * @public
     */
    forget (id: string): void
    {
        this._$trash.delete(id);
        cacheStoreRemoveByIdService(this, this._$store, id);
    }

    getById (id: string): Map<string, any>
    {
        const data = this._$store.get(id);

        // LRU: 上限が設定されている場合、参照したIDを最新に更新する
        if (data && this.$maxStoreSize > 0) {
            this._$store.delete(id);
            this._$store.set(id, data);
        }

        return data;
    }

    /**
     * @description 指定のキーのキャッシュデータを返却
     *              Returns the cache data for the specified key
     *
     * @param  {string} unique_key
     * @param  {string} key
     * @return {*}
     * @method
     * @public
     */
    get (unique_key: string, key: string): any
    {
        return cacheStoreGetService(this, this._$store, this._$trash, unique_key, key);
    }

    /**
     * @description キャッシュストアにデータをセット
     *              Set data in the cache store
     *
     * @param  {string} unique_key
     * @param  {string} key
     * @param  {*} value
     * @return {void}
     * @method
     * @public
     */
    set (unique_key: string, key: string, value: any = null): void
    {
        cacheStoreSetService(
            this, this._$store, unique_key, key, value
        );
    }

    /**
     * @description 指定キーのキャッシュが存在するかどうか
     *              Whether the specified key cache exists
     *
     * @param  {string} unique_key
     * @param  {string} key
     * @return {boolean}
     * @method
     * @public
     */
    has (unique_key: string, key: string = ""): boolean
    {
        return cacheStoreHasService(this._$store, unique_key, key);
    }

    /**
     * @description キャッシュストアのキーを生成
     *              Generate cache store keys
     *
     * @param  {number} x_scale
     * @param  {number} y_scale
     * @param  {number} alpha
     * @return {number}
     * @method
     * @public
     */
    generateKeys (x_scale: number, y_scale: number, alpha: number): number
    {
        return cacheStoreGenerateKeysService(x_scale, y_scale, alpha);
    }

    /**
     * @description フィルター用のキャッシュストアのキーを生成
     *              Generate cache store keys for filters
     *
     * @param  {number} a
     * @param  {number} b
     * @param  {number} c
     * @param  {number} d
     * @return {number}
     * @method
     * @public
     */
    generateFilterKeys (a: number, b: number, c: number, d: number): number
    {
        return cacheStoreGenerateFilterKeysService(a, b, c, d);
    }
}

export const $cacheStore = new CacheStore();