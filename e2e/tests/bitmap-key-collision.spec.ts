import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

const expectColor = (actual: number[], expected: number[], label: string): void =>
{
    for (let i = 0; i < 3; i++) {
        expect(Math.abs(actual[i] - expected[i]), `${label}: ${actual} != ${expected}`).toBeLessThanOrEqual(2);
    }
};

test.describe("画像のキャッシュID", () => {

    // 24bit のハッシュが同じになる 2 枚の画像が、同じテクスチャで描かれていた
    test("ハッシュが同じになる別々の画像を、それぞれの色で描く", async ({ page }) => {
        await page.goto("/e2e/pages/shape/bitmap-key-collision.html");
        await waitForRender(page);

        const probes = await page.evaluate(() => Reflect.get(window, "__PROBES__")) as Record<string, { "x": number; "y": number }>;
        expectColor(await readPixel(page, probes.blue.x, probes.blue.y), [0, 0, 120], "青の画像");
        expectColor(await readPixel(page, probes.green.x, probes.green.y), [8, 248, 8], "緑の画像");
    });
});
