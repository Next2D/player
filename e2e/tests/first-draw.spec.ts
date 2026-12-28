import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

const BACKGROUND = [64, 128, 192];
const RED        = [200, 60, 40];
const GREEN      = [40, 160, 80];
const MULTIPLIED = [32, 64, 96];

// [左側 (125, 150)、右側 (175, 150)、離れた図形の位置 (300, 150)、図形の外 (50, 50)]
const SCENES: Record<string, number[][]> = {
    "empty": [BACKGROUND, BACKGROUND, BACKGROUND, BACKGROUND],
    "removed": [BACKGROUND, BACKGROUND, BACKGROUND, BACKGROUND],
    "shape": [RED, RED, BACKGROUND, BACKGROUND],
    "multiply": [MULTIPLIED, MULTIPLIED, BACKGROUND, BACKGROUND],
    "multiplyContainer": [MULTIPLIED, MULTIPLIED, BACKGROUND, BACKGROUND],
    "filter": [RED, RED, BACKGROUND, BACKGROUND],
    "mask": [RED, BACKGROUND, BACKGROUND, BACKGROUND],
    "maskTwice": [RED, BACKGROUND, GREEN, BACKGROUND],
    "maskMoved": [RED, BACKGROUND, BACKGROUND, BACKGROUND],
    "capture": [RED, RED, BACKGROUND, BACKGROUND]
};

// 乗算の丸めは方式で 1 だけ違うことがある
const expectColor = (actual: number[], expected: number[], message: string): void =>
{
    for (let idx = 0; idx < 3; ++idx) {
        expect(Math.abs(actual[idx] - expected[idx]), `${message}: ${actual} / ${expected}`).toBeLessThanOrEqual(1);
    }
};

test.describe("フレームで最初に描くもの", () => {
    for (const [scene, colors] of Object.entries(SCENES)) {
        test(scene, async ({ page }) => {
            await page.goto(`/e2e/pages/frame/first-draw.html?scene=${scene}`);
            await waitForRender(page);
            const points = [[125, 150], [175, 150], [300, 150], [50, 50]];
            for (let idx = 0; idx < points.length; ++idx) {
                const [x, y] = points[idx];
                expectColor(await readPixel(page, x, y), colors[idx], `(${x}, ${y})`);
            }

            if (scene === "capture") {
                const capture = await page.evaluate(() => Reflect.get(window, "__CAPTURE__")) as number[];
                expectColor(capture, GREEN, "capture");
                expect(capture[3]).toBe(255);
            }
        });
    }
});
