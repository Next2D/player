import { execute } from "./TextFieldGenerateRenderQueueUseCase";
import { TextField } from "@next2d/text";
import { Matrix } from "@next2d/geom";
import { renderQueue } from "@next2d/render-queue";
import { describe, expect, it } from "vitest";

describe("TextFieldGenerateRenderQueueUseCase.js test", () =>
{
    it("execute test case1 - handles visible TextField", () =>
    {
        const textField = new TextField();
        textField.visible = true;
        
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, matrix, colorTransform, 800, 600);
        }).not.toThrow();
    });

    it("execute test case2 - handles invisible TextField", () =>
    {
        const textField = new TextField();
        textField.visible = false;
        
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, matrix, colorTransform, 800, 600);
        }).not.toThrow();
    });

    it("execute test case3 - handles identity matrix", () =>
    {
        const textField = new TextField();
        textField.visible = true;
        
        const identityMatrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, identityMatrix, colorTransform, 1920, 1080);
        }).not.toThrow();
    });

    it("execute test case4 - handles scaled matrix", () =>
    {
        const textField = new TextField();
        textField.visible = true;
        
        const scaledMatrix = new Float32Array([2, 0, 0, 2, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, scaledMatrix, colorTransform, 800, 600);
        }).not.toThrow();
    });

    it("execute test case5 - handles translated matrix", () =>
    {
        const textField = new TextField();
        textField.visible = true;
        
        const translatedMatrix = new Float32Array([1, 0, 0, 1, 100, 100]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, translatedMatrix, colorTransform, 800, 600);
        }).not.toThrow();
    });

    it("execute test case6 - handles alpha color transform", () =>
    {
        const textField = new TextField();
        textField.visible = true;
        
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const alphaTransform = new Float32Array([1, 1, 1, 0.5, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, matrix, alphaTransform, 800, 600);
        }).not.toThrow();
    });

    it("execute test case7 - handles tinted color transform", () =>
    {
        const textField = new TextField();
        textField.visible = true;
        
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const tintedTransform = new Float32Array([1, 0.5, 0.5, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, matrix, tintedTransform, 800, 600);
        }).not.toThrow();
    });

    it("execute test case8 - handles different renderer sizes", () =>
    {
        const textField = new TextField();
        textField.visible = true;
        
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, matrix, colorTransform, 320, 240);
        }).not.toThrow();
        
        expect(() => {
            execute(textField, matrix, colorTransform, 1920, 1080);
        }).not.toThrow();
        
        expect(() => {
            execute(textField, matrix, colorTransform, 3840, 2160);
        }).not.toThrow();
    });

    it("execute test case9 - handles rotated matrix", () =>
    {
        const textField = new TextField();
        textField.visible = true;
        
        const cos = Math.cos(Math.PI / 4);
        const sin = Math.sin(Math.PI / 4);
        const rotatedMatrix = new Float32Array([cos, sin, -sin, cos, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, rotatedMatrix, colorTransform, 800, 600);
        }).not.toThrow();
    });

    it("execute test case10 - validates parameter types", () =>
    {
        const textField = new TextField();
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(textField).toBeInstanceOf(TextField);
        expect(matrix).toBeInstanceOf(Float32Array);
        expect(colorTransform).toBeInstanceOf(Float32Array);
        expect(typeof 800).toBe("number");
        expect(typeof 600).toBe("number");
    });

    it("execute test case11 - handles TextField with text", () =>
    {
        const textField = new TextField();
        textField.text = "Hello World";
        textField.visible = true;
        
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, matrix, colorTransform, 800, 600);
        }).not.toThrow();
    });

    it("execute test case12 - handles TextField with empty text", () =>
    {
        const textField = new TextField();
        textField.text = "";
        textField.visible = true;
        
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, matrix, colorTransform, 800, 600);
        }).not.toThrow();
    });

    it("execute test case13 - handles TextField with multiline text", () =>
    {
        const textField = new TextField();
        textField.text = "Line 1\nLine 2\nLine 3";
        textField.visible = true;
        
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, matrix, colorTransform, 800, 600);
        }).not.toThrow();
    });

    it("execute test case14 - handles TextField with custom size", () =>
    {
        const textField = new TextField();
        textField.width = 200;
        textField.height = 50;
        textField.visible = true;
        
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, matrix, colorTransform, 800, 600);
        }).not.toThrow();
    });

    it("execute test case15 - handles combined transformations", () =>
    {
        const textField = new TextField();
        textField.visible = true;
        
        // Scale + Translate
        const combinedMatrix = new Float32Array([1.5, 0, 0, 1.5, 50, 50]);
        const colorTransform = new Float32Array([0.8, 0.8, 1, 0.9, 0, 0, 0, 0]);
        
        expect(() => {
            execute(textField, combinedMatrix, colorTransform, 800, 600);
        }).not.toThrow();
    });
    it("execute test case - skips rotated TextField whose one axis scale is zero", () =>
    {
        const textField = new TextField();
        textField.text = "Hello World";

        // 45度回転 + scaleX=0: スクリーンboundsは0にならないが面積は0
        const r = Math.SQRT1_2;
        const offset = renderQueue.offset;
        execute(textField, new Float32Array([0, 0, -r, r, 100, 100]), new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]), 800, 600);

        expect(renderQueue.offset - offset).toBe(1);
        expect(renderQueue.buffer[renderQueue.offset - 1]).toBe(0);
    });

    it.each([
        ["倍率をかけると左上の端に入る", 2, -150, -150, 1],
        ["倍率をかけても左上の外", 2, -250, -250, 0],
        ["倍率をかけると画面の外になる", 0.5, -75, -75, 0],
        ["倍率なし (等倍) で画面の外", 1, -150, -150, 0]
    ])("cacheAsBitmap は、%s", (_name, scale, x, y, visible) =>
    {
        const object = new TextField();
        object.width = object.height = 100;
        object.cacheAsBitmap = new Matrix(scale, 0, 0, scale, 0, 0);
        object.x = x;
        object.y = y;

        renderQueue.offset = 0;
        execute(object, new Float32Array([1, 0, 0, 1, 0, 0]), new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]), 800, 600);
        const length = renderQueue.offset;
        renderQueue.offset = 0;

        expect(renderQueue.buffer[0]).toBe(visible);
        if (visible) {
            // 送る範囲も、倍率をかけた後のもの
            expect(Array.from(renderQueue.buffer.subarray(16, 20))).toEqual([x, y, x + 100 * scale, y + 100 * scale]);
        } else {
            expect(length).toBe(1);
        }
    });

    it("画面の外が続いたあと、位置・大きさ・文字・倍率のどれで画面に入っても描く", () =>
    {
        const enqueue = (object: TextField, matrix = [1, 0, 0, 1, 0, 0]): number =>
        {
            renderQueue.offset = 0;
            execute(object, new Float32Array(matrix), new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]), 800, 600);
            renderQueue.offset = 0;
            return renderQueue.buffer[0];
        };
        const create = (): TextField =>
        {
            const object = new TextField();
            object.width = object.height = 50;
            object.x = -100;
            return object;
        };

        const changes: ((object: TextField) => void)[] = [
            (object) => { object.x = 700 },
            (object) => { object.scaleX = 10 },
            (object) => { object.rotation = 180; object.x = 40 },
            (object) => { object.width = 200 },
            (object) => { object.autoSize = "left"; object.text = "a\nb"; object.xMax = 150 },
            (object) => { object.cacheAsBitmap = new Matrix(4, 0, 0, 4, 0, 0) }
        ];
        for (const change of changes) {
            const object = create();
            for (let idx = 0; idx < 3; ++idx) {
                expect(enqueue(object)).toBe(0);
                expect(object.$offscreen).toBe(true);
            }
            change(object);
            expect(enqueue(object), change.toString()).toBe(1);
            expect(object.$offscreen).toBe(false);
        }

        // 親の行列だけが変わっても描く
        const object = create();
        expect(enqueue(object)).toBe(0);
        expect(enqueue(object, [1, 0, 0, 1, 200, 0])).toBe(1);
    });
});
