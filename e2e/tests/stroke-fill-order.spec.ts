import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

const WHITE  = [255, 255, 255];
const STROKE = [0x22, 0x30, 0x3A];

type Point = { "x": number; "y": number };

const expectColor = (actual: number[], expected: number[], label: string): void =>
{
    for (let i = 0; i < 3; i++) {
        expect(Math.abs(actual[i] - expected[i]), `${label}: ${actual} != ${expected}`).toBeLessThanOrEqual(8);
    }
};

test.describe("線と塗りの描画順", () => {

    // 線を有効にしたまま塗りを続けると、先のパスの線がまとめて最後に描かれ、後の塗りの上に出ていた
    test("後から描いた塗りは、先に描いた線を隠す", async ({ page }) => {
        await page.goto("/e2e/pages/shape/stroke-fill-order.html");
        await waitForRender(page);

        const probes = await page.evaluate(() => Reflect.get(window, "__PROBES__")) as { "hidden": Point[]; "visible": Point[] };
        const hiddenLabels  = ["吹き出し内の尻尾の左線", "吹き出し内の尻尾の右線", "塗りの下の線"];
        const visibleLabels = ["吹き出し外の尻尾の左線", "吹き出し外の尻尾の右線", "塗りの外の線"];

        for (const [index, probe] of probes.visible.entries()) {
            expectColor(await readPixel(page, probe.x, probe.y), STROKE, visibleLabels[index]);
        }
        for (const [index, probe] of probes.hidden.entries()) {
            expectColor(await readPixel(page, probe.x, probe.y), WHITE, hiddenLabels[index]);
        }
    });
});
