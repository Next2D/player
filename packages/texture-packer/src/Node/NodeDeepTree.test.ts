import { describe, expect, it } from "vitest";
import { Node } from "../Node";

// 同じ幅の細長い領域 (16x1) を詰め続けると、確保のたびに右の枝が 1 段深くなる。
// 再帰でたどる実装では、段数がスタックの上限を超えて RangeError (Maximum call stack size exceeded) になる。
// 確保を DEPTH 回繰り返すと時間がかかるので、同じ形の木を直接組み立てる
// (insert(16, 1) は、上に 16x1 の使用中ノード、下に残りの未使用ノードを作る)。
describe("深い木のアトラス割り当て", () =>
{
    const DEPTH = 100000;
    const build = (): { root: Node; deepest: Node } => {
        const root = new Node(0, 0, 0, 16, DEPTH * 2 + 2);
        const splits: Node[] = [];
        let current = root;
        for (let idx = 0; idx < DEPTH; idx++) {
            current.used  = true;
            current.left  = current.create(0, current.x, current.y, 16, 1);
            current.right = current.create(0, current.x, current.y + 2, 16, current.h - 2);
            current.left.used = true;
            current.left.freeW = current.left.freeH = current.left.freeSide = 0;
            splits.push(current);
            current = current.right;
        }
        for (let idx = splits.length - 1; idx > -1; --idx) {
            const node = splits[idx];
            const left = node.left as Node;
            const right = node.right as Node;
            node.freeW    = Math.max(left.freeW, right.freeW);
            node.freeH    = Math.max(left.freeH, right.freeH);
            node.freeSide = Math.max(left.freeSide, right.freeSide);
        }
        return { root, "deepest": splits[DEPTH - 1].left as Node };
    };

    it("段数が多くても、一番下の空き領域に確保できる", () =>
    {
        const { root } = build();
        const node = root.insert(16, 1);
        expect(node?.y).toBe(DEPTH * 2);
    });

    it("段数が多くても、一番深いノードを解放でき、同じ場所にまた確保できる", () =>
    {
        const { root, deepest } = build();
        const y = deepest.y;
        expect(root.dispose(deepest.x, y, deepest.w, deepest.h)).toBe(true);
        expect(root.insert(16, 1)?.y).toBe(y);
    });

    it("段数が多くても、木全体をプールに返せる", () =>
    {
        const { root } = build();
        expect(() => root.release()).not.toThrow();
        expect(root.left).toBeNull();
        expect(root.right).toBeNull();
    });
});
