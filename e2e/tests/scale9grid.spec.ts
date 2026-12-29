import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

/** region と、そこから shift だけ離れた所を比べ、limit より色が違う画素の数と、描かれている画素の数を返す */
const compare = (
    page: Page, source: string, region: number[], shift: number[], limit: number
): Promise<{ "different": number; "drawn": number }> =>
    page.evaluate(async ({ source, region, shift, limit }) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        context.drawImage(image, 0, 0);
        const [x, y, width, height] = region;
        const a = context.getImageData(x, y, width, height).data;
        const b = context.getImageData(x + shift[0], y + shift[1], width, height).data;
        let different = 0;
        let drawn = 0;
        for (let idx = 0; idx < a.length; idx += 4) {
            different += +(Math.max(...[0, 1, 2].map((offset) => Math.abs(a[idx + offset] - b[idx + offset]))) > limit);
            drawn += +(b[idx] + b[idx + 1] + b[idx + 2] < 700);
        }
        return { different, drawn };
    }, { source, region, shift, limit });

const open = async (page: Page, path: string, height: number): Promise<string> =>
{
    await page.setViewportSize({ "width": 480, height });
    await page.goto(path);
    await waitForRender(page);
    await page.waitForTimeout(400);
    return (await page.screenshot()).toString("base64");
};

// 縁の滑らかさは描く場所で少し変わるので、縁の画素は、半分より大きく違うものだけを数える
test.describe("9 分割の図形", () => {

    for (const scale of [1, 0.75]) {
        test(`引き伸ばしても角の形と模様が変わらない (親の拡大率 ${scale})`, async ({ page }) => {
            const source = await open(page, `/e2e/pages/shape/scale9grid-fill.html?scale=${scale}`, 400);
            const regions = await page.evaluate("__regions") as Record<string, number[]>;
            for (const [name, region] of Object.entries(regions)) {
                const { different, drawn } = await compare(
                    page, source, region.map((v) => Math.round(v * scale)), [240 * scale, 0], 128
                );
                expect.soft(drawn, `${name}: 描かれている`).toBeGreaterThan(200);
                expect.soft(different, `${name}: 違う画素`).toBeLessThanOrEqual(4);
            }
        });
    }

    test("文字のスクロールバーが、角丸の棒になる", async ({ page }) => {
        const source = await open(page, "/e2e/pages/textfield/scroll-bar.html", 320);
        const bars = await page.evaluate("__bars") as { "region": number[]; "shift": number[] }[];
        expect(bars.length).toBe(6);
        for (const [idx, { region, shift }] of bars.entries()) {
            const { different, drawn } = await compare(page, source, region, shift, 24);
            expect.soft(drawn, `${idx}: 描かれている`).toBeGreaterThan(20);
            // 9 分割では長さを画素に切り上げるので、端の 1 列 (3〜4 画素) は違うことがある
            expect.soft(different, `${idx}: 違う画素`).toBeLessThanOrEqual(4);
        }
    });
});
