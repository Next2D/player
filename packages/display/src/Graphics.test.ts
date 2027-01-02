import { Graphics } from "./Graphics";
import { Shape } from "./Shape";
import { describe, expect, it } from "vitest";

/**
 * 命令列を Canvas と同じ読み方でたどり、塗りと線を「描く順」と「塗りの経路の点」に直す
 */
const parse = (buffer: Float32Array): { "order": string[], "fills": number[][] } =>
{
    const order: string[] = [];
    const fills: number[][] = [];
    let path: number[] = [];
    for (let idx = 0; idx < buffer.length; ) {
        switch (buffer[idx++]) {

            case Graphics.BEGIN_PATH:
                path = [];
                break;

            case Graphics.MOVE_TO:
            case Graphics.LINE_TO:
                path.push(buffer[idx++], buffer[idx++]);
                break;

            case Graphics.CURVE_TO:
                path.push(buffer[idx++], buffer[idx++], buffer[idx++], buffer[idx++]);
                break;

            case Graphics.ARC:
                path.push(buffer[idx++], buffer[idx++], buffer[idx++]);
                break;

            case Graphics.CLOSE_PATH:
            case Graphics.END_STROKE:
                break;

            case Graphics.FILL_STYLE:
                idx += 4;
                order.push("fill");
                fills.push(path);
                break;

            case Graphics.END_FILL:
                break;

            case Graphics.STROKE_STYLE:
                idx += 8;
                order.push("stroke");
                break;

            default:
                throw new Error(`unknown command at ${idx - 1}`);

        }
    }
    return { order, fills };
};

describe("Graphics.js test", () =>
{
    it("塗りより前に描いた線は、塗りより先に描く", () =>
    {
        const { graphics } = new Shape();
        graphics
            .lineStyle(2, 0).drawRect(10, 10, 20, 20)
            .beginFill(0xff0000).drawRect(50, 50, 20, 20).endFill();

        expect(parse(graphics.buffer).order.slice(0, 2)).toEqual(["stroke", "fill"]);
    });

    it("同じ経路の塗りと線は、塗り、線の順に描く", () =>
    {
        const { graphics } = new Shape();
        graphics
            .beginFill(0xff0000).lineStyle(2, 0)
            .drawRect(10, 10, 20, 20)
            .endFill().endLine();

        expect(parse(graphics.buffer).order).toEqual(["fill", "stroke"]);
    });

    it("描画済みの図形に四角を描き足すと、変更が伝わる", () =>
    {
        const shape = new Shape();
        shape.graphics.beginFill(0xff0000).drawRect(10, 10, 20, 20).endFill();
        const length = shape.graphics.buffer.length;
        shape.changed = false;

        shape.graphics.beginFill(0x0000ff).drawRect(50, 50, 20, 20).endFill();

        expect(shape.changed).toBe(true);
        expect(shape.graphics.buffer.length).toBeGreaterThan(length);
    });

    it("線を付けたまま 2 つ目に描いた閉じていない三角形も、始点から塗る", () =>
    {
        const { graphics } = new Shape();
        graphics.lineStyle(2, 0)
            .beginFill(0x0000ff).moveTo(10, 10).lineTo(80, 10).lineTo(10, 80).endFill()
            .beginFill(0xff0000).moveTo(210, 10).lineTo(280, 10).lineTo(210, 80).endFill();

        const { fills } = parse(graphics.buffer);
        expect(fills.length).toBe(2);
        expect(fills[1].slice(0, 6)).toEqual([210, 10, 280, 10, 210, 80]);
    });

    it("中心が原点の円に続けて四角を描いても、円の半径は変わらない", () =>
    {
        const { graphics } = new Shape();
        graphics.beginFill(0xff0000).drawCircle(0, 0, 40).drawRect(100, 100, 20, 20).endFill();

        const buffer = Array.from(graphics.buffer);
        const arc = buffer.lastIndexOf(Graphics.ARC, buffer.indexOf(100));
        expect(buffer.slice(arc, arc + 4)).toEqual([Graphics.ARC, 0, 0, 40]);
    });

    it("描画済みの図形に円を描き足すと、変更が伝わる", () =>
    {
        const shape = new Shape();
        shape.graphics.beginFill(0xff0000).drawRect(10, 10, 20, 20).endFill();
        expect(shape.graphics.buffer.length).toBeGreaterThan(0);
        shape.changed = false;

        shape.graphics.beginFill(0x0000ff).drawCircle(60, 60, 10).endFill();

        expect(shape.changed).toBe(true);
    });

    it("線のパスが移動で終わっていても、塗りの始点が欠けない。続けた移動は最後の 1 つだけを残す", () =>
    {
        const { graphics } = new Shape();
        graphics.lineStyle(2, 0).moveTo(5, 5).beginFill(0xff0000)
            .moveTo(1, 1).moveTo(10, 10).lineTo(80, 10).lineTo(10, 80).endFill().endLine();

        const { fills } = parse(graphics.buffer);
        expect(fills[0]).toEqual([10, 10, 80, 10, 10, 80, 10, 10]);
    });

    it("clear した後と、複製した図形でも、始点から塗る", () =>
    {
        const { graphics } = new Shape();
        const triangle = (target: Graphics): Graphics =>
            target.moveTo(10, 10).lineTo(80, 10).lineTo(10, 80).endFill();
        graphics.lineStyle(2, 0).beginFill(0xff0000).moveTo(1, 1);
        const clone = graphics.clone();
        triangle(clone);
        expect(parse(clone.buffer).fills[0].slice(0, 2)).toEqual([10, 10]);

        graphics.clear().lineStyle(2, 0).beginFill(0xff0000);
        triangle(graphics);
        expect(parse(graphics.buffer).fills[0].slice(0, 2)).toEqual([10, 10]);
    });
});

describe("描き始めの位置", () =>
{
    /**
     * 始点を省いた描き方と、省かずに書いた描き方で、命令と範囲が同じになることを確かめる
     */
    const same = (omitted: (graphics: Graphics) => unknown, explicit: (graphics: Graphics) => unknown): void =>
    {
        const actual   = new Graphics();
        const expected = new Graphics();
        omitted(actual);
        explicit(expected);
        expect(Array.from(actual.buffer)).toEqual(Array.from(expected.buffer));
        expect([actual.xMin, actual.xMax, actual.yMin, actual.yMax])
            .toEqual([expected.xMin, expected.xMax, expected.yMin, expected.yMax]);
    };

    const draws: [string, (graphics: Graphics) => Graphics][] = [
        ["lineTo", (graphics) => graphics.lineTo(50, 10).lineTo(50, 60)],
        ["curveTo", (graphics) => graphics.curveTo(50, 10, 50, 60).lineTo(10, 60)],
        ["cubicCurveTo", (graphics) => graphics.cubicCurveTo(20, 10, 50, 30, 50, 60).lineTo(10, 60)]
    ];
    for (const [name, draw] of draws) {
        it(`moveTo を省いた ${name} は、(0, 0) から描く`, () =>
        {
            same(
                (graphics) => draw(graphics.lineStyle(4, 0)),
                (graphics) => draw(graphics.lineStyle(4, 0).moveTo(0, 0))
            );
            same(
                (graphics) => draw(graphics.beginFill(0)).endFill(),
                (graphics) => draw(graphics.beginFill(0).moveTo(0, 0)).endFill()
            );
            same(
                (graphics) => draw(graphics.beginFill(0).lineStyle(4, 0)).endFill(),
                (graphics) => draw(graphics.beginFill(0).lineStyle(4, 0).moveTo(0, 0)).endFill()
            );
        });
    }

    it("塗りの前に決めた位置から描く", () =>
    {
        const draw = (graphics: Graphics): Graphics => graphics.lineTo(90, 70).lineTo(10, 70).endFill();
        same(
            (graphics) => draw(graphics.moveTo(30, 20).beginFill(0)),
            (graphics) => draw(graphics.beginFill(0).moveTo(30, 20))
        );
        // 何も描かずに塗りを始め直しても、位置を引き継ぐ
        same(
            (graphics) => draw(graphics.beginFill(0xff0000).moveTo(30, 20).beginFill(0)),
            (graphics) => draw(graphics.beginFill(0).moveTo(30, 20))
        );
    });

    it("閉じていない図形が続くとき、最後の図形はその始点へ戻して閉じる", () =>
    {
        const graphics = new Graphics();
        graphics.beginFill(0)
            .moveTo(0, 0).lineTo(80, 0).lineTo(0, 80)
            .moveTo(200, 60).lineTo(200, 140).lineTo(120, 140)
            .endFill();
        expect(parse(graphics.buffer).fills[0].slice(-2)).toEqual([200, 60]);

        // 円で終わるときは、円の右端へ戻す
        const circles = new Graphics();
        circles.beginFill(0).moveTo(0, 0).lineTo(80, 0).lineTo(0, 80).drawCircle(200, 100, 20).endFill();
        expect(parse(circles.buffer).fills[0].slice(-2)).toEqual([220, 100]);
    });

    it("lineGradientStyle は、位置と、それまでに描いた線を残す", () =>
    {
        const gradient = (graphics: Graphics): Graphics =>
            graphics.lineGradientStyle("linear", [0, 0xffffff], [1, 1], [0, 255]);
        same(
            (graphics) => gradient(graphics.lineStyle(4, 0).moveTo(20, 20)).lineTo(90, 20),
            (graphics) => gradient(graphics.lineStyle(4, 0)).moveTo(20, 20).lineTo(90, 20)
        );
        same(
            (graphics) => gradient(graphics.lineStyle(4, 0).moveTo(20, 20).lineTo(90, 20)).lineTo(90, 80),
            (graphics) => gradient(
                graphics.lineStyle(4, 0).moveTo(20, 20).lineTo(90, 20).endLine().lineStyle(4, 0)
            ).lineTo(90, 80)
        );
    });
});

describe("太さ 0 の線", () =>
{
    const same = (actual: Graphics, expected: Graphics): void =>
    {
        expect(Array.from(actual.buffer)).toEqual(Array.from(expected.buffer));
        expect([actual.xMin, actual.xMax, actual.yMin, actual.yMax])
            .toEqual([expected.xMin, expected.xMax, expected.yMin, expected.yMax]);
        expect(actual.$hasStroke).toBe(expected.$hasStroke);
    };

    it.each([0, -1, NaN])("lineStyle(%d) は、線を積まない", (thickness) =>
    {
        same(
            new Graphics().lineStyle(thickness).beginFill(0xff0000).drawRect(0, 0, 10, 10).endFill(),
            new Graphics().beginFill(0xff0000).drawRect(0, 0, 10, 10).endFill()
        );
    });

    it("太い線の途中で太さを 0 にしても、前の線は残り、後から線を戻せる", () =>
    {
        same(
            new Graphics().lineStyle(4).lineTo(50, 0).lineStyle(0).lineTo(90, 90).lineStyle(2).lineTo(20, 20),
            new Graphics().lineStyle(4).lineTo(50, 0).endLine().lineTo(90, 90).lineStyle(2).lineTo(20, 20)
        );
    });

    it("太さ 0 の後の lineGradientStyle() は、線を有効にしない", () =>
    {
        same(
            new Graphics().lineStyle(0).lineGradientStyle("linear", [0, 0], [1, 1], [0, 255]).lineTo(50, 50),
            new Graphics().lineTo(50, 50)
        );
    });

    it("太さを省くと、太さ 1 の線になる", () =>
    {
        same(new Graphics().lineStyle().lineTo(50, 50), new Graphics().lineStyle(1).lineTo(50, 50));
    });
});
