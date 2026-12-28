import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

// 図形の範囲の中だが、塗りの外 (gap) も押す
const POINTS: Record<string, [number, number]> = {
    "left": [70, 70], "leftEdge": [25, 115], "gap": [170, 70], "gapEdge": [200, 30], "right": [270, 70], "rightEdge": [315, 25]
};

test.describe("グラデーションや画像を使った図形の当たり判定", () => {
    for (const style of ["solid", "linear2", "linear3", "linear8", "radial2", "bitmap", "bitmap0", "bitmap1", "bitmap2", "bitmap3"]) {
        for (const target of ["fill", "line"]) {
            test(`${style}-${target}`, async ({ page }) => {
                await page.goto(`/e2e/pages/pointer/hit-fill.html?scene=${style}-${target}`);
                await waitForRender(page);
                const rect = await page.evaluate(() => {
                    const { left, top, width } = document.querySelector("canvas")!.getBoundingClientRect();
                    return { left, top, "scale": width / 480 };
                });

                const result: Record<string, number> = {};
                for (const [name, [x, y]] of Object.entries(POINTS)) {
                    await page.evaluate(() => { (window as any).pressed = 0 });
                    await page.mouse.click(rect.left + x * rect.scale, rect.top + y * rect.scale);
                    result[name] = await page.evaluate(() => (window as any).pressed);
                    // ダブルクリックと見なされない間隔をあける
                    await page.waitForTimeout(350);
                }
                expect(result).toEqual({ "left": 1, "leftEdge": 1, "gap": 0, "gapEdge": 0, "right": 1, "rightEdge": 1 });
            });
        }
    }
});
