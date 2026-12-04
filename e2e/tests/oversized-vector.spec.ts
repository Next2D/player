import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

const expectColor = (actual: number[], expected: number[], label: string): void =>
{
    for (let i = 0; i < 3; i++) {
        expect(Math.abs(actual[i] - expected[i]), `${label}: ${actual} != ${expected}`).toBeLessThanOrEqual(2);
    }
};

test.describe("アトラスの上限より大きいベクター", () => {

    // 上限を超えると、WebGPU は例外、WebGL はノードの確保が終わらず、描画が止まっていた
    test("大きく拡大した図形と文字も描き、後に続くものも描く", async ({ page }) => {
        await page.goto("/e2e/pages/shape/oversized-vector.html");
        await waitForRender(page);

        const probes = await page.evaluate(() => Reflect.get(window, "__PROBES__")) as Record<string, { "x": number; "y": number }>;
        expectColor(await readPixel(page, probes.big.x, probes.big.y), [200, 60, 40], "拡大した図形");
        expectColor(await readPixel(page, probes.text.x, probes.text.y), [40, 80, 200], "拡大した文字の背景");
        expectColor(await readPixel(page, probes.after.x, probes.after.y), [40, 180, 60], "後に続く図形");
    });
});
