import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

const shot = async (page: Page): Promise<string> => (await page.screenshot()).toString("base64");

const open = async (page: Page, query: string): Promise<string> =>
{
    await page.goto(`/e2e/pages/container/instance-record-reuse.html?${query}`);
    await waitForRender(page);
    return shot(page);
};

/** 見て分かるほど違う画素の数と、塗られている画素の数 */
const compare = (page: Page, first: string, second: string): Promise<{ "different": number; "colored": number }> =>
    page.evaluate(async (sources) => {
        const [a, b] = await Promise.all(sources.map(async (source) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            return context.getImageData(0, 0, image.width, image.height).data;
        }));
        let different = 0;
        let colored = 0;
        for (let idx = 0; idx < a.length; idx += 4) {
            if (Math.max(Math.abs(a[idx] - b[idx]), Math.abs(a[idx + 1] - b[idx + 1]), Math.abs(a[idx + 2] - b[idx + 2])) > 0) {
                ++different;
            }
            if (Math.min(a[idx], a[idx + 1], a[idx + 2]) < 240) {
                ++colored;
            }
        }
        return { different, colored };
    }, [first, second]);

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ "width": 480, "height": 320 });
});

for (const op of [
    "none", "move", "move-parent", "order", "hide", "alpha", "remove", "add", "redraw", "text", "text-size",
    "shape-add", "shape-multiply", "shape-first-multiply", "box-screen", "box-layer-move",
    "shape-filter", "box-filter", "map-filter", "mask", "cache-clear", "cache-as-bitmap", "blink", "capture"
]) {
    test(`前の描画結果を使い回した後に変えても、使い回さずに描いた絵と同じになる (${op})`, async ({ page }) => {
        const off = await open(page, `op=${op}&off`);
        expect(await page.evaluate(() => (window as any).reused)).toBe(false);
        const reused = await open(page, `op=${op}`);
        expect(await page.evaluate(() => (window as any).reused)).toBe(true);
        const { different, colored } = await compare(page, off, reused);
        expect(colored).toBeGreaterThan(10000);
        expect(different).toBe(0);
    });
}

test("画面の大きさを変えて戻しても、前の描画結果のままにならない", async ({ page }) => {
    const shots: string[][] = [];
    for (const query of ["op=none&off", "op=none"]) {
        await page.setViewportSize({ "width": 480, "height": 320 });
        const list = [await open(page, query)];
        for (const [width, height] of [[300, 200], [480, 320]]) {
            await page.setViewportSize({ width, height });
            await page.waitForTimeout(300);
            await page.evaluate(() => (window as any).settle());
            await page.waitForTimeout(300);
            list.push(await shot(page));
        }
        shots.push(list);
    }
    expect(shots[1][1]).not.toBe(shots[1][0]);
    for (let idx = 0; idx < 3; ++idx) {
        expect((await compare(page, shots[0][idx], shots[1][idx])).different).toBe(0);
    }
});
