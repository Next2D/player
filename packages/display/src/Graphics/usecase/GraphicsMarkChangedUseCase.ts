import type { Graphics } from "../../Graphics";
import { $changeFrame, $graphicMap } from "../../DisplayObjectUtil";
import { execute as displayObjectApplyChangesService } from "../../DisplayObject/service/DisplayObjectApplyChangesService";
import { execute as graphicsInvalidateOwnerCacheUseCase } from "./GraphicsInvalidateOwnerCacheUseCase";

/**
 * @description 描画命令が増えたことを記録します。描画済み (確定済み) の図形に描き足した最初の 1 回は、
 *              所有する DisplayObject の描画キャッシュを破棄して変更を伝えます。
 *              まだ確定していない図形 (空のまま、または画面の外で描画を飛ばされていたもの) は、捨てる
 *              キャッシュが無いので変更だけを伝えます。伝えないと、親の入れ物が前の描画データを使い回し、
 *              後から描いた図形が表示されません。伝えるのは 1 回の描画につき 1 度だけです。
 *              Records that drawing commands were added. On the first addition to a shape that was
 *              already drawn (confirmed), the owner's render cache is discarded and the change propagated.
 *              A shape not confirmed yet (still empty, or skipped off screen) has no cache to discard, so only
 *              the change is propagated; otherwise its parent container would reuse the previous render record
 *              and the shape would never appear. This happens once per rendering pass at most.
 *
 * @param  {Graphics} graphics
 * @return {void}
 * @method
 * @protected
 */
export const execute = (graphics: Graphics): void =>
{
    graphics.$strokeChanged = true;

    if (graphics.isConfirmed) {
        graphics.isConfirmed    = false;
        graphics.$notifiedFrame = $changeFrame.value;
        graphicsInvalidateOwnerCacheUseCase(graphics);
        return ;
    }

    if (graphics.$notifiedFrame === $changeFrame.value) {
        return ;
    }
    graphics.$notifiedFrame = $changeFrame.value;

    const displayObject = $graphicMap.get(graphics);
    if (displayObject) {
        displayObjectApplyChangesService(displayObject);
    }
};
