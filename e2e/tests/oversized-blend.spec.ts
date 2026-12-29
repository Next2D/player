import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

/** 画面の 5 点 (左上・左下・中央上・中央下・図形の外) と、後に描く図形の色 */
const readColors = async (page: Page, query: string): Promise<number[][]> =>
{
    await page.setViewportSize({ "width": 480, "height": 320 });
    await page.goto(`/e2e/pages/blendmode/oversized-blend.html?${query}`);
    await waitForRender(page);
    await page.waitForTimeout(400);
    return page.evaluate(async (source) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        context.drawImage(image, 0, 0);
        return [[60, 80], [60, 240], [280, 80], [280, 240], [450, 100], [440, 280]]
            .map(([x, y]) => [...context.getImageData(x, y, 1, 1).data.slice(0, 3)]);
    }, (await page.screenshot()).toString("base64"));
};

const expectColors = (actual: number[][], expected: number[][]): void =>
{
    const max = Math.max(...actual.flatMap((color, idx) => color.map((value, i) => Math.abs(value - expected[idx][i]))));
    expect(max, `${JSON.stringify(actual)} != ${JSON.stringify(expected)}`).toBeLessThanOrEqual(3);
};

// 背景は左が黄 (255,255,0)、右が水色 (0,255,255)。図形は上が (255,128,255)、下が (128,255,128)
const outside = [[0, 255, 255], [40, 180, 60]];
const multiply = [[255, 128, 0], [128, 255, 0], [0, 128, 255], [0, 255, 128], ...outside];

test.describe("上限より大きいものを、背景を読むブレンドで重ねる", () => {

    for (const query of [
        "kind=shape", "kind=bitmap", "kind=shape&scale=90", "kind=shape&scale=20",
        "scale=1&size=1000", "scale=1&size=1000&blend=multiply&shift=0.5",
        "kind=shape&filter", "kind=bitmap&filter"
    ]) {
        test(`乗算の色と位置が正しい (${query})`, async ({ page }) => {
            expectColors(await readColors(page, query), multiply);
        });
    }

    test("文字も正しく重なる", async ({ page }) => {
        const upper = [[255, 128, 0], [255, 128, 0], [0, 128, 255], [0, 128, 255], ...outside];
        expectColors(await readColors(page, "kind=text"), upper);
    });

    test("差の絶対値でも正しく重なる", async ({ page }) => {
        expectColors(await readColors(page, "blend=difference"), [
            [0, 127, 255], [127, 0, 128], [255, 127, 0], [128, 0, 127], ...outside
        ]);
    });

    test("回転していても、小さく描いたときと同じ絵になる", async ({ page }) => {
        // 回転の中心 (360, 160) から見て左下が下の色、右上が上の色になる角度
        expectColors(
            await readColors(page, "rotation=30"),
            await readColors(page, "rotation=30&scale=20")
        );
    });
});
