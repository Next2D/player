/**
 * @description フィルター結果を作ったときの条件。"w" や "texture" の名前を持たせないこと
 *              (キャッシュの解放処理が、テクスチャと見なして解放してしまう)
 *              Settings a filter result was made with. Must not have keys such as "w" or "texture",
 *              or the cache release would treat it as a texture
 */
export interface IFilterResultState {
    "drawId": number;
    "width": number;
    "height": number;
    "isScaled": boolean;
    "a": number;
    "b": number;
    "c": number;
    "d": number;
    "offsetX": number;
    "offsetY": number;
}
