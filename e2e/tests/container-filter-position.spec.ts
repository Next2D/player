import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

const capture = async (page: Page, query: string): Promise<string> =>
{
    await page.goto(`/e2e/pages/filter/container-reuse-position.html?${query}`);
    await waitForRender(page);
    await page.waitForTimeout(200);
    return (await page.screenshot()).toString("base64");
};

/** 2 枚の絵の、色の値の最大の差 */
const getMaxDifference = (page: Page, first: string, second: string): Promise<number> =>
    page.evaluate(async (sources) => {
        const [a, b] = await Promise.all(sources.map(async (source) => {
            const image = new Image();
            image.src = `data:image/png;base64,${source}`;
            await image.decode();
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            return context.getImageData(0, 0, image.width, image.height).data;
        }));
        return a.reduce((max, value, idx) => Math.max(max, Math.abs(value - b[idx])), a.length === b.length ? 0 : 255);
    }, [first, second]);

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ "width": 480, "height": 320 });
});

for (const scene of ["normal", "alpha", "color", "add", "multiply", "mask", "edge"]) {
    test(`フィルター付きの入れ物は、使い回しても描き直しても同じ位置に描かれる (${scene})`, async ({ page }) => {
        const redrawn = await capture(page, `scene=${scene}&redraw`);
        const reused = await capture(page, `scene=${scene}`);
        // 半透明や色変換は、WebGPU では色変換と補間を 1 つのシェーダーで行うので、丸めの差だけは出る
        expect(await getMaxDifference(page, reused, redrawn)).toBeLessThanOrEqual(scene === "alpha" || scene === "color" ? 2 : 0);
    });
}
