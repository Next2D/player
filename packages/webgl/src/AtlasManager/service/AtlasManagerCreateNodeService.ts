import type { Node } from "@next2d/texture-packer";
import { $rootNodes } from "../../AtlasManager";
import { $RENDER_MAX_SIZE } from "../../WebGLUtil";
import { TexturePacker } from "@next2d/texture-packer";
import {
    $activeAtlasIndex,
    $setActiveAtlasIndex
} from "../../AtlasManager";

/**
 * @description アトラスのページ数の上限
 *              Maximum number of atlas pages
 *
 * @type {number}
 * @const
 */
const $MAX_ATLAS_PAGES: number = 10;

/**
 * @description 指定サイズのキャッシュ座標を生成、二分木構造を利用して座標を取得します。
 *              Generate cache coordinates of the specified size and get the coordinates using a binary tree structure.
 *
 * @param  {number} width
 * @param  {number} height
 * @return {Node}
 * @method
 * @protected
 */
export const execute = (width: number, height: number): Node =>
{
    if (!Number.isFinite(width) || !Number.isFinite(height)
        || width > $RENDER_MAX_SIZE || height > $RENDER_MAX_SIZE
    ) {
        throw new RangeError("Invalid texture atlas allocation size");
    }

    // 選択中のページから探し、入らなければ先頭のページから順に探す
    // Try the active page first, then the others from the beginning
    const activeIndex = $activeAtlasIndex;
    for (let idx = -1; idx < $MAX_ATLAS_PAGES; ++idx) {

        const index = idx < 0 ? activeIndex : idx;
        if (idx === activeIndex) {
            continue;
        }

        if (!$rootNodes[index]) {
            $rootNodes[index] = new TexturePacker(index, $RENDER_MAX_SIZE, $RENDER_MAX_SIZE);
        }

        const node = ($rootNodes[index] as NonNullable<TexturePacker>).insert(width, height);
        if (node) {
            if (index !== activeIndex) {
                $setActiveAtlasIndex(index);
            }
            return node;
        }
    }

    throw new RangeError("No space is left in the texture atlas");
};
