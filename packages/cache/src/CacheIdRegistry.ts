import type { CacheStore } from "./CacheStore";
import { $cacheStore } from "./CacheStore";

/**
 * @description 描画キューは Float32Array なので、整数を正確に運べるのは 2^24 まで
 *              The render queue is a Float32Array, which carries integers exactly up to 2^24
 *
 * @type {number}
 * @const
 */
const MAX_ID: number = 0xffffff;

/**
 * @description 画像のハッシュ値に使う、連続した区間の数と 1 区間のバイト数
 *              Number of contiguous ranges, and bytes per range, used for an image's hash
 *
 * @type {number}
 * @const
 */
const BITMAP_HASH_CHUNKS: number = 32;
const BITMAP_HASH_CHUNK_BYTES: number = 1024;

/**
 * @description 画像から抜き出した区間を並べる作業領域 (4 バイト境界に揃っている)
 *              Scratch the ranges taken from an image are placed in (aligned to 4 bytes)
 *
 * @type {Uint8Array}
 * @private
 */
let $bitmapHashScratch: Uint8Array | null = null;

/**
 * @type {number}
 * @const
 */
const KIND_KEY: number = 0;

/**
 * @type {number}
 * @const
 */
const KIND_BITMAP: number = 1;

/**
 * @type {number}
 * @const
 */
const KIND_VECTOR: number = 2;

interface IEntry {
    "id": number;
    "refs": number;
    "kind": number;
    "key": string;
    "hash": number;
    "whole": number;
    "width": number;
    "height": number;
    "data": Uint8Array | Float32Array | null;
}

interface IKnownBitmap {
    "entry": IEntry;
    "pass": number;
}

interface IHolder {
    "id": number;
}

interface IFinalizationRegistry {
    register (target: object, held: IHolder): void;
}

/**
 * @description 実行環境が提供するハッシュ値の計算 (グローバルの __next2dShape.hash)。
 *              JIT が使えない実行環境 (ゲーム機向けのホスト) が置く。無い環境 (ブラウザ) では null。
 *              Float32Array 以外を渡すと -1 を返す。
 *
 *              The hash computation provided by the runtime (__next2dShape.hash on the global).
 *              Runtimes without a JIT (hosts for game consoles) put it there; null where it is absent
 *              (browsers). It returns -1 for anything but a Float32Array.
 *
 * @type {Function | null}
 * @private
 */
const $nativeHash: ((buffer: Float32Array) => number) | null = ((): ((buffer: Float32Array) => number) | null =>
{
    const shape = (globalThis as unknown as {
        "__next2dShape"?: { "hash"?: (buffer: Float32Array) => number }
    }).__next2dShape;

    return shape && typeof shape.hash === "function" ? shape.hash : null;
})();

/**
 * @description 32bit のハッシュ (仕分けにだけ使う。同じかどうかは中身を比べて決める)
 *              32-bit hash, used only to pick a bucket. Equality is decided by comparing the content.
 *
 *              画像は 1 枚で数十万バイトあり、初めて見る画像ごとに全体をなめる。JIT の無い環境では
 *              JavaScript で計算すると 1 枚で数十 ms かかるので、実行環境が計算を提供していればそちらを使う。
 *              値は JavaScript の計算と一致しないが、仕分けにしか使わず、同じ内容は常に同じ方法で
 *              計算する (4 バイト境界に揃っているかで決まる) ので、表の中では食い違わない。
 *
 *              An image is hundreds of kilobytes and is scanned whole the first time it is seen. Without
 *              a JIT that takes tens of milliseconds per image in JavaScript, so the runtime's computation
 *              is used when it provides one. Its values differ from the JavaScript ones, but they only
 *              pick buckets, and the same content always takes the same path (decided by 4-byte alignment),
 *              so the table stays consistent.
 *
 * @param  {Uint8Array | Float32Array} data
 * @return {number}
 * @method
 * @private
 */
const hashData = (data: Uint8Array | Float32Array): number =>
{
    if ($nativeHash && data.byteOffset % 4 === 0 && data.byteLength % 4 === 0) {
        const hash = $nativeHash(data instanceof Float32Array
            ? data
            : new Float32Array(data.buffer, data.byteOffset, data.byteLength >>> 2)
        );
        if (hash >= 0) {
            return hash;
        }
    }

    let hash = 2166136261 ^ data.byteLength;
    if (data.byteOffset % 4 === 0 && data.byteLength % 4 === 0) {
        const bits = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >>> 2);
        for (let idx = 0; idx < bits.length; ++idx) {
            hash = Math.imul(hash ^ bits[idx], 0x9E3779B1);
            hash ^= hash >>> 15;
        }
    } else {
        const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        for (let idx = 0; idx < bytes.length; ++idx) {
            hash = Math.imul(hash ^ bytes[idx], 0x9E3779B1);
            hash ^= hash >>> 15;
        }
    }
    hash = Math.imul(hash ^ hash >>> 16, 0x85EBCA6B);
    return (hash ^ hash >>> 13) >>> 0;
};

/**
 * @description 画像全体の 32bit のハッシュ。同じ中身なら、元の配列の位置に関わらず同じ値になる。
 *              4 つの列に分けて計算するので、1 画素ずつ順に混ぜるより数倍速い (前の結果を待たずに次を計算できる)。
 *              32-bit hash of a whole image. Equal content gives the same value wherever the source array starts.
 *              It runs in 4 independent lanes, several times faster than mixing pixels one after another.
 *
 * @param  {Uint8Array} data
 * @return {number}
 * @method
 * @private
 */
const hashWholeBitmap = (data: Uint8Array): number =>
{
    // 4 バイト境界に揃っていなければ、揃った写しから計算する
    // Hash an aligned copy when the data is not aligned to 4 bytes
    const source = data.byteOffset % 4 === 0 ? data : data.slice();
    if ($nativeHash || source.byteLength % 4 !== 0) {
        return hashData(source);
    }

    const bits = new Uint32Array(source.buffer, source.byteOffset, source.byteLength >>> 2);
    const end  = bits.length - bits.length % 4;
    let a = 2166136261 ^ source.byteLength;
    let b = 0x85EBCA6B;
    let c = 0xC2B2AE35;
    let d = 0x27D4EB2F;
    for (let idx = 0; idx < end; idx += 4) {
        a = Math.imul(a ^ bits[idx    ], 0x9E3779B1);
        b = Math.imul(b ^ bits[idx + 1], 0x9E3779B1);
        c = Math.imul(c ^ bits[idx + 2], 0x9E3779B1);
        d = Math.imul(d ^ bits[idx + 3], 0x9E3779B1);
        a ^= a >>> 15;
        b ^= b >>> 15;
        c ^= c >>> 15;
        d ^= d >>> 15;
    }
    for (let idx = end; idx < bits.length; ++idx) {
        a = Math.imul(a ^ bits[idx], 0x9E3779B1);
        a ^= a >>> 15;
    }
    let hash = Math.imul(a ^ b >>> 7 ^ b << 25, 0x85EBCA6B);
    hash = Math.imul(hash ^ hash >>> 13 ^ c, 0x9E3779B1);
    hash = Math.imul(hash ^ hash >>> 15 ^ d, 0x85EBCA6B);
    return (hash ^ hash >>> 16) >>> 0;
};

/**
 * @description 仕分けに使うハッシュが、画像全体から作られるか。
 *              ブラウザでは全体の計算が十分に速いので、常に全体から作る。
 *              JIT の無い実行環境 (計算を提供しているホスト) では、大きな画像は一部の区間だけから作る。
 *              Whether the hash used to pick a bucket covers the whole image. Hashing all of it is fast enough in
 *              browsers, so it always does there. On runtimes without a JIT (hosts that provide the computation),
 *              a large image is hashed from a few ranges only.
 *
 * @param  {number} length
 * @return {boolean}
 * @method
 * @private
 */
const isWholeHash = (length: number): boolean =>
{
    return !$nativeHash || length <= BITMAP_HASH_CHUNKS * BITMAP_HASH_CHUNK_BYTES * 2;
};

/**
 * @description 画像の 32bit のハッシュ (仕分けにだけ使う)。JIT の無い実行環境では、全体ではなく、全体に
 *              均等に散らばる 32 個の区間 (1 区間 1024 バイト) だけから作る。
 *              画像は 1 枚で数十万バイトあり、全体をなめると、繰り返し読み込み直される画像
 *              (たとえば上限付きの置き場から追い出されては読み直されるコマ) のたびに大きな計算になる。
 *              同じかどうかは、中身を全部比べて決める。
 *              区間が同じ画像は同じ仕分け先に入るので、2 枚目からは全体のハッシュも作って見分ける。
 *              1 枚目は登録した後の書き換えに気づけないので、同じ中身でも 2 枚目とは別の ID になる
 *              (3 枚目からは 2 枚目と同じ ID になる)。
 *              区間は作業領域へ写してから計算するので、元の配列の位置に関わらず、同じ中身は同じ値になる。
 *
 *              32-bit hash of an image, used only to pick a bucket. On runtimes without a JIT it is made from
 *              32 ranges (1024 bytes each) spread evenly over the image instead of the whole of it.
 *              An image is hundreds of kilobytes, and scanning all of it is a large cost each time an
 *              image is loaded again (for example frames evicted from a bounded pool and reloaded).
 *              Equality is decided by comparing the whole content. Images with the same ranges share a
 *              bucket, so from the second one on the whole is hashed too. A rewrite of the first one after
 *              its registration would go unnoticed, so the second gets another ID even with equal content
 *              (the third and later share the ID of the second). The ranges are copied into a scratch first, so equal content gets the same
 *              value wherever the source array starts.
 *
 * @param  {Uint8Array} data
 * @return {number}
 * @method
 * @private
 */
const hashBitmap = (data: Uint8Array): number =>
{
    const length = data.byteLength;
    const total  = BITMAP_HASH_CHUNKS * BITMAP_HASH_CHUNK_BYTES;
    if (isWholeHash(length)) {
        return hashWholeBitmap(data);
    }

    if (!$bitmapHashScratch) {
        $bitmapHashScratch = new Uint8Array(total);
    }
    const scratch = $bitmapHashScratch;

    // 先頭と末尾の区間を必ず含め、その間を均等に割る
    // Always include the first and last range, and divide the rest evenly
    const span = length - BITMAP_HASH_CHUNK_BYTES;
    for (let idx = 0; idx < BITMAP_HASH_CHUNKS; ++idx) {
        const start = Math.floor(span * idx / (BITMAP_HASH_CHUNKS - 1));
        scratch.set(data.subarray(start, start + BITMAP_HASH_CHUNK_BYTES), idx * BITMAP_HASH_CHUNK_BYTES);
    }

    // 全体の長さも混ぜる (区間が同じでも大きさが違えば別の値にする)
    // Mix in the whole length too (same ranges but a different size gives another value)
    return (hashData(scratch) ^ Math.imul(length, 0x9E3779B1)) >>> 0;
};

/**
 * @description 2 つの配列の中身が同じかどうか
 *              Whether two arrays have the same content
 *
 * @param  {Uint8Array | Float32Array} a
 * @param  {Uint8Array | Float32Array} b
 * @return {boolean}
 * @method
 * @private
 */
const sameData = (a: Uint8Array | Float32Array, b: Uint8Array | Float32Array): boolean =>
{
    if (a === b) {
        return true;
    }
    if (a.byteLength !== b.byteLength) {
        return false;
    }
    if (a.byteOffset % 4 === 0 && b.byteOffset % 4 === 0 && a.byteLength % 4 === 0) {
        const x = new Uint32Array(a.buffer, a.byteOffset, a.byteLength >>> 2);
        const y = new Uint32Array(b.buffer, b.byteOffset, b.byteLength >>> 2);
        for (let idx = 0; idx < x.length; ++idx) {
            if (x[idx] !== y[idx]) {
                return false;
            }
        }
        return true;
    }
    const x = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    const y = new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
    for (let idx = 0; idx < x.length; ++idx) {
        if (x[idx] !== y[idx]) {
            return false;
        }
    }
    return true;
};

/**
 * @description メインスレッドと Worker が描画キャッシュを引くための整数 ID を払い出します。
 *              ID はハッシュではなく、この表が払い出します。同じキー・同じ画像・同じ形には同じ ID を返し、
 *              中身が違えば必ず別の ID になります (ハッシュは探す場所を決めるだけで、同じかどうかは中身を比べて決める)。
 *              ID は負の数です。instanceId (0 以上) と同じキャッシュの表を使うので、範囲を分けて衝突を防ぎます。
 *              使う表示オブジェクトが無くなった ID は、Worker に削除を送ってから使い回します。
 *
 *              Issues the integer IDs that the main thread and the worker use to look up render caches.
 *              IDs are issued by this table, not derived from hashes. The same key, image or shape gets
 *              the same ID, and different content always gets another ID (a hash only picks where to look;
 *              equality is decided by comparing the content). IDs are negative: they share the cache table
 *              with instanceIds (0 or more), so the ranges are kept apart. An ID no display object uses any
 *              more is reused only after its removal has been sent to the worker.
 *
 * @class
 * @public
 */
export class CacheIdRegistry
{
    private readonly _$cacheStore: CacheStore;
    private _$next: number;
    private readonly _$free: number[];
    private readonly _$retired: number[];
    private readonly _$entries: Map<number, IEntry>;
    private readonly _$byKey: Map<string, IEntry>;
    private readonly _$byHash: Map<number, IEntry[]>;
    private readonly _$byObject: WeakMap<object, IKnownBitmap>;
    private readonly _$holders: WeakMap<object, IHolder>;
    private readonly _$finalizer: IFinalizationRegistry | null;
    private _$passCount: number;
    private _$pass: number;

    /**
     * @param {CacheStore} cache_store
     * @constructor
     * @public
     */
    constructor (cache_store: CacheStore)
    {
        this._$cacheStore = cache_store;
        this._$next       = 1;
        this._$free       = [];
        this._$retired    = [];
        this._$entries    = new Map();
        this._$byKey      = new Map();
        this._$byHash     = new Map();
        this._$byObject   = new WeakMap();
        this._$holders    = new WeakMap();
        this._$passCount  = 0;
        this._$pass       = 0;

        // 表示オブジェクトが GC されたら、その ID の参照を外す (外し忘れの保険)
        const Finalization = (globalThis as unknown as {
            "FinalizationRegistry"?: new (callback: (held: IHolder) => void) => IFinalizationRegistry
        }).FinalizationRegistry;
        this._$finalizer = Finalization
            ? new Finalization((held: IHolder): void =>
            {
                if (held.id) {
                    const id = held.id;
                    held.id = 0;
                    this._$release(id);
                }
            })
            : null;
    }

    /**
     * @description 文字列のキー (アセットの characterId、読み込み元の URL など) の ID を、owner に割り当てます
     *              Assigns the ID of a string key (an asset's characterId, a source URL, ...) to owner
     *
     * @param  {object} owner
     * @param  {string} key
     * @return {string} uniqueKey
     * @method
     * @public
     */
    acquireKey (owner: object, key: string): string
    {
        let entry = this._$byKey.get(key);
        if (!entry) {
            entry = this._$create(KIND_KEY, 0);
            entry.key = key;
            this._$byKey.set(key, entry);
        }
        return this._$assign(owner, entry);
    }

    /**
     * @description 画像の ID を owner に割り当てます。同じ Uint8Array と、中身が同じ画像は同じ ID になります
     *              Assigns the ID of an image to owner. The same Uint8Array, and images with equal content, share an ID
     *
     * @param  {object} owner
     * @param  {Uint8Array} buffer
     * @param  {number} width
     * @param  {number} height
     * @return {string} uniqueKey
     * @method
     * @public
     */
    acquireBitmap (owner: object, buffer: Uint8Array, width: number, height: number): string
    {
        // 同じ参照なら中身を比べずに使う。ただし書き換えて渡し直された場合は、別の画像として扱う
        const known = this._$byObject.get(buffer);
        if (known && this._$alive(known.entry)) {
            const entry = known.entry;
            const isSameSize = entry.width === width && entry.height === height;

            // この回にもう調べた配列は、調べ直さない (多数の Shape が 1 枚の画像を共有するとき)
            // An array already checked in this pass is not checked again (many Shapes sharing one image)
            if (isSameSize && this._$pass && known.pass === this._$pass) {
                return this._$assign(owner, entry);
            }

            if (isSameSize && this._$isUnchanged(entry, buffer)) {
                known.pass = this._$pass;
                return this._$assign(owner, entry);
            }
            this._$detach(entry);
        }

        const entry = this._$findOrCreate(KIND_BITMAP, buffer, width, height);
        if (known && entry.whole < 0) {
            // 渡し直される配列なので、次からは書き換えの有無を確実に見分けられるようにする
            // This array is handed over again, so make the next check able to tell whether it was rewritten
            entry.whole = hashWholeBitmap(buffer);
        }
        this._$byObject.set(buffer, { "entry": entry, "pass": this._$pass });
        return this._$assign(owner, entry);
    }

    /**
     * @description 描画データを作り始めるときに呼びます。endPass までは、同じ配列の中身を調べ直しません
     *              Called when generation of the render data starts. Until endPass, an array is not checked twice
     *
     * @return {void}
     * @method
     * @public
     */
    beginPass (): void
    {
        this._$pass = ++this._$passCount;
    }

    /**
     * @description 描画データを作り終えたときに呼びます
     *              Called when generation of the render data ends
     *
     * @return {void}
     * @method
     * @public
     */
    endPass (): void
    {
        this._$pass = 0;
    }

    /**
     * @description 図形 (Graphics の描画命令) の ID を owner に割り当てます。中身が同じ図形は同じ ID になります
     *              Assigns the ID of a vector shape (Graphics commands) to owner. Equal content shares an ID
     *
     * @param  {object} owner
     * @param  {Float32Array} buffer
     * @return {string} uniqueKey
     * @method
     * @public
     */
    acquireVector (owner: object, buffer: Float32Array): string
    {
        return this._$assign(owner, this._$findOrCreate(KIND_VECTOR, buffer, 0, 0));
    }

    /**
     * @description owner に割り当てた ID を外します。誰も使わなくなった ID は、キャッシュを消して Worker にも削除を送ります
     *              Releases the ID assigned to owner. An ID nobody uses any more has its cache removed, on the worker as well
     *
     * @param  {object} owner
     * @return {void}
     * @method
     * @public
     */
    release (owner: object): void
    {
        const holder = this._$holders.get(owner);
        if (!holder || !holder.id) {
            return ;
        }
        const id = holder.id;
        holder.id = 0;
        this._$release(id);
    }

    /**
     * @description Worker に削除を送ったあとに呼び、解放した ID を使い回せるようにします
     *              Called after removals were sent to the worker, so that released IDs can be reused
     *
     * @return {void}
     * @method
     * @public
     */
    flush (): void
    {
        while (this._$retired.length) {
            this._$free.push(this._$retired.pop() as number);
        }
    }

    /**
     * @description 使われている ID の数 (テスト用)
     *              Number of IDs in use (for tests)
     *
     * @return {number}
     * @readonly
     * @public
     */
    get size (): number
    {
        return this._$entries.size;
    }

    /**
     * @description 登録したときから、画像の中身が書き換わっていないか。
     *              登録したときに一部の区間しか調べていない画像は、確かめられないので書き換わったものとして扱う
     *              (古い絵を出さないため。登録し直すときに全体を調べるので、それ以降は確かめられる)
     *              Whether the image content is unchanged since it was registered. When only some ranges were hashed
     *              at that time it cannot be told, so it is treated as rewritten (never showing an old picture);
     *              the whole is hashed on registering it again, so it can be told from then on
     *
     * @param  {IEntry} entry
     * @param  {Uint8Array} buffer
     * @return {boolean}
     * @method
     * @private
     */
    private _$isUnchanged (entry: IEntry, buffer: Uint8Array): boolean
    {
        return entry.whole >= 0 && entry.whole === hashWholeBitmap(buffer);
    }

    /**
     * @param  {number} kind
     * @param  {Uint8Array | Float32Array} data
     * @param  {number} width
     * @param  {number} height
     * @return {IEntry}
     * @method
     * @private
     */
    private _$findOrCreate (
        kind: number,
        data: Uint8Array | Float32Array,
        width: number,
        height: number
    ): IEntry {

        const hash = kind === KIND_BITMAP
            ? hashBitmap(data as Uint8Array)
            : hashData(data);
        const isWhole = kind !== KIND_BITMAP || isWholeHash(data.byteLength);
        let whole  = isWhole ? hash : -1;
        let bucket = this._$byHash.get(hash);
        if (bucket) {
            for (let idx = 0; idx < bucket.length; ++idx) {
                const entry = bucket[idx];
                if (entry.kind === kind
                    && entry.width === width
                    && entry.height === height
                ) {
                    // 一部の区間が同じだけの画像を 1 バイトずつ比べると、枚数の 2 乗の手間になる。
                    // 全体のハッシュを 1 枚につき 1 回だけ作り、それも同じものだけを比べる。
                    // 登録したときに全体を調べていない画像は、その後に配列が書き換わっていても分からないので、
                    // 同じ画像とはみなさない (いま調べても、分かるのは書き換えた後の中身だけ)
                    // Comparing every image that merely shares the hashed ranges costs the square of their number.
                    // Hash the whole of each image once, and compare only those that match there too.
                    // An image whose whole was not hashed on registration may have been rewritten since without
                    // notice, so it is never taken as equal (hashing it now would only tell the rewritten content)
                    if (!isWhole) {
                        if (whole < 0) {
                            whole = hashWholeBitmap(data as Uint8Array);
                        }
                        if (entry.whole < 0) {
                            continue;
                        }
                    }
                    if (entry.whole === whole && sameData(entry.data as Uint8Array | Float32Array, data)) {
                        return entry;
                    }
                }
            }
        } else {
            bucket = [];
            this._$byHash.set(hash, bucket);
        }

        const entry  = this._$create(kind, hash);
        entry.whole  = whole;
        entry.width  = width;
        entry.height = height;
        // 画像は複写するとメモリが倍になるので、参照を持つ (書き換えはハッシュで検出する)。
        // 図形の命令は小さく、配列が使い回されることがあるので複写する
        entry.data = kind === KIND_VECTOR ? data.slice() : data;
        bucket.push(entry);
        return entry;
    }

    /**
     * @param  {number} kind
     * @param  {number} hash
     * @return {IEntry}
     * @method
     * @private
     */
    private _$create (kind: number, hash: number): IEntry
    {
        let id = this._$free.pop();
        if (id === undefined) {
            if (this._$next > MAX_ID) {
                throw new Error("CacheIdRegistry: no cache id is available");
            }
            id = this._$next++;
        }

        const entry: IEntry = {
            "id": id,
            "refs": 0,
            "kind": kind,
            "key": "",
            "hash": hash,
            "whole": -1,
            "width": 0,
            "height": 0,
            "data": null
        };
        this._$entries.set(id, entry);
        return entry;
    }

    /**
     * @param  {object} owner
     * @param  {IEntry} entry
     * @return {string}
     * @method
     * @private
     */
    private _$assign (owner: object, entry: IEntry): string
    {
        let holder = this._$holders.get(owner);
        if (!holder) {
            holder = { "id": 0 };
            this._$holders.set(owner, holder);
            if (this._$finalizer) {
                this._$finalizer.register(owner, holder);
            }
        }

        // 先に参照を増やす (同じ ID の付け直しで、いったん 0 になって消えないように)
        entry.refs++;
        if (holder.id) {
            this._$release(holder.id);
        }
        holder.id = entry.id;

        return `${-entry.id}`;
    }

    /**
     * @param  {IEntry} entry
     * @return {boolean}
     * @method
     * @private
     */
    private _$alive (entry: IEntry): boolean
    {
        return this._$entries.get(entry.id) === entry;
    }

    /**
     * @description 中身では引けないようにする (使っている表示オブジェクトはそのまま使い続ける)
     *              Makes the entry unreachable by content (display objects using it keep using it)
     *
     * @param  {IEntry} entry
     * @return {void}
     * @method
     * @private
     */
    private _$detach (entry: IEntry): void
    {
        if (entry.key && this._$byKey.get(entry.key) === entry) {
            this._$byKey.delete(entry.key);
        }

        const bucket = this._$byHash.get(entry.hash);
        if (bucket) {
            const index = bucket.indexOf(entry);
            if (index > -1) {
                bucket.splice(index, 1);
            }
            if (!bucket.length) {
                this._$byHash.delete(entry.hash);
            }
        }
        entry.data = null;
    }

    /**
     * @param  {number} id
     * @return {void}
     * @method
     * @private
     */
    private _$release (id: number): void
    {
        const entry = this._$entries.get(id);
        if (!entry || --entry.refs > 0) {
            return ;
        }

        this._$detach(entry);
        this._$entries.delete(id);

        // メインスレッドのキャッシュ (削除待ちを含む) を消し、Worker にも削除を送る。
        // ID は削除を送ってから (flush で) 使い回すので、新しい持ち主が古いキャッシュを引くことはない
        const uniqueKey = `${-id}`;
        this._$cacheStore.forget(uniqueKey);
        this._$cacheStore.$removeIds.push(-id);
        this._$retired.push(id);
    }
}

export const $cacheIdRegistry = new CacheIdRegistry($cacheStore);
