import type { Graphics } from "../../Graphics";
import type { Shape } from "../../Shape";
import { $cacheStore, $cacheIdRegistry } from "@next2d/cache";
import { $graphicMap } from "../../DisplayObjectUtil";
import { execute as displayObjectApplyChangesService } from "../../DisplayObject/service/DisplayObjectApplyChangesService";

/**
 * @description Graphicsを所有するDisplayObjectの描画キャッシュを無効化
 *              Invalidate the drawing cache of the DisplayObject that owns the Graphics
 *
 * @param  {Graphics} graphics
 * @return {void}
 * @method
 * @protected
 */
export const execute = (graphics: Graphics): void =>
{
    const displayObject = $graphicMap.get(graphics);
    if (!displayObject) {
        return ;
    }

    // cache clear
    // Main 側のみ wipe する。Worker 側は次回 MISS 描画時に
    // 旧 Node を解放してから新 Node を確保するため、ここで $removeIds.push しない。
    if (displayObject.uniqueKey !== "" && $cacheStore.has(displayObject.uniqueKey)) {
        $cacheStore.removeById(displayObject.uniqueKey);
    }

    // characterId 由来の uniqueKey は再生成後も同一値になるため、
    // 旧テクスチャを参照したままの $cache も切り離す
    // 形が変わるので ID を手放す。誰も使わなくなった ID は、Worker 側の古いテクスチャも消える
    $cacheIdRegistry.release(displayObject);

    // アセットから作った Shape は、描き換えた後はアセットの絵と違う。
    // アセットのキーのままだと、同じアセットの別の Shape とキャッシュを取り合うので、中身のキーにする
    if (displayObject.isShape) {
        (displayObject as Shape).$graphicsEdited = true;
    }
    displayObject.uniqueKey = "";
    displayObject.$cache    = null;

    // apply changes
    displayObjectApplyChangesService(displayObject);
};
