import type { Node } from "@next2d/texture-packer";
import { $addAtlasPendingRect } from "../../AtlasManager";

/**
 * @description ノードの範囲を、アトラスへ転写する範囲に加えます (初期化と同じく右と下に 1 ピクセル広げる)。
 *              描き込んだノードにだけ使うこと: 共有アタッチメントの残りの部分には別のページの内容が
 *              残っているので、描いていない範囲を加えると、そのページの正しい内容を上書きしてしまう。
 *              Add the node's area to the areas transferred to the atlas
 *              (one pixel wider to the right and bottom, as the node is cleared).
 *              Use it only for nodes that were drawn: the rest of the shared attachment still holds
 *              another page's content, so adding an area that was not drawn overwrites the page.
 *
 * @param  {Node} node
 * @return {void}
 * @method
 * @protected
 */
export const execute = (node: Node): void =>
{
    $addAtlasPendingRect(node.x, node.y, node.w + 1, node.h + 1);
};
