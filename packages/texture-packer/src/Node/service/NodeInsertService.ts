import type { Node } from "../../Node";

/**
 * @description 子の空き領域の最大値から、ノードの空き領域の最大値を求め直す
 *              Recompute the node's largest free sizes from its children
 *
 * @param  {Node} node
 * @return {void}
 * @method
 * @private
 */
const $updateFreeFromChildren = (node: Node): void =>
{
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
 * @description 入れたい大きさが、ノード以下の空き領域に入りうるか
 *              Whether the requested size can fit in the free regions at or below the node
 *
 * @param  {Node} node
 * @param  {number} width
 * @param  {number} height
 * @return {boolean}
 * @method
 * @private
 */
const $fits = (node: Node, width: number, height: number): boolean =>
{
    return !(width > node.freeW
        || height > node.freeH
        || (width < height ? width : height) > node.freeSide);
};

/**
 * @description 未使用のノードに置く。大きさが違えば 2 つに分けて左に置く (左は一方の辺が一致するので、多くて 2 回で決まる)
 *              Places the size in an unused node. When the size differs, the node is split in two and the
 *              left part is used (the left part matches one side, so it settles within two splits).
 *
 * @param  {Node} node
 * @param  {number} width
 * @param  {number} height
 * @return {Node}
 * @method
 * @private
 */
const $place = (node: Node, width: number, height: number): Node =>
{
    const splits: Node[] = [];

    let current = node;
    while (width !== current.w || height !== current.h) {

        const requiredWidth  = width  + 1;
        const requiredHeight = height + 1;

        const dw = current.w - requiredWidth;
        const dh = current.h - requiredHeight;

        if (dw > dh) {
            current.left  = current.create(current.index, current.x, current.y, width, current.h);
            current.right = current.create(current.index, current.x + requiredWidth, current.y, dw, current.h);
        } else {
            current.left  = current.create(current.index, current.x, current.y, current.w, height);
            current.right = current.create(current.index, current.x, current.y + requiredHeight, current.w, dh);
        }

        current.used = true;
        splits.push(current);
        current = current.left;
    }

    current.used     = true;
    current.freeW    = 0;
    current.freeH    = 0;
    current.freeSide = 0;

    for (let idx = splits.length - 1; idx > -1; --idx) {
        $updateFreeFromChildren(splits[idx]);
    }

    return current;
};

/**
 * @description たどる途中のノードと、その深さ (使い回して確保を減らす)
 *              Nodes being walked and their depths (reused to avoid allocations)
 *
 * @type {Node[]}
 * @private
 */
const $stack: Node[] = [];

/**
 * @type {number[]}
 * @private
 */
const $depths: number[] = [];

/**
 * @description 根から、いまたどっているノードまでの使用中のノード
 *              The used nodes from the root down to the node being walked
 *
 * @type {Node[]}
 * @private
 */
const $path: Node[] = [];

/**
 * @description ノード挿入ロジック
 *              Node insertion logic
 *
 *              各ノードは、自分以下にある空き領域の「幅の最大値」「高さの最大値」「短い辺の最大値」を持つ。
 *              入れたい大きさがそのどれかを超える枝には、入る空き領域が無いので、たどらずに戻る。
 *              置く場所は、枝を飛ばさずにたどった場合と同じになる (飛ばすのは、入らないと分かっている枝だけ)。
 *              これを省くと、細い切れ端が増えたアトラスでは、確保 1 回ごとに木の大半をたどることになる。
 *              木は確保のたびに深くなるので、再帰ではなくスタックでたどる (細長い領域を数万個詰めると、
 *              再帰ではスタックの上限を超える)。たどる順番 (左の枝を先に、全部見てから右) は再帰と同じ。
 *
 *              Every node keeps the largest width, the largest height and the largest shorter side
 *              among the free regions at or below it. A branch where the requested size exceeds any
 *              of them cannot hold it and is skipped. The chosen place is the same as when no branch
 *              is skipped (only branches known not to fit are skipped). Without this, an atlas with
 *              many thin leftovers makes every allocation walk most of the tree.
 *              The tree deepens with every allocation, so it is walked with an explicit stack instead of
 *              recursion (tens of thousands of thin regions exceed the call stack when recursing).
 *              The visiting order (the whole left branch first, then the right) is the same as recursion.
 *
 * @param  {Node} node
 * @param  {number} width
 * @param  {number} height
 * @return {Node | null}
 * @method
 * @protected
 */
export const execute = (node: Node, width: number, height: number): Node | null =>
{
    $stack.length  = 0;
    $depths.length = 0;
    $path.length   = 0;

    $stack.push(node);
    $depths.push(0);

    let found: Node | null = null;
    while ($stack.length) {

        const current = $stack.pop() as Node;
        $path.length  = $depths.pop() as number;

        // この枝の空き領域には入らない
        if (!$fits(current, width, height)) {
            continue;
        }

        if (current.used) {
            // 左の枝を先にたどるので、右から積む
            const depth = $path.length + 1;
            $path.push(current);
            if (current.right) {
                $stack.push(current.right);
                $depths.push(depth);
            }
            if (current.left) {
                $stack.push(current.left);
                $depths.push(depth);
            }
            continue;
        }

        found = $place(current, width, height);
        break;
    }

    // 空き領域が減ったので、通ってきた枝の最大値を子から求め直す
    if (found) {
        for (let idx = $path.length - 1; idx > -1; --idx) {
            $updateFreeFromChildren($path[idx]);
        }
    }

    $stack.length = 0;
    $path.length  = 0;

    return found;
};
