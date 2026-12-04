import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

const RED = [200, 60, 40];
const WHITE = [255, 255, 255];

const expectColor = (actual: number[], expected: number[], label: string): void =>
{
    for (let i = 0; i < 3; i++) {
        expect(Math.abs(actual[i] - expected[i]), `${label}: ${actual} != ${expected}`).toBeLessThanOrEqual(2);
    }
};

test.describe("画面外のマスク", () => {

    // マスクが画面外だと「マスク無し」として扱われ、子が全部描かれていた
    test("マスクが画面外にあるコンテナは、子を描かない", async ({ page }) => {
        await page.goto("/e2e/pages/mask/offscreen-mask.html");
        await waitForRender(page);

        const probes = await page.evaluate(() => Reflect.get(window, "__PROBES__")) as Record<string, { "x": number; "y": number }>;
        expectColor(await readPixel(page, probes.outsideRight.x, probes.outsideRight.y), WHITE, "マスクが右の外");
        expectColor(await readPixel(page, probes.outsideTop.x, probes.outsideTop.y), WHITE, "マスクが上の外");
        // 比較用: 画面内のマスクは、内側だけ描く
        expectColor(await readPixel(page, probes.insideMask.x, probes.insideMask.y), RED, "画面内のマスクの内側");
        expectColor(await readPixel(page, probes.outsideMask.x, probes.outsideMask.y), WHITE, "画面内のマスクの外側");
    });
});
