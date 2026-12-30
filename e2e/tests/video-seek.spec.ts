import type { Page } from "@playwright/test";
import { test, expect } from "@playwright/test";

const shot = async (page: Page): Promise<string> =>
    (await page.locator("canvas").screenshot()).toString("base64");

test("一時停止中に seek すると、その位置の絵に変わる", async ({ page }) => {
    await page.goto("/e2e/pages/video/loop.html?loop=0");
    await page.waitForFunction(() => (window as any).video?.loaded
        && (window as any).video.$videoElement.currentTime > 0.2);
    await page.evaluate(() => { (window as any).video.pause() });
    await page.waitForTimeout(300);
    const paused = await shot(page);

    await page.evaluate(() => { (window as any).video.seek(0.8) });
    await page.waitForTimeout(500);
    const sought = await shot(page);

    // 位置を動かして戻し、描き直しを強制した絵と同じになる
    await page.evaluate(() => {
        (window as any).video.x = 1;
        (window as any).video.x = 0;
    });
    await page.waitForTimeout(300);
    expect(sought === await shot(page)).toBe(true);
    expect(sought === paused).toBe(false);
    expect(await page.evaluate(() => (window as any).video.paused)).toBe(true);
});
