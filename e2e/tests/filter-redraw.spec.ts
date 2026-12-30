import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

test.describe("フィルターを付けた図形の描き直し", () => {
    for (const scene of ["color", "size", "filter", "value"]) {
        test(`最初からその状態で描いた絵と同じになる (${scene})`, async ({ page }) => {
            await page.goto(`/e2e/pages/filter/redraw.html?scene=${scene}`);
            await waitForRender(page);
            const actual: number[][] = [];
            const expected: number[][] = [];
            for (const [x, y] of [[72, 130], [80, 92], [84, 104], [110, 130], [145, 130], [160, 150], [110, 185]]) {
                actual.push(await readPixel(page, x, y));
                expected.push(await readPixel(page, x + 240, y));
            }
            expect(actual).toEqual(expected);
        });
    }
});
