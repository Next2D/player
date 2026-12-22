import type { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { execute as shapeIsRenderCacheAliveService } from "../../Shape/service/ShapeIsRenderCacheAliveService";

/**
 * @description 入れ物の描画データに含まれる Shape の描画キャッシュが、すべて残っているかを返却します。
 *              中身が変わらなくても、キャッシュは上限などで消されることがあり、
 *              消えたキャッシュを指す描画データを写すと、その Shape が描かれなくなるためです。
 *
 *              Returns whether the render caches of every Shape in the container's render record remain.
 *              A cache can be removed (for example, by the size limit) even when nothing changed,
 *              and copying a record that points to a removed cache would leave that Shape undrawn.
 *
 * @param  {DisplayObjectContainer} display_object_container
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = <P extends DisplayObjectContainer>(display_object_container: P): boolean =>
{
    const shapes = display_object_container.$renderRecordShapes;
    if (!shapes) {
        return false;
    }

    for (let idx = 0; idx < shapes.length; ++idx) {
        if (!shapeIsRenderCacheAliveService(shapes[idx])) {
            return false;
        }
    }

    return true;
};
