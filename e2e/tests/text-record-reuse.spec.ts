import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

test("描画データを使い回している間に文字を変えても、最初から変えて描いた絵と同じになる", async ({ page }) => {
    const images: string[] = [];
    for (const mode of ["direct", "reuse"]) {
        await page.goto(`/e2e/pages/textfield/record-reuse.html?mode=${mode}`);
        await waitForRender(page);
        images.push((await page.screenshot()).toString("base64"));
    }

    const result = await page.evaluate(async (sources) => {
        const pixels = await Promise.all(sources.map(async (source) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            return context.getImageData(0, 0, image.width, image.height).data;
        }));
        let different = 0;
        let painted   = 0;
        for (let idx = 0; idx < pixels[0].length; idx += 4) {
            // 文字の黒い画素
            if (pixels[0][idx] < 40 && pixels[0][idx + 1] < 40 && pixels[0][idx + 2] < 40) {
                ++painted;
            }
            if (Math.max(
                Math.abs(pixels[0][idx] - pixels[1][idx]),
                Math.abs(pixels[0][idx + 1] - pixels[1][idx + 1]),
                Math.abs(pixels[0][idx + 2] - pixels[1][idx + 2])
            ) > 8) {
                ++different;
            }
        }
        return { painted, different };
    }, images);

    expect(result.painted).toBeGreaterThan(500);
    expect(result.different).toBe(0);
});
