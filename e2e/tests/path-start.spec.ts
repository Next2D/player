import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

/**
 * moveTo を省いた描き始めや、線の種類を変えた後、CLOSE_PATH の後の描き始めの位置が失われると、形が変わる。
 * 始点と終点を省略せずに書いた絵と比べる。line-zero は、太さ 0 の線を endLine() で止めた絵と比べる
 */
const types: string[] = [
    "line", "line-curve", "line-cubic",
    "fill", "fill-curve", "fill-cubic", "fill-position", "fill-two",
    "gradient-position", "bitmap-position", "gradient-continue",
    "close-line", "close-curve", "line-zero"
];

const capture = async (page: Page, type: string, explicit: boolean): Promise<{ "image": string; "size": number[] }> =>
{
    await page.goto(`/e2e/pages/shape/path-start.html?type=${type}${explicit ? "&explicit=1" : ""}`);
    await waitForRender(page);
    return {
        "image": (await page.screenshot()).toString("base64"),
        "size": await page.evaluate(() => (window as unknown as { "__SHAPE_SIZE__": number[] }).__SHAPE_SIZE__)
    };
};

for (const type of types) {
    test(`描き始めの位置が失われない (${type})`, async ({ page }) => {
        await page.setViewportSize({ "width": 480, "height": 320 });
        const expected = await capture(page, type, true);
        const actual   = await capture(page, type, false);

        const result = await page.evaluate(async (sources) => {
            const images: Uint8ClampedArray[] = [];
            for (const source of sources) {
                const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
                const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
                context.drawImage(image, 0, 0);
                images.push(context.getImageData(0, 0, image.width, image.height).data);
            }
            const [expected, actual] = images;
            let painted   = 0;
            let different = 0;
            for (let idx = 0; idx < expected.length; idx += 4) {
                if (expected[idx] < 100) {
                    ++painted;
                }
                if (Math.abs(expected[idx] - actual[idx]) > 64) {
                    ++different;
                }
            }
            return { "painted": painted > 2000, different };
        }, [expected.image, actual.image]);

        expect(result).toEqual({ "painted": true, "different": 0 });
        expect(actual.size).toEqual(expected.size);
    });
}
