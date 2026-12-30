import { execute as commandClearCacheService } from "./CommandClearCacheService";
import {
    $setRendererSize,
    $context,
    $getRendererWidth,
    $getRendererHeight
} from "../../RendererUtil";

/**
 * @description 画面リサイズ時にcanvasのリサイズ、内部情報の更新を行う
 *              Resize the canvas when resizing the screen and update internal information
 *
 * @param  {number} renderer_width
 * @param  {number} renderer_height
 * @param  {boolean} cache_clear
 * @return {void}
 * @method
 * @public
 */
export const execute = (
    renderer_width: number,
    renderer_height: number,
    cache_clear: boolean = true
): void => {

    if ($getRendererWidth() === renderer_width
        && $getRendererHeight() === renderer_height
    ) {
        return ;
    }

    // resize
    $setRendererSize(renderer_width, renderer_height);

    // cache clear
    // resize がアトラスを作り直す前に解放する (後にすると、作り直したアトラスへ古い領域を返してしまう)
    // Release before resize rebuilds the atlas; doing it later would return old areas to the new atlas
    if (cache_clear) {
        commandClearCacheService();
    }

    // context reset and update
    $context.resize(renderer_width, renderer_height, cache_clear);
};