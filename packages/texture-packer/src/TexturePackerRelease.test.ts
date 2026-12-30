import { TexturePacker } from "./TexturePacker";
import type { Node } from "./Node";
import { describe, expect, it } from "vitest";

describe("TexturePacker release / flush", () =>
{
    it("返した領域は、同じフレームの同じ大きさにだけ貸し直す", () =>
    {
        const packer = new TexturePacker(0, 64, 64);
        const node = packer.insert(10, 20) as Node;
        packer.release(node);
        expect(node.pending).toBe(true);
        expect(packer.insert(20, 10)).not.toBe(node);
        expect(packer.insert(10, 20)).toBe(node);
        expect(node.pending).toBe(false);
    });

    it("2 回返しても、1 回しか貸し出さない", () =>
    {
        const packer = new TexturePacker(0, 64, 64);
        const node = packer.insert(10, 10) as Node;
        packer.release(node);
        packer.release(node);
        expect(packer.insert(10, 10)).toBe(node);
        expect(packer.insert(10, 10)).not.toBe(node);
    });

    it("フレームの終わりに木へ戻すので、ほかの大きさの妨げにならない", () =>
    {
        const packer = new TexturePacker(0, 64, 64);
        packer.release(packer.insert(31, 64) as Node);
        packer.flush();
        expect((packer.insert(16, 64) as Node).x).toBe(0);
        expect(packer.insert(47, 64)).not.toBe(null);
    });

    it("同じフレームの中でも、入らなければ木へ戻してから探す", () =>
    {
        const packer = new TexturePacker(0, 64, 64);
        packer.release(packer.insert(31, 64) as Node);
        expect(packer.insert(64, 64)).not.toBe(null);
    });

    it("ランダムに借りて返しても、領域は重ならず、すべて返せば全面が空く", () =>
    {
        let seed = 1;
        const random = (max: number): number => {
            seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x9e3779b9 >>> 0;
            return seed % max;
        };

        const packer = new TexturePacker(0, 256, 256);
        const live: Node[] = [];
        let broken = 0;
        for (let count = 0; count < 4000; ++count) {
            if (live.length && random(2)) {
                packer.release(live.splice(random(live.length), 1)[0]);
            } else {
                const width  = 1 + random(40);
                const height = 1 + random(40);
                const node = packer.insert(width, height);
                if (node) {
                    if (node.w !== width || node.h !== height || live.some((other) =>
                        node.x < other.x + other.w && other.x < node.x + node.w
                        && node.y < other.y + other.h && other.y < node.y + node.h
                    )) {
                        ++broken;
                    }
                    live.push(node);
                }
            }
            if (!(count % 20)) {
                packer.flush();
            }
        }
        expect(broken).toBe(0);

        live.forEach((node) => packer.release(node));
        packer.flush();
        expect(packer.insert(256, 256)).not.toBe(null);
    });
});
