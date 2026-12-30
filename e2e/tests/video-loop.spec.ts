import type { Page } from "@playwright/test";
import { test, expect } from "@playwright/test";

const open = async (page: Page, loop: boolean): Promise<void> => {
    await page.goto(`/e2e/pages/video/loop.html?loop=${loop ? 1 : 0}`);
    await page.waitForFunction(() => (window as any).video?.loaded && !(window as any).video.paused);
};

test.describe("動画の再生", () => {

    test("loop を付けた動画は、終わるたびに先頭へ戻って再生を続ける", async ({ page }) => {
        await open(page, true);
        await page.waitForFunction(() => (window as any).counts.ended >= 3, undefined, { "timeout": 15000 });

        // 4 周目以降も、時刻と絵が動いている
        const canvas = page.locator("canvas");
        const times = new Set<number>();
        const images = new Set<string>();
        for (let count = 0; count < 6; ++count) {
            times.add(await page.evaluate(() => (window as any).video.$videoElement.currentTime));
            images.add((await canvas.screenshot()).toString("base64"));
            await page.waitForTimeout(170);
        }
        expect(times.size).toBeGreaterThan(3);
        expect(images.size).toBeGreaterThan(2);
        expect(await page.evaluate(() => (window as any).video.paused)).toBe(false);
    });

    test("loop の途中で pause すると、先頭へ戻らずに止まったままになる", async ({ page }) => {
        await open(page, true);
        await page.evaluate(() => { (window as any).video.addEventListener("ended", () => (window as any).video.pause()) });
        await page.waitForFunction(() => (window as any).video.paused, undefined, { "timeout": 15000 });
        await page.waitForTimeout(500);
        expect(await page.evaluate(() => (window as any).video.$videoElement.paused
            || (window as any).video.$videoElement.ended)).toBe(true);
        expect(await page.evaluate(() => (window as any).counts.ended)).toBe(1);
    });

    test("loop を付けない動画は、最後で止まる", async ({ page }) => {
        await open(page, false);
        await page.waitForFunction(() => (window as any).video.ended, undefined, { "timeout": 15000 });
        await page.waitForTimeout(500);
        expect(await page.evaluate(() => [(window as any).video.paused, (window as any).counts.ended])).toEqual([true, 1]);
    });

    test("currentTime が、再生中・一時停止・終了のどれでも、実際の再生位置を指す", async ({ page }) => {
        await open(page, false);
        const read = (): Promise<number[]> => page.evaluate(() => [
            (window as any).video.currentTime, (window as any).video.$videoElement.currentTime
        ]);

        // 毎フレーム更新するので、差は数フレーム以内
        await page.waitForFunction(() => (window as any).video.$videoElement.currentTime > 0.3);
        const playing = await read();
        expect(playing[0]).toBeGreaterThan(0.1);
        expect(Math.abs(playing[0] - playing[1])).toBeLessThan(0.2);

        await page.evaluate(() => { (window as any).video.pause() });
        const paused = await read();
        expect(paused[0]).toBeCloseTo(paused[1], 1);

        await page.evaluate(() => (window as any).video.play());
        await page.waitForFunction(() => (window as any).video.ended, undefined, { "timeout": 15000 });
        const ended = await read();
        expect(ended[0]).toBeCloseTo(ended[1], 2);
        expect(ended[0]).toBeGreaterThan(0.5);
    });

    test("pause の直後に play しても、毎フレームの更新は 1 回のまま", async ({ page }) => {
        await open(page, false);
        const perFrame = await page.evaluate(async () => {
            const { video, counts } = window as any;
            video.$videoElement.playbackRate = 0.1;
            const frame = (): Promise<void> => new Promise((resolve) => { requestAnimationFrame(() => resolve()) });
            for (let count = 0; count < 5; ++count) {
                video.pause();
                await video.play();
            }
            await frame();
            await frame();
            const start = counts.play;
            for (let count = 0; count < 30; ++count) {
                await frame();
            }
            return (counts.play - start) / 30;
        });
        expect(perFrame).toBeCloseTo(1, 0);
    });
});
