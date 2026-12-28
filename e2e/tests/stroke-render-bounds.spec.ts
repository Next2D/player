import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

/**
 * 図形の描画範囲が、線のつなぎ目や曲線のふくらみを含まないと、はみ出した所が切り落とされる。
 * 透明な四角で範囲を十分に広げた絵 (切り落とされない) と比べ、内側が欠けた画素を数える
 */
const cases: [string, string][] = [
    ["miter", "plain"],
    ["round", "plain"],
    ["closed", "plain"],
    ["curve", "plain"],
    ["curve-cap", "plain"],
    ["cubic", "plain"],
    ["gradient", "plain"],
    ["miter", "scale"],
    ["miter", "rotate"],
    ["miter", "cache"],
    ["miter", "filter"],
    ["miter", "layer-filter"],
    ["miter", "layer-blend"],
    ["miter", "layer-cache"],
    ["miter", "batch"],
    ["miter", "batch-layer"]
];

const capture = async (page: Page, type: string, place: string, wide: boolean): Promise<string> =>
{
    await page.goto(`/e2e/pages/shape/stroke-render-bounds.html?type=${type}&place=${place}${wide ? "&wide=1" : ""}`);
    await waitForRender(page);
    return (await page.screenshot()).toString("base64");
};

for (const [type, place] of cases) {
    test(`線のはみ出した所が切り落とされない (${type}, ${place})`, async ({ page }) => {
        await page.setViewportSize({ "width": 480, "height": 320 });
        const expected = await capture(page, type, place, true);
        const actual   = await capture(page, type, place, false);

        const result = await page.evaluate(async (sources) => {
            const images: Uint8ClampedArray[] = [];
            let width = 0;
            for (const source of sources) {
                const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
                const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
                context.drawImage(image, 0, 0);
                images.push(context.getImageData(0, 0, image.width, image.height).data);
                width = image.width;
            }
            const [expected, actual] = images;
            let painted = 0;
            let missing = 0;
            for (let idx = width * 4 + 4; idx < expected.length - width * 4 - 4; idx += 4) {
                // 図形の位置の端数で縁が 1 画素ずれることがあるので、周りの 8 画素も塗られている所だけを見る
                let inside = true;
                for (let y = -1; y <= 1; ++y) {
                    for (let x = -1; x <= 1; ++x) {
                        inside &&= expected[idx + (y * width + x) * 4] < 100;
                    }
                }
                if (!inside) {
                    continue;
                }
                ++painted;
                if (actual[idx] > 155) {
                    ++missing;
                }
            }
            return { "painted": painted > 3000, missing };
        }, [expected, actual]);

        expect(result).toEqual({ "painted": true, "missing": 0 });
    });
}

test("描画範囲を広げても、width と height は変わらない", async ({ page }) => {
    await page.setViewportSize({ "width": 480, "height": 320 });
    await capture(page, "miter", "plain", false);
    const size = await page.evaluate(() => (window as unknown as { "__SHAPE_SIZE__": number[] }).__SHAPE_SIZE__);
    // 経路の幅 160、高さ 120 に、線の太さの半分を線分の法線の向きにだけ足した大きさ
    const normal = 20 / Math.hypot(80, 120);
    expect(size[0]).toBeCloseTo(160 + 120 * normal * 2, 1);
    expect(size[1]).toBeCloseTo(120 + 80 * normal * 2, 1);
});
