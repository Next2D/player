import { Node } from "./Node";

/**
 * @description テクスチャパッカー
 *              Texture packer
 *
 * @class
 * @public
 */
export class TexturePacker
{
    /**
     * @description ルートノード
     *              Root node
     *
     * @type {Node}
     * @private
     */
    private readonly _$root: Node;

    /**
     * @description このフレームで返された領域 (幅 → 高さ → 領域)。同じ大きさを求められたら、そのまま貸し直す。
     *              毎フレーム描き直す図形は、返した直後に同じ大きさを借りるので、木を結合・分割し直す手間が省ける。
     *              ほかの大きさの妨げにならないよう、フレームの終わりに flush で必ず木へ戻す。
     *              Regions returned during this frame (width, height, regions), lent again as they are when the same
     *              size is requested. A shape redrawn every frame borrows the size it has just returned, so the tree
     *              need not be merged and split again. flush returns them at the end of the frame, so that they never
     *              get in the way of other sizes.
     *
     * @type {Map<number, Map<number, Node[]>>}
     * @private
     */
    private readonly _$released: Map<number, Map<number, Node[]>>;

    /**
     * @description 木へ戻すのを待っている領域の数
     *              Number of regions waiting to go back to the tree
     *
     * @type {number}
     * @private
     */
    private _$releasedCount: number;

    /**
     * @param {number} index
     * @param {number} width
     * @param {number} height
     * @constructor
     * @public
     */
    constructor (index: number, width: number, height: number)
    {
        this._$root = new Node(index, 0, 0, width, height);
        this._$released = new Map();
        this._$releasedCount = 0;
    }

    /**
     * @description テクスチャをパック、挿入したノードを返却します。
     *              Pack the texture and return the inserted node.
     *
     * @param  {number} width
     * @param  {number} height
     * @return {Node | null}
     * @method
     * @public
     */
    insert (width: number, height: number): Node | null
    {
        if (this._$releasedCount) {
            const nodes = this._$released.get(width)?.get(height);
            if (nodes && nodes.length) {
                const node = nodes.pop() as Node;
                node.pending = false;
                --this._$releasedCount;
                return node;
            }
        }

        const node = this._$root.insert(width, height);
        if (node || !this._$releasedCount) {
            return node;
        }

        // 入らなければ、待っている領域をすべて木へ戻してから、もう一度探す
        this.flush();
        return this._$root.insert(width, height);
    }

    /**
     * @description insert で借りた領域を返します。同じフレームの間は、同じ大きさの insert に貸し直します。
     *              Returns a region borrowed with insert. During the same frame it is lent again for the same size.
     *
     * @param  {Node} node
     * @return {void}
     * @method
     * @public
     */
    release (node: Node): void
    {
        // 返却済みの領域は受け取らない (二重に貸さない)
        if (!node.used || node.pending) {
            return ;
        }

        let rows = this._$released.get(node.w);
        if (!rows) {
            rows = new Map();
            this._$released.set(node.w, rows);
        }

        const nodes = rows.get(node.h);
        if (nodes) {
            nodes.push(node);
        } else {
            rows.set(node.h, [node]);
        }

        node.pending = true;
        ++this._$releasedCount;
    }

    /**
     * @description 返された領域をすべて木へ戻します。フレームの終わりに呼びます。
     *              Puts every returned region back to the tree. Called at the end of a frame.
     *
     * @return {void}
     * @method
     * @public
     */
    flush (): void
    {
        if (!this._$releasedCount) {
            return ;
        }

        for (const rows of this._$released.values()) {
            for (const nodes of rows.values()) {
                for (let idx = 0; idx < nodes.length; ++idx) {
                    const node = nodes[idx];
                    node.pending = false;
                    this._$root.dispose(node.x, node.y, node.w, node.h);
                }
            }
        }

        this._$released.clear();
        this._$releasedCount = 0;
    }

    /**
     * @description Nodeを破棄します。
     *              Dispose of the Node.
     *
     * @param  {number} x
     * @param  {number} y
     * @param  {number} width
     * @param  {number} height
     * @return {boolean}
     * @method
     * @public
     */
    dispose (x: number, y: number, width: number, height: number): boolean
    {
        return this._$root.dispose(x, y, width, height);
    }
}