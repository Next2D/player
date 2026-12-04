import type { Node } from "../../Node";

/**
 * @description ノード以下にある空き領域の最大値 (幅・高さ・短い辺) を、いまの状態から求め直す。
 *              未使用のノードは全体が空き領域、使用中のノードは子の最大値 (子が無ければ空きなし)。
 *              NodeInsertService が、入らない枝をたどらないために使う。
 *
 *              Recompute the largest width, height and shorter side among the free regions at or
 *              below the node. An unused node is free as a whole; a used node takes the larger of
 *              its children (nothing free without children). NodeInsertService uses these to skip
 *              branches that cannot hold the requested size.
 *
 * @param  {Node} node
 * @return {void}
 * @method
 * @private
 */
const $updateFree = (node: Node): void =>
{
    if (!node.used) {
        node.freeW    = node.w;
        node.freeH    = node.h;
        node.freeSide = node.w < node.h ? node.w : node.h;
        return ;
    }

    const left  = node.left;
    const right = node.right;

    const leftW     = left  ? left.freeW     : 0;
    const rightW    = right ? right.freeW    : 0;
    const leftH     = left  ? left.freeH     : 0;
    const rightH    = right ? right.freeH    : 0;
    const leftSide  = left  ? left.freeSide  : 0;
    const rightSide = right ? right.freeSide : 0;

    node.freeW    = leftW    > rightW    ? leftW    : rightW;
    node.freeH    = leftH    > rightH    ? leftH    : rightH;
    node.freeSide = leftSide > rightSide ? leftSide : rightSide;
};

/**
 * @description ノード解放ロジック
 *              Node release logic
 *
 *              子ノードは必ず親ノードの矩形の中にある (NodeInsertService が親の矩形を 2 つに分ける) ので、
 *              解放する矩形を含まない枝には、一致するノードは無い。その枝はたどらずに戻る。
 *              これを省くと、解放 1 回ごとに木の全ノードをたどることになり、画面の切り替えで多数の
 *              キャッシュをまとめて解放するときに、ノード数 × 解放数の時間がかかる。
 *              子は重ならないので、矩形を含む子は多くて 1 つ。たどる道は 1 本なので、再帰ではなくループでたどる
 *              (木は確保のたびに深くなり、再帰ではスタックの上限を超えることがある)。
 *
 *              Child nodes always lie inside their parent's rectangle (NodeInsertService splits the
 *              parent's rectangle in two), so a branch that does not contain the rectangle being
 *              released cannot hold a matching node and is skipped. Without this, every release walks
 *              the whole tree, which costs nodes x releases when many caches are released at once.
 *              Children do not overlap, so at most one child contains the rectangle and the walk is a
 *              single path, done with a loop instead of recursion (the tree deepens with allocations and
 *              recursion can exceed the call stack).
 *
 * @param  {Node} node
 * @param  {number} x
 * @param  {number} y
 * @param  {number} width
 * @param  {number} height
 * @return {boolean}
 * @method
 * @protected
 */
/**
 * @description 根から、矩形を含むノードまでの道 (使い回して確保を減らす)
 *              The path from the root to the node containing the rectangle (reused to avoid allocations)
 *
 * @type {Node[]}
 * @private
 */
const $path: Node[] = [];

/**
 * @description ノードの矩形が、指定の矩形を含むか
 *              Whether the node's rectangle contains the given rectangle
 *
 * @param  {Node} node
 * @param  {number} x
 * @param  {number} y
 * @param  {number} width
 * @param  {number} height
 * @return {boolean}
 * @method
 * @private
 */
const $contains = (node: Node, x: number, y: number, width: number, height: number): boolean =>
{
    return !(x < node.x
        || y < node.y
        || x + width > node.x + node.w
        || y + height > node.y + node.h);
};

export const execute = (
    node: Node,
    x: number,
    y: number,
    width: number,
    height: number
): boolean => {

    // このノードの矩形に含まれない矩形は、このノードにも子孫にも無い
    if (!$contains(node, x, y, width, height)) {
        return false;
    }

    // 矩形を含む子をたどる (左を先に見る。子は重ならないので、含むのは多くて 1 つ)
    $path.length = 0;
    let current: Node | null = node;
    while (current) {
        $path.push(current);
        const left: Node | null  = current.left;
        const right: Node | null = current.right;
        current = left && $contains(left, x, y, width, height)
            ? left
            : right && $contains(right, x, y, width, height)
                ? right
                : null;
    }

    // 深い方から、矩形と一致するノードを探す (子で見つからなければ、親が一致するかを見る)
    let index = $path.length - 1;
    for (; index > -1; --index) {
        const target = $path[index];
        if (x === target.x
            && y === target.y
            && width === target.w
            && height === target.h
        ) {
            break;
        }
    }

    if (index < 0) {
        $path.length = 0;
        return false;
    }

    const found = $path[index];
    found.used = false;
    $updateFree(found);

    // 根に向かって、子が両方とも空いた枝はまとめて 1 つの空き領域に戻す
    for (let idx = index - 1; idx > -1; --idx) {
        const parent = $path[idx];
        const left   = parent.left;
        const right  = parent.right;
        if (!(left && left.used) && !(right && right.used)) {
            // 子ノードをプールに返却
            if (left) {
                left.release();
            }
            if (right) {
                right.release();
            }
            parent.left = parent.right = null;
            parent.used = false;
        }
        $updateFree(parent);
    }

    $path.length = 0;
    return true;
};
