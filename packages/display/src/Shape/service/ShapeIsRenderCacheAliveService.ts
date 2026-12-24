import type { IRenderCacheHolder } from "../../interface/IRenderCacheHolder";
import { $cacheStore } from "@next2d/cache";

/**
 * @description 描画データが指す描画キャッシュが、まだ残っているかを返却します。
 *              描画データを作る処理がキャッシュありと判定するのと同じ条件です。
 *              上限つきのキャッシュでは、使ったことを伝えて、古いものとして消されないようにします。
 *
 *              Returns whether the render cache the render record points to still exists,
 *              with the same condition the generation uses for a cache hit.
 *              With a size-limited cache, the entry is marked as used so that it is not evicted as old.
 *
 * @param  {IRenderCacheHolder} shape
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = (shape: IRenderCacheHolder): boolean =>
{
    const cache = shape.$cache;
    if (!cache
        || !cache.has(shape.uniqueKey)
        || !cache.get(shape.$cacheKeyString)
    ) {
        return false;
    }

    if ($cacheStore.$maxStoreSize > 0) {
        $cacheStore.getById(shape.uniqueKey);
    }

    return true;
};
