import type { Page } from "@playwright/test";
import { test, expect } from "@playwright/test";

/** 自動再生しない動画を置き、読み込みの前後の動きを確かめる */
const open = async (page: Page, mode: "" | "play" | "blocked" = ""): Promise<boolean> => {
    await page.goto("/e2e/pages/video/loop.html");
    await page.waitForFunction(() => (window as any).video?.loaded);
    return page.evaluate((mode) => {
        const old = (window as any).video;
        old.pause();
        const video = new (window as any).next2d.media.Video();
        old.parent.addChild(video);
        old.remove();
        (window as any).video = video;
        video.autoPlay = false;
        video.loop = true;
        video.src = "/e2e/fixtures/videos/movie.mp4";
        if (mode === "play") {
            void video.play();
        }
        if (mode === "blocked") {
            video.autoPlay = true;
            video.$videoElement.play = () => Promise.reject(new DOMException("blocked", "NotAllowedError"));
            video.addEventListener("complete", () => { (window as any).completed = true });
        }
        return video.loaded;
    }, mode);
};

const expectMoving = async (page: Page): Promise<void> => {
    await page.evaluate(() => { (window as any).video.$videoElement.playbackRate = 0.2 });
    await page.waitForTimeout(300);
    const canvas = page.locator("canvas");
    const times = new Set<number>();
    const images = new Set<string>();
    for (let count = 0; count < 5; ++count) {
        times.add(await page.evaluate(() => (window as any).video.currentTime));
        images.add((await canvas.screenshot()).toString("base64"));
        await page.waitForTimeout(300);
    }
    expect(times.size).toBeGreaterThan(2);
    expect(images.size).toBeGreaterThan(2);
};

test("読み込みが終わる前に play() しても、絵が変わり続ける", async ({ page }) => {
    expect(await open(page, "play")).toBe(false);
    await page.waitForFunction(() => (window as any).video.loaded);
    await expectMoving(page);
});

test("再生が拒否されたあとでも、もう一度 play() すれば再生できる", async ({ page }) => {
    await open(page);
    await page.waitForFunction(() => (window as any).video.loaded);
    const state = await page.evaluate(async () => {
        const { video } = window as any;
        const element = video.$videoElement;
        element.play = () => Promise.reject(new DOMException("blocked", "NotAllowedError"));
        const name = await video.play().then(() => "", (error: Error) => error.name);
        delete element.play;
        return [name, video.paused];
    });
    expect(state).toEqual(["NotAllowedError", true]);

    await page.evaluate(() => (window as any).video.play());
    await expectMoving(page);
});

test("自動再生が拒否されても、complete は届く", async ({ page }) => {
    expect(await open(page, "blocked")).toBe(false);
    await page.waitForFunction(() => (window as any).completed, undefined, { "timeout": 5000 });
    expect(await page.evaluate(() => (window as any).video.paused)).toBe(true);
});

test("ループの再生し直しが拒否されたら止まった状態になり、もう一度 play() できる", async ({ page }) => {
    await open(page);
    await page.waitForFunction(() => (window as any).video.loaded);
    await page.evaluate(async () => {
        const { video } = window as any;
        await video.play();
        video.$videoElement.play = () => Promise.reject(new DOMException("blocked", "NotAllowedError"));
    });
    await page.waitForFunction(() => (window as any).video.paused, undefined, { "timeout": 5000 });
    await page.evaluate(() => {
        delete (window as any).video.$videoElement.play;
        return (window as any).video.play();
    });
    await expectMoving(page);
});

test("captureToCanvas の videoSync は、再生や停止のイベントを届けずに、動画の絵を取り込む", async ({ page }) => {
    await open(page);
    const [types, painted, paused] = await page.evaluate(async () => {
        const { video, next2d } = window as any;
        const types: string[] = [];
        for (const type of ["play", "playing", "pause", "seek"]) {
            video.addEventListener(type, () => { types.push(type) });
        }
        const sprite = new next2d.display.Sprite();
        sprite.addChild(video);
        const canvas: HTMLCanvasElement = await next2d.captureToCanvas(sprite, { "videoSync": true });
        const copy = new OffscreenCanvas(canvas.width, canvas.height).getContext("2d")!;
        copy.drawImage(canvas, 0, 0);
        const { data } = copy.getImageData(0, 0, canvas.width, canvas.height);
        return [types, data.some((value, index) => index % 4 === 3 && value > 0), video.paused];
    });
    expect(types).toEqual([]);
    expect(painted).toBe(true);
    expect(paused).toBe(true);
});

test("videoSync は、読み込み済みの動画でも空の画像にならない", async ({ page }) => {
    await open(page);
    const painted = await page.evaluate(async () => {
        const { next2d } = window as any;
        const results: boolean[] = [];
        for (let count = 0; count < 8; ++count) {
            const video = new next2d.media.Video();
            video.autoPlay = false;
            await new Promise<void>((resolve) => {
                video.addEventListener("complete", () => { resolve() });
                video.src = "/e2e/fixtures/videos/movie.mp4";
            });
            await new Promise((resolve) => { setTimeout(resolve, 200) });
            const sprite = new next2d.display.Sprite();
            sprite.addChild(video);
            const canvas: HTMLCanvasElement = await next2d.captureToCanvas(sprite, { "videoSync": true });
            const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
            results.push(data.some((value, index) => index % 4 === 3 && value > 0));
        }
        return results;
    });
    expect(painted).toEqual(Array(8).fill(true));
});
