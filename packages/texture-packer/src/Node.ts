import { execute as nodeInsertService } from "./Node/service/NodeInsertService";
import { execute as nodeDisposeService } from "./Node/service/NodeDisposeService";

/**
 * @description ノードオブジェクトプール（パフォーマンス最適化）
 *              Node object pool (performance optimization)
 *
 * @type {Node[]}
 * @private
 */
const $nodePool: Node[] = [];

/**
 * @description テクスチャパッキングのノードクラス
 *              Node class for texture
 *
 * @class
 * @public
 */
export class Node
{
    /**
     * @description パッキングされたテクスチャの識別番号
     *              Identification number of packed texture
     *
     * @type {number}
     * @public
     */
    public index: number;

    /**
     * @description パッキングされたテクスチャのx座標
     *              x coordinate of packed texture
     *
     * @type {number}
     * @public
     */
    public x: number;

    /**
     * @description パッキングされたテクスチャのy座標
     *              y coordinate of packed texture
     *
     * @type {number}
     * @public
     */
    public y: number;

    /**
     * @description パッキングされたテクスチャの幅
     *              Width of packed texture
     *
     * @type {number}
     * @public
     */
    public w: number;

    /**
     * @description パッキングされたテクスチャの高さ
     *              Height of packed texture
     *
     * @type {number}
     * @public
     */
    public h: number;

    /**
     * @description 左のノード
     *              Left node
     *
     * @type {Node}
     * @public
     */
    public left: Node | null;

    /**
     * @description 右のノード
     *              Right node
     *
     * @type {Node}
     * @public
     */
    public right: Node | null;

    /**
     * @description 使用済みフラグ
     *              Used flag
     *
     * @type {boolean}
     * @public
     */
    public used: boolean;

    /**
     * @description 返却されて、フレームの終わりに木へ戻るのを待っているかどうか
     *              Whether the region was returned and waits to go back to the tree at the end of the frame
     *
     * @type {boolean}
     * @public
     */
    public pending: boolean;

    /**
     * @description この領域に最後に描いたときの通し番号 (描くたびに変わる。まだ描いていなければ 0)
     *              Serial number of the last drawing into this region (changes on every drawing, 0 until drawn)
     *
     * @type {number}
     * @public
     */
    public drawId: number;

    /**
     * @description この領域の絵を描いたときの横の倍率
     *              Horizontal scale at which the art in this region was drawn
     *
     * @type {number}
     * @public
     */
    public scaleX: number;

    /**
     * @description この領域の絵を描いたときの縦の倍率
     *              Vertical scale at which the art in this region was drawn
     *
     * @type {number}
     * @public
     */
    public scaleY: number;

    /**
     * @description このノード以下にある空き領域の、幅の最大値 (空きが無ければ 0)
     *              Largest width among the free regions at or below this node (0 when none)
     *
     * @type {number}
     * @public
     */
    public freeW: number;

    /**
     * @description このノード以下にある空き領域の、高さの最大値 (空きが無ければ 0)
     *              Largest height among the free regions at or below this node (0 when none)
     *
     * @type {number}
     * @public
     */
    public freeH: number;

    /**
     * @description このノード以下にある空き領域の、短い辺の最大値 (空きが無ければ 0)
     *              Largest shorter side among the free regions at or below this node (0 when none)
     *
     * @type {number}
     * @public
     */
    public freeSide: number;

    /**
     * @param {number} x
     * @param {number} y
     * @param {number} w
     * @param {number} h
     * @constructor
     * @public
     */
    constructor (index:number, x: number, y: number, w: number, h: number)
    {
        this.index = index;
        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;

        this.left  = null;
        this.right = null;
        this.used  = false;

        this.pending = false;
        this.drawId  = 0;
        this.scaleX  = 1;
        this.scaleY  = 1;

        this.freeW    = w;
        this.freeH    = h;
        this.freeSide = w < h ? w : h;
    }

    /**
     * @description ノードにテクスチャを挿入、挿入したノードを返却します。
     *              Insert a texture into the node and return the inserted node.
     *
     * @param  {number} width
     * @param  {number} height
     * @return {Node | null}
     * @method
     * @public
     */
    insert (width: number, height: number): Node | null
    {
        return nodeInsertService(this, width, height);
    }

    /**
     * @description ノードを削除します。
     *              Remove the node.
     *
     * @return {boolean}
     * @method
     * @public
     */
    dispose (x: number, y: number, width: number, height: number): boolean
    {
        return nodeDisposeService(this, x, y, width, height);
    }

    /**
     * @description 新規ノードを生成（プールから取得または新規作成）
     *              Create a new node (get from pool or create new)
     *
     * @param  {number} index
     * @param  {number} x
     * @param  {number} y
     * @param  {number} w
     * @param  {number} h
     * @return {Node}
     * @method
     * @public
     */
    create (index: number, x: number, y: number, w: number, h: number): Node
    {
        const node = $nodePool.length
            ? $nodePool.pop() as Node
            : new Node(index, 0, 0, 0, 0);

        node.index = index;
        node.x     = x;
        node.y     = y;
        node.w     = w;
        node.h     = h;
        node.left  = null;
        node.right = null;
        node.used  = false;

        node.pending = false;
        node.drawId  = 0;
        node.scaleX  = 1;
        node.scaleY  = 1;

        node.freeW    = w;
        node.freeH    = h;
        node.freeSide = w < h ? w : h;

        return node;
    }

    /**
     * @description ノードをプールに返却（メモリ再利用）
     *              Return node to pool (memory reuse)
     *
     * @return {void}
     * @method
     * @public
     */
    release (): void
    {
        // 木は深くなることがあるので、再帰ではなくスタックでたどる
        const stack: Node[] = [this];
        while (stack.length) {
            const node = stack.pop() as Node;
            if (node.left) {
                stack.push(node.left);
                node.left = null;
            }
            if (node.right) {
                stack.push(node.right);
                node.right = null;
            }
            node.used = false;
            $nodePool.push(node);
        }
    }
}