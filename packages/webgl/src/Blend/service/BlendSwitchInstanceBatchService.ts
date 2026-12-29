import type { IBlendMode } from "../../interface/IBlendMode";
import { execute as blendFlushBatchService } from "./BlendFlushBatchService";
import {
    $currentBlendMode,
    $setCurrentBlendMode
} from "../../Blend";
import {
    $currentAtlasIndex,
    $setCurrentAtlasIndex,
    $setActiveAtlasIndex
} from "../../AtlasManager";

/**
 * @description インスタンスを追加する前に、ブレンドモードとアトラスのページを切り替えます。
 *              アトラスは TEXTURE_2D_ARRAY でレイヤー番号をインスタンス属性で渡すため、
 *              ページの切り替えではバッチを分けず、ブレンドモードが変わるときだけ描き出します。
 *              Switches the blend mode and the atlas page before adding an instance. The atlas is a
 *              TEXTURE_2D_ARRAY and the layer is an instance attribute, so only a change of the blend mode
 *              draws the pending batch.
 *
 * @param  {IBlendMode} blend_mode
 * @param  {number} atlas_index
 * @return {void}
 * @method
 * @protected
 */
export const execute = (blend_mode: IBlendMode, atlas_index: number): void =>
{
    if ($currentBlendMode !== blend_mode) {
        blendFlushBatchService();
        $setCurrentBlendMode(blend_mode);
    }

    // indexをセット(他経路のアタッチメント参照用に維持)
    if ($currentAtlasIndex !== atlas_index) {
        $setCurrentAtlasIndex(atlas_index);
        $setActiveAtlasIndex(atlas_index);
    }
};
