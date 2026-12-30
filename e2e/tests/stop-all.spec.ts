import { test, expect } from "@playwright/test";

test("SoundMixer.stopAll は、再生中のサウンドと動画をすべて止める", async ({ page }) => {
    await page.goto("/e2e/pages/media/stop-all.html");
    await page.waitForFunction(() => !!(window as any).stopAllResult);

    // canLoop は再生中だけ true
    expect(await page.evaluate(() => (window as any).stopAllResult)).toEqual({
        "before": { "sounds": Array(5).fill(true), "videos": Array(4).fill(true) },
        "after": { "sounds": Array(5).fill(false), "videos": Array(4).fill(false) }
    });
});
