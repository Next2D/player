/**
 * @description 描画キャッシュを使う描画データの持ち主 (Shape、TextField、ShapeBatch の画像)。
 *              入れ物の描画データを使い回すときに、キャッシュが残っているかを調べるのに使う。
 *              The owner of render data that uses a render cache (a Shape, a TextField, an image of a ShapeBatch).
 *              Used to check that the cache remains when a container's render record is reused.
 */
export interface IRenderCacheHolder {
    "uniqueKey": string;
    "$cache": Map<any, any> | null;
    "$cacheKeyString": string;
}
