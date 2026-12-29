import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

const capture = async (page: Page, query: string, move = 0): Promise<string> =>
{
    await page.goto(`/e2e/pages/filter/oversized-filter.html?${query}`);
    await waitForRender(page);
    await page.waitForTimeout(400);
    if (move) {
        await page.evaluate((x) => (window as any).moveTarget(x), move);
        await page.waitForTimeout(200);
    }
    return (await page.screenshot()).toString("base64");
};

/** 色が大きく違う画素の数。縁のぼやけの分は、少しだけ許す */
const countDifferent = (page: Page, first: string, second: string): Promise<number> =>
    page.evaluate(async (sources) => {
        const [a, b] = await Promise.all(sources.map(async (source) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            return context.getImageData(0, 0, image.width, image.height).data;
        }));
        let count = 0;
        for (let idx = 0; idx < a.length; idx += 4) {
            count += +(Math.max(...[0, 1, 2].map((offset) => Math.abs(a[idx + offset] - b[idx + offset]))) > 24);
        }
        return count;
    }, [first, second]);

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ "width": 480, "height": 320 });
});

test.describe("上限より大きいフィルター付きの図形と文字", () => {

    // 縁は 1 画素が数画素に引き伸ばされるので、縁の長さ (約 320 画素) の数倍までは違ってよい。
    // 回転すると、描いた絵を写し直す分だけ、さらにぼやける。
    // 背景が白なので、乗算はブレンド無しと同じ絵になる
    for (const query of [
        "kind=shape", "kind=text", "kind=shape&rotation=30", "kind=text&rotation=30",
        "kind=shape&alpha=0.5", "kind=shape&blend=multiply", "kind=shape&nest", "kind=shape&scale=90"
    ]) {
        test(`フィルター無しと同じ位置と大きさで描く (${query})`, async ({ page }) => {
            const plain = await capture(page, query.replace("&blend=multiply", ""));
            const filtered = await capture(page, `${query}&filter=color`);
            expect(await countDifferent(page, plain, filtered)).toBeLessThan(320 * (query.includes("rotation") ? 8 : 4));
        });
    }

    test("動かして前の結果を使い回しても、同じ位置と大きさで描く", async ({ page }) => {
        const plain = await capture(page, "kind=shape", -60);
        const filtered = await capture(page, "kind=shape&filter=color", -60);
        expect(await countDifferent(page, plain, filtered)).toBeLessThan(320 * 4);
    });

    test("光彩が、縁の外側に拡大率に合った幅で出る", async ({ page }) => {
        await capture(page, "kind=shape&scale=90&filter=glow");
        const pixels = await page.evaluate(async (source) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            return [290, 312, 440].map((x) => [...context.getImageData(x, 60, 1, 1).data.slice(0, 3)]);
        }, (await page.screenshot()).toString("base64"));
        const [inside, glow, outside] = pixels;
        expect(inside[0] - inside[1]).toBeGreaterThan(100);
        expect(glow[1] - glow[0]).toBeGreaterThan(60);
        expect(Math.min(...outside)).toBeGreaterThan(240);
    });
});
