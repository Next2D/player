import { execute } from "./GraphicsCalcStrokeBoundsUseCase";
import { strokeOutlineGenerateUseCase } from "@next2d/render-queue";
import type { ICapsStyle } from "../../interface/ICapsStyle";
import type { IJointStyle } from "../../interface/IJointStyle";
import { Graphics } from "../../Graphics";
import { describe, expect, it } from "vitest";

type IPoint = (number | boolean)[];

const CAPS: ICapsStyle[] = ["none", "round", "square"];
const JOINTS: IJointStyle[] = ["bevel", "miter", "round"];

/**
 * 描画と同じ計算で線の外周を作り、その範囲を細かく調べる
 */
const paintedBounds = (
    path: IPoint, width: number, joints: number, caps: number, miter_limit: number
): number[] => {
    const bounds = [Infinity, Infinity, -Infinity, -Infinity];
    const add = (x: number, y: number): void => {
        bounds[0] = Math.min(bounds[0], x);
        bounds[1] = Math.min(bounds[1], y);
        bounds[2] = Math.max(bounds[2], x);
        bounds[3] = Math.max(bounds[3], y);
    };
    for (const outline of strokeOutlineGenerateUseCase(path as never, width / 2, 20, joints, caps, miter_limit)) {
        const points = outline as number[];
        for (let idx = 0; idx < points.length; idx += 3) {
            if (!points[idx + 2]) {
                add(points[idx], points[idx + 1]);
                continue;
            }
            const [x0, y0] = [points[idx - 3], points[idx - 2]];
            const [x2, y2] = [points[idx + 3], points[idx + 4]];
            for (let t = 0; t <= 1; t += 0.05) {
                add(
                    (1 - t) ** 2 * x0 + 2 * (1 - t) * t * points[idx] + t * t * x2,
                    (1 - t) ** 2 * y0 + 2 * (1 - t) * t * points[idx + 1] + t * t * y2
                );
            }
        }
    }
    return bounds;
};

/**
 * 毎回同じ並びになる乱数
 */
const createRandom = (seed: number): () => number =>
{
    let value = seed;
    return (): number => {
        value = Math.imul(value ^ value >>> 15, value | 1);
        value ^= value + Math.imul(value ^ value >>> 7, value | 61);
        value = value + 0x6D2B79F5 | 0;
        return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
};

describe("GraphicsCalcStrokeBoundsUseCase.js test", () =>
{
    it("the bounds match what the renderer paints, for lines and curves", () =>
    {
        const random = createRandom(20261228);
        const range = (size: number): number => Math.round(random() * size * 10) / 10;

        let missing = 0;
        let excess  = 0;
        let wide    = 0;
        const out = new Float64Array(4);
        for (let count = 0; count < 6000; ++count) {

            const caps   = count % 3;
            const joints = Math.floor(count / 3) % 3;
            const curved = count % 2 === 1;
            const width  = 1 + range(30);
            const miter  = 1 + range(9);
            const closed = random() < 0.3;

            const x = range(200);
            const y = range(200);
            const path: IPoint = [x, y, false];
            const lines: number[] = [9, 0, x, y];
            const length = 1 + Math.floor(random() * 4);
            for (let idx = 0; idx < length; ++idx) {
                const px = range(200);
                const py = range(200);
                if (curved && random() < 0.6) {
                    const cx = range(200);
                    const cy = range(200);
                    path.push(cx, cy, true, px, py, false);
                    lines.push(1, cx, cy, px, py);
                } else {
                    path.push(px, py, false);
                    lines.push(2, px, py);
                }
            }
            if (closed && length > 1) {
                path.push(x, y, false);
                lines.push(2, x, y);
            }

            const expected = paintedBounds(path, width, joints, caps, miter);
            const actual = execute(null, lines, width, CAPS[caps], JOINTS[joints], miter, out);
            for (let idx = 0; idx < 4; ++idx) {
                // 正なら足りない、負なら広すぎる
                const difference = idx < 2 ? actual[idx] - expected[idx] : expected[idx] - actual[idx];
                missing = Math.max(missing, difference);
                excess  = Math.max(excess, -difference - width / 2);
                if (difference < -0.2) {
                    ++wide;
                }
            }
        }

        // 描画側は曲線を画面上で 0.05px ほどの誤差で近似する
        expect(missing).toBeLessThan(0.1);
        // 描画側は鋭い折り返しの先を間引くことがあり、そのときだけ広めになる (太さの半分まで)
        expect(excess).toBeLessThanOrEqual(0);
        expect(wide / (6000 * 4)).toBeLessThan(0.01);
    });

    it("cubic curves are not cut off where they bulge", () =>
    {
        const out = execute(null, [9, 0, 0, 0, 3, 0, 100, 100, 100, 100, 0], 10, "none", "round", 0, new Float64Array(4));
        expect(Array.from(out)).toEqual([-5, 0, 105, 80]);
    });

    it("a circle has the same size on every side", () =>
    {
        const out = execute(null, [9, 0, 60, 50, 4, 50, 50, 10], 4, "round", "round", 0, new Float64Array(4));
        expect(Array.from(out)).toEqual([38, 38, 62, 62]);
    });

    it("without lines, xMin stays larger than xMax", () =>
    {
        const out = execute([9, 0, 0, 0, 2, 10, 0, 5, 0, 0, 0, 255, 7], null, 10, "none", "round", 0, new Float64Array(4));
        expect(out[0]).toBeGreaterThan(out[2]);
    });
});

describe("Graphics.js $renderBounds test", () =>
{
    const drawMiter = (graphics: Graphics): Graphics => graphics
        .lineStyle(40, 0, 1, "none", "miter", 10)
        .moveTo(160, 240).lineTo(240, 120).lineTo(320, 240);

    it("includes the tip of a miter join without changing xMin and the others", () =>
    {
        const graphics = drawMiter(new Graphics());
        const yMin = graphics.yMin;

        const bounds = graphics.$renderBounds as Float64Array;
        const tip = 120 - 20 * Math.hypot(80, 120) / 80;
        expect(bounds[1]).toBeCloseTo(tip, 6);
        expect(bounds[0]).toBe(graphics.xMin);
        expect(bounds[2]).toBe(graphics.xMax);
        expect(bounds[3]).toBe(graphics.yMax);
        expect(graphics.yMin).toBe(yMin);
        expect(yMin).toBeGreaterThan(tip);

        // 描きかけの線を終わらせず、確定した後も同じ値になる
        graphics.lineTo(400, 120);
        const pending = Array.from(graphics.$renderBounds as Float64Array);
        graphics.buffer;
        graphics.$strokeChanged = true;
        expect(Array.from(graphics.$renderBounds as Float64Array)).toEqual(pending);
    });

    it("is null when the shape's own bounds are enough", () =>
    {
        expect(new Graphics().lineStyle(10).drawRect(0, 0, 50, 50).$renderBounds).toBeNull();
        expect(new Graphics().lineStyle(10).drawCircle(50, 50, 20).$renderBounds).toBeNull();
        expect(new Graphics().beginFill(0).drawRect(0, 0, 50, 50).endFill().$renderBounds).toBeNull();
    });

    it("skips data after fills, gradient and other lines correctly", () =>
    {
        const graphics = new Graphics()
            .beginGradientFill("linear", [0, 1], [1, 1], [0, 255]).drawRect(200, 100, 50, 50).endFill()
            .lineStyle(4).lineGradientStyle("linear", [0, 1], [1, 1], [0, 255]).moveTo(200, 100).lineTo(210, 100).endLine();
        drawMiter(graphics).endLine();
        graphics.beginFill(0).drawRect(200, 200, 10, 10).endFill();
        const bounds = graphics.$renderBounds as Float64Array;
        expect(bounds[1]).toBeCloseTo(120 - 20 * Math.hypot(80, 120) / 80, 6);
    });

    it("follows clear, clone and later commands", () =>
    {
        const graphics = drawMiter(new Graphics());
        const clone = graphics.clone();
        expect(clone.$hasStroke).toBe(true);
        expect(Array.from(clone.$renderBounds as Float64Array))
            .toEqual(Array.from(graphics.$renderBounds as Float64Array));

        graphics.clear();
        expect(graphics.$hasStroke).toBe(false);

        drawMiter(graphics).endLine();
        expect(graphics.$hasStroke).toBe(true);
        expect(graphics.$renderBounds).not.toBeNull();
    });
});
