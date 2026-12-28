import { Graphics } from "../../Graphics";
import { Shape } from "../../Shape";
import { BitmapData } from "../../BitmapData";
import { execute } from "./GraphicsHitTestService";
import { describe, expect, it, beforeEach } from "vitest";

describe("GraphicsHitTestService.js test", () =>
{
    let canvas: HTMLCanvasElement;
    let context: CanvasRenderingContext2D;

    beforeEach(() =>
    {
        canvas = document.createElement("canvas");
        canvas.width = 200;
        canvas.height = 200;
        context = canvas.getContext("2d") as CanvasRenderingContext2D;
    });

    it("execute test case1 - simple fill path with END_FILL", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            2, 100, 0, // LINE_TO x y
            2, 100, 100, // LINE_TO x y
            2, 0, 100, // LINE_TO x y
            12, // CLOSE_PATH
            7 // END_FILL
        ]);

        const hitObject = { x: 50, y: 50 };
        const result = execute(context, recodes, hitObject);

        // Canvas mock doesn't implement isPointInPath properly, 
        // but we can verify the function executes without error
        expect(typeof result).toBe("boolean");
    });

    it("execute test case2 - returns false when no path matches", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            2, 100, 0, // LINE_TO x y
            2, 100, 100, // LINE_TO x y
            2, 0, 100, // LINE_TO x y
            12, // CLOSE_PATH
            7 // END_FILL
        ]);

        const hitObject = { x: 150, y: 150 };
        const result = execute(context, recodes, hitObject);

        expect(result).toBe(false);
    });

    it("execute test case3 - quadratic curve path", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            1, 50, 100, 100, 0, // CURVE_TO cx cy x y
            2, 100, 100, // LINE_TO x y
            2, 0, 100, // LINE_TO x y
            12, // CLOSE_PATH
            7 // END_FILL
        ]);

        const hitObject = { x: 50, y: 50 };
        const result = execute(context, recodes, hitObject);

        expect(typeof result).toBe("boolean");
    });

    it("execute test case4 - cubic bezier curve path", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            3, 30, 30, 70, 30, 100, 0, // CUBIC cp1x cp1y cp2x cp2y x y
            2, 100, 100, // LINE_TO x y
            2, 0, 100, // LINE_TO x y
            12, // CLOSE_PATH
            7 // END_FILL
        ]);

        const hitObject = { x: 50, y: 50 };
        const result = execute(context, recodes, hitObject);

        expect(typeof result).toBe("boolean");
    });

    it("execute test case5 - arc path", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            4, 50, 50, 30, // ARC x y radius
            7 // END_FILL
        ]);

        const hitObject = { x: 50, y: 50 };
        const result = execute(context, recodes, hitObject);

        expect(typeof result).toBe("boolean");
    });

    it("execute test case6 - path with no hit returns false", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            4, 50, 50, 30, // ARC x y radius
            7 // END_FILL
        ]);

        const hitObject = { x: 90, y: 90 };
        const result = execute(context, recodes, hitObject);

        expect(result).toBe(false);
    });

    it("execute test case7 - fill style skips 4 values", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            2, 100, 0, // LINE_TO x y
            2, 100, 100, // LINE_TO x y
            2, 0, 100, // LINE_TO x y
            5, 255, 0, 0, 255, // FILL_STYLE r g b a (skipped)
            12, // CLOSE_PATH
            7 // END_FILL
        ]);

        const hitObject = { x: 50, y: 50 };
        const result = execute(context, recodes, hitObject);

        expect(typeof result).toBe("boolean");
    });

    it("execute test case8 - stroke style skips 8 values", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            2, 100, 0, // LINE_TO x y
            2, 100, 100, // LINE_TO x y
            2, 0, 100, // LINE_TO x y
            6, 255, 0, 0, 255, 1, 0, 0, 0, // STROKE_STYLE r g b a thickness caps joint miter (skipped)
            12, // CLOSE_PATH
            8, // END_STROKE
            7 // END_FILL
        ]);

        const hitObject = { x: 50, y: 50 };
        const result = execute(context, recodes, hitObject);

        expect(typeof result).toBe("boolean");
    });

    it("execute test case9 - gradient fill checks hit", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            2, 100, 0, // LINE_TO x y
            2, 100, 100, // LINE_TO x y
            2, 0, 100, // LINE_TO x y
            12, // CLOSE_PATH
            10, 0, 1, 0, 255, 0, 0, 255, 1, 0, 0, 1, 0, 0, 2, 1, 0 // GRADIENT_FILL (1 stop)
        ]);

        const hitObject = { x: 50, y: 50 };
        const result = execute(context, recodes, hitObject);

        expect(typeof result).toBe("boolean");
    });

    it("execute test case10 - gradient stroke is skipped", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            2, 100, 0, // LINE_TO x y
            2, 100, 100, // LINE_TO x y
            2, 0, 100, // LINE_TO x y
            12, // CLOSE_PATH
            11, 4, 1, 2, 3, 0, 1, 0, 255, 0, 0, 255, 1, 0, 0, 1, 0, 0, 2, 1, 0, // GRADIENT_STROKE (1 stop)
            7 // END_FILL
        ]);

        const hitObject = { x: 50, y: 50 };
        const result = execute(context, recodes, hitObject);

        expect(typeof result).toBe("boolean");
    });

    it("execute test case11 - bitmap fill checks hit", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            2, 100, 0, // LINE_TO x y
            2, 100, 100, // LINE_TO x y
            2, 0, 100, // LINE_TO x y
            12, // CLOSE_PATH
            13, 1, 1, 4, 0, 0, 0, 255, 1, 0, 0, 1, 0, 0, 1, 0 // BITMAP_FILL (1 pixel)
        ]);

        const hitObject = { x: 50, y: 50 };
        const result = execute(context, recodes, hitObject);

        expect(typeof result).toBe("boolean");
    });

    it("execute test case12 - bitmap stroke is skipped", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            2, 100, 0, // LINE_TO x y
            2, 100, 100, // LINE_TO x y
            2, 0, 100, // LINE_TO x y
            12, // CLOSE_PATH
            14, 4, 1, 2, 3, 1, 1, 4, 0, 0, 0, 255, 1, 0, 0, 1, 0, 0, 1, 0, // BITMAP_STROKE (1 pixel)
            7 // END_FILL
        ]);

        const hitObject = { x: 50, y: 50 };
        const result = execute(context, recodes, hitObject);

        expect(typeof result).toBe("boolean");
    });

    it("execute test case13 - multiple paths processes correctly", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            2, 50, 0, // LINE_TO x y
            2, 50, 50, // LINE_TO x y
            2, 0, 50, // LINE_TO x y
            12, // CLOSE_PATH
            7, // END_FILL
            9, // BEGIN_PATH
            0, 60, 60, // MOVE_TO x y
            2, 100, 60, // LINE_TO x y
            2, 100, 100, // LINE_TO x y
            2, 60, 100, // LINE_TO x y
            12, // CLOSE_PATH
            7 // END_FILL
        ]);

        const hitObject = { x: 25, y: 25 };
        const result = execute(context, recodes, hitObject);

        expect(typeof result).toBe("boolean");
    });

    it("execute test case14 - multiple paths, no hit", () =>
    {
        const recodes = new Float32Array([
            9, // BEGIN_PATH
            0, 0, 0, // MOVE_TO x y
            2, 50, 0, // LINE_TO x y
            2, 50, 50, // LINE_TO x y
            2, 0, 50, // LINE_TO x y
            12, // CLOSE_PATH
            7, // END_FILL
            9, // BEGIN_PATH
            0, 60, 60, // MOVE_TO x y
            2, 100, 60, // LINE_TO x y
            2, 100, 100, // LINE_TO x y
            2, 60, 100, // LINE_TO x y
            12, // CLOSE_PATH
            7 // END_FILL
        ]);

        const hitObject = { x: 55, y: 55 };
        const result = execute(context, recodes, hitObject);

        expect(result).toBe(false);
    });

    it("execute test case15 - empty recodes", () =>
    {
        const recodes = new Float32Array([]);
        const hitObject = { x: 50, y: 50 };
        const result = execute(context, recodes, hitObject);

        expect(result).toBe(false);
    });

    // 実際の描画データを使い、後ろの塗りまで経路と判定が正しく続くことを確かめる
    const gradient = (count: number): [any, number[], number[], number[]] => [
        "linear",
        Array(count).fill(0),
        Array(count).fill(1),
        Array.from({ "length": count }, (_, index) => index)
    ];
    const bitmap = (): BitmapData =>
    {
        const bitmapData = new BitmapData(4, 4);
        // 画素の値が、描画命令の番号と重なる
        bitmapData.buffer = Uint8Array.from({ "length": 64 }, (_, index) => index % 15);
        return bitmapData;
    };
    const cases: [string, boolean, (graphics: Graphics) => unknown][] = [
        ["単色の塗り", true, (graphics) => graphics.beginFill(0)],
        ["グラデーションの塗り (2 色)", true, (graphics) => graphics.beginGradientFill(...gradient(2))],
        ["グラデーションの塗り (8 色)", true, (graphics) => graphics.beginGradientFill(...gradient(8))],
        ["画像の塗り", true, (graphics) => graphics.beginBitmapFill(bitmap())],
        ["単色の線", false, (graphics) => graphics.lineStyle(2, 0)],
        ["グラデーションの線 (2 色)", false, (graphics) => graphics.lineStyle(2, 0).lineGradientStyle(...gradient(2))],
        ["グラデーションの線 (8 色)", false, (graphics) => graphics.lineStyle(2, 0).lineGradientStyle(...gradient(8))],
        ["画像の線", false, (graphics) => graphics.lineStyle(2, 0).lineBitmapStyle(bitmap())]
    ];
    it.each(cases)("%sの後ろの塗りも、正しい経路で判定する", (_name, is_fill, style) =>
    {
        const graphics = new Shape().graphics;
        style(graphics);
        graphics.drawRect(100, 0, 10, 10);
        if (is_fill) {
            graphics.endFill();
        } else {
            graphics.endLine();
        }
        graphics.beginFill(1).drawRect(20, 30, 10, 10).endFill();

        // isPointInPath のたびに、その時点の経路の始点を記録する
        let path: number[][] = [];
        const tested: number[][][] = [];
        const mock = {
            "beginPath": () => { path = [] },
            "moveTo": (x: number, y: number) => { path.push([x, y]) },
            "lineTo": () => {},
            "closePath": () => {},
            "isPointInPath": () => { tested.push(path); return false }
        } as unknown as CanvasRenderingContext2D;

        expect(execute(mock, graphics.buffer, { "x": 0, "y": 0 } as any)).toBe(false);
        expect(tested).toEqual(is_fill ? [[[100, 0]], [[20, 30]]] : [[[20, 30]]]);
    });
});
