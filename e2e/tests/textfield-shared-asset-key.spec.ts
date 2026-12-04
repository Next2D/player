import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

const BLUE = [40, 80, 200];
const YELLOW = [230, 200, 30];
const GREEN = [40, 180, 60];

const expectColor = (actual: number[], expected: number[], label: string): void =>
{
    for (let i = 0; i < 3; i++) {
        expect(Math.abs(actual[i] - expected[i]), `${label}: ${actual} != ${expected}`).toBeLessThanOrEqual(2);
    }
};

test.describe("同じアセットの TextField", () => {

    // アセットのキーをインスタンス間で共有していたので、片方の変更がもう片方の見た目と取り合っていた
    test("片方だけを変えると、それぞれの見た目で描く", async ({ page }) => {
        await page.goto("/e2e/pages/textfield/shared-asset-key.html");
        await waitForRender(page);

        const probes = await page.evaluate(() => Reflect.get(window, "__PROBES__")) as Record<string, { "x": number; "y": number }>;
        expectColor(await readPixel(page, probes.colorUnchanged.x, probes.colorUnchanged.y), BLUE, "背景色を変えていない方");
        expectColor(await readPixel(page, probes.colorChanged.x, probes.colorChanged.y), YELLOW, "背景色を変えた方");
        expectColor(await readPixel(page, probes.textUnchanged.x, probes.textUnchanged.y), BLUE, "文字を変えていない方");
        expectColor(await readPixel(page, probes.textChanged.x, probes.textChanged.y), GREEN, "文字を変えた方");
    });
});
