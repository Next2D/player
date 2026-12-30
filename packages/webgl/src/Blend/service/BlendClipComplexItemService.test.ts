import { execute } from "./BlendClipComplexItemService";
import { describe, expect, it } from "vitest";

const item = (x: number, y: number, width: number, height: number): any => ({ x, y, width, height, "node": 1 });

describe("BlendClipComplexItemService.js test", () =>
{
    it("描画先に収まる大きさなら、はみ出していてもそのまま返す", () =>
    {
        const small = item(-50, 290, 480, 320);
        expect(execute(small, 480, 320)).toBe(small);
    });

    it("描画先より大きいときは、見える範囲だけにする", () =>
    {
        expect(execute(item(-19640, -9840, 20000, 20000), 480, 320)).toEqual(item(0, 0, 360, 320));
        expect(execute(item(100, 50, 20000, 20000), 480, 320)).toEqual(item(100, 50, 380, 270));
        expect(execute(item(-10, 5, 500, 20), 480, 320)).toEqual(item(0, 5, 480, 20));
    });

    it("位置の端数を変えない", () =>
    {
        expect(execute(item(-10.25, 0.5, 1000, 1000), 480, 320)).toEqual(item(-0.25, 0.5, 481, 320));
    });

    it("見える範囲が無ければ、大きさを 0 にする", () =>
    {
        const { width } = execute(item(-2000, 0, 1000, 10), 480, 320);
        expect(width).toBe(0);
        expect(execute(item(0, 400, 1000, 10), 480, 320).height).toBe(0);
    });
});
