import type { Graphics } from "../../Graphics";
import { execute as graphicsInvalidateOwnerCacheUseCase } from "./GraphicsInvalidateOwnerCacheUseCase";

/**
 * @description 描画命令が増えたことを記録します。描画済み (確定済み) の図形に描き足した最初の 1 回だけ、
 *              所有する DisplayObject の描画キャッシュを破棄して変更を伝えます。
 *              最初に描くとき (まだ確定していないとき) は何もしないので、通常の描画の負荷は増えません。
 *              Records that drawing commands were added. Only on the first addition to a shape that was
 *              already drawn (confirmed), the owner's render cache is discarded and the change propagated.
 *              Nothing more happens while the shape is first being drawn, so normal drawing costs no more.
 *
 * @param  {Graphics} graphics
 * @return {void}
 * @method
 * @protected
 */
export const execute = (graphics: Graphics): void =>
{
    if (!graphics.isConfirmed) {
        return ;
    }

    graphics.isConfirmed = false;
    graphicsInvalidateOwnerCacheUseCase(graphics);
};
