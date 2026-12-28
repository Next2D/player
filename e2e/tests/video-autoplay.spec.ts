import { test, expect } from "@playwright/test";

test("自動再生の動画は、再生に合わせて絵が変わり続ける", async ({ page }) => {
    await page.goto("/e2e/pages/video/autoplay.html");
    await page.waitForFunction(() => (window as any).video?.loaded && !(window as any).video.paused);
    // 動画は約 1 秒しか無いので、調べている間に終わらないよう、ゆっくり再生する
    await page.evaluate(() => { (window as any).video.$videoElement.playbackRate = 0.2 });
    await page.waitForTimeout(300);

    const canvas = page.locator("canvas");
    const time = (): Promise<number> => page.evaluate(() => (window as any).video.$videoElement.currentTime);
    const startTime = await time();
    const images = new Set<string>();
    for (let count = 0; count < 5; ++count) {
        images.add((await canvas.screenshot()).toString("base64"));
        await page.waitForTimeout(300);
    }

    expect(await time()).not.toBe(startTime);
    expect(images.size).toBeGreaterThan(2);
});
