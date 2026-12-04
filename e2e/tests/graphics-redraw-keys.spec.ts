import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

const RED = [200, 60, 40];
const GREEN = [40, 180, 60];
const BLUE = [40, 80, 200];
const YELLOW = [230, 200, 30];

const expectColor = (actual: number[], expected: number[], label: string): void =>
{
    for (let i = 0; i < 3; i++) {
        expect(Math.abs(actual[i] - expected[i]), `${label}: ${actual} != ${expected}`).toBeLessThanOrEqual(2);
    }
};

test.describe("描かれた後の図形の描き換え", () => {

    test.beforeEach(async ({ page }) => {
        await page.goto("/e2e/pages/shape/graphics-redraw-keys.html");
        await waitForRender(page);
    });

    const probe = async (page: import("@playwright/test").Page, name: string): Promise<number[]> =>
    {
        const probes = await page.evaluate(() => Reflect.get(window, "__PROBES__")) as Record<string, { "x": number; "y": number }>;
        return readPixel(page, probes[name].x, probes[name].y);
    };

    // clear() せずに描き足すと、変更が伝わらず古いキャッシュのまま描かれていた
    test("clear() せずに描き足した部分が描かれる", async ({ page }) => {
        expectColor(await probe(page, "addedOriginal"), RED, "元の四角");
        expectColor(await probe(page, "addedNew"), GREEN, "描き足した四角");
    });

    // 描き換えた Shape もアセットのキーのままで、同じアセットの別の Shape とキャッシュを取り合っていた
    test("同じアセットの片方だけを描き換えると、それぞれの絵で描かれる", async ({ page }) => {
        expectColor(await probe(page, "assetUnchanged"), BLUE, "描き換えていない方");
        expectColor(await probe(page, "assetChanged"), YELLOW, "描き換えた方");
    });
});
