import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

test.describe("スライム (SlimeTenPuzzle)", () => {
    test("そのまま描いた絵と、描き直しで入れ替えた絵が同じになる", async ({ page }) => {
        await page.goto("/e2e/pages/shape/slime.html?scene=plain");
        await waitForRender(page);
        await expect(page).toHaveScreenshot("slime.png");

        // 描き直すとアトラスの中の置き場所が変わり、輪郭の丸めが 1 画素の範囲で変わる。
        // その分だけ許す (1 匹でも絵を取り違えれば、数千画素の差になる)
        await page.goto("/e2e/pages/shape/slime.html?scene=redraw");
        await waitForRender(page);
        await expect(page).toHaveScreenshot("slime.png", { "maxDiffPixels": 600 });
    });

    test("cacheAsBitmap を付けて、拡大・回転する", async ({ page }) => {
        await page.goto("/e2e/pages/shape/slime.html?scene=cache");
        await waitForRender(page);
        await expect(page).toHaveScreenshot("slime-cache.png");
    });
});
