import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

test("実行環境のハッシュを使うとき、書き換えた画像と同じ中身の別の画像が、書き換える前の絵にならない", async ({ page }) => {
    await page.setViewportSize({ "width": 550, "height": 300 });
    await page.goto("/e2e/pages/bitmap/native-hash-rewrite.html");
    await waitForRender(page);

    // 大きな画像の一部の区間だけを調べる経路を通っている
    expect(await page.evaluate(() => (window as unknown as { "hashLengths": number[] }).hashLengths[0])).toBe(8192);

    const source = (await page.screenshot()).toString("base64");
    const red = await page.evaluate(async (source) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        context.drawImage(image, 0, 0);
        const ratio = (x: number): number => {
            const data = context.getImageData(x, 20, 256, 256).data;
            let count = 0;
            for (let idx = 0; idx < data.length; idx += 4) {
                if (data[idx] > 200 && data[idx + 2] < 60) {
                    ++count;
                }
            }
            return count / (256 * 256);
        };
        return { "left": ratio(10), "right": ratio(280) };
    }, source);

    // 左は表示した時の絵 (青) のまま、右は渡した中身 (大半が赤)
    expect(red.left).toBeLessThan(0.01);
    expect(red.right).toBeGreaterThan(0.8);
});
