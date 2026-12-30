import { $cacheStore } from "@next2d/cache";
import { $context } from "../../RendererUtil";
import { $clearInstanceRecords } from "../../DisplayObjectContainer/service/DisplayObjectContainerInstanceRecordService";

/**
 * @description 描画キャッシュをすべて削除し、キャッシュが持つアトラスの領域やテクスチャも解放する。
 *              記録だけを消すと、フィルター結果のテクスチャなどが返されずに残る。
 *              Removes every render cache and releases the atlas areas and textures it holds.
 *              Dropping only the records would leave textures such as filter results behind.
 *
 * @return {void}
 * @method
 * @protected
 */
export const execute = (): void =>
{
    $cacheStore.forEach((value: any): void =>
    {
        // Node / ITextureObject / IAttachmentObject を型判定して解放する (プリミティブは何もしない)
        $context.releaseTextureCache(value);
    });

    $cacheStore.reset();
    $clearInstanceRecords();
};
