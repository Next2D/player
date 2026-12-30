import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

/** 青い範囲の幅と高さ。縁の半端な画素は、濃さの分だけ数える */
const measure = async (page: Page, query: string): Promise<{ "width": number; "height": number }> =>
{
    await page.goto(`/e2e/pages/shape/raster-scale-drift.html?${query}`);
    await waitForRender(page);
    const source = (await page.screenshot()).toString("base64");
    return page.evaluate(async (source) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        context.drawImage(image, 0, 0);
        const { data, width, height } = context.getImageData(0, 0, image.width, image.height);
        const cover = (x: number, y: number): number => 1 - data[(y * width + x) * 4] / 255;
        const sum = (length: number, get: (idx: number) => number): number =>
            Array.from({ length }, (_, idx) => get(idx)).reduce((total, value) => total + value, 0);
        return {
            "width": sum(width, (x) => cover(x, 40)),
            "height": sum(height, (y) => cover(100, y))
        };
    }, source);
};

for (const type of [
    "shape", "rotate", "cache", "batch", "text", "redraw",
    "filter", "filter-rotate", "filter-text", "filter-cache", "filter-cache-text"
]) {
    test(`倍率を少し変えたとき、使い回した絵が正しい大きさで表示される (${type})`, async ({ page }) => {
        await page.setViewportSize({ "width": 600, "height": 600 });
        const direct  = await measure(page, `type=${type}&direct`);
        const drifted = await measure(page, `type=${type}`);

        expect(Math.max(direct.width, direct.height)).toBeGreaterThan(500);
        expect(Math.abs(drifted.width  - direct.width)).toBeLessThan(1);
        expect(Math.abs(drifted.height - direct.height)).toBeLessThan(1);
    });
}
