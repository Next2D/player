import type { Page, TestInfo } from "@playwright/test";
import { waitForRender } from "./wait-for-render";

/**
 * 2 つのページの絵を比べ、文字の黒い画素の数と、色が違う画素の数を返す。
 * 違いがあれば、後から原因を調べられるように、2 枚の画像と、違う画素の位置・色を試験の結果に残す
 */
export async function comparePages (
    page: Page, test_info: TestInfo, urls: [string, string]
): Promise<{ "painted": number; "different": number }>
{
    const images: Buffer[] = [];
    for (const url of urls) {
        await page.goto(url);
        await waitForRender(page);
        images.push(await page.screenshot());
    }

    const { painted, pixels } = await page.evaluate(async (sources) => {
        const [first, second] = await Promise.all(sources.map(async (source) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            return context.getImageData(0, 0, image.width, image.height);
        }));
        const a = first.data;
        const b = second.data;
        const pixels: { "x": number; "y": number; "first": number[]; "second": number[] }[] = [];
        let painted = 0;
        for (let idx = 0; idx < a.length; idx += 4) {
            // 文字の黒い画素
            if (a[idx] < 40 && a[idx + 1] < 40 && a[idx + 2] < 40) {
                ++painted;
            }
            if (Math.max(
                Math.abs(a[idx] - b[idx]),
                Math.abs(a[idx + 1] - b[idx + 1]),
                Math.abs(a[idx + 2] - b[idx + 2])
            ) > 8) {
                pixels.push({
                    "x": idx / 4 % first.width,
                    "y": Math.floor(idx / 4 / first.width),
                    "first": [...a.slice(idx, idx + 3)],
                    "second": [...b.slice(idx, idx + 3)]
                });
            }
        }
        return { painted, pixels };
    }, images.map((image) => image.toString("base64")));

    if (pixels.length) {
        await test_info.attach("first.png", { "body": images[0], "contentType": "image/png" });
        await test_info.attach("second.png", { "body": images[1], "contentType": "image/png" });
        await test_info.attach("different-pixels.json", {
            "body": JSON.stringify({ urls, "count": pixels.length, "pixels": pixels.slice(0, 1000) }),
            "contentType": "application/json"
        });
        // 結果のフォルダは次の実行で消えるので、位置は記録 (ログ) にも出す
        const xs = pixels.map(({ x }) => x);
        const ys = pixels.map(({ y }) => y);
        const range = [xs, ys].map((values) =>
            values.reduce(([min, max], value) => [Math.min(min, value), Math.max(max, value)], [Infinity, -Infinity]));
        console.log(
            `違う画素 ${pixels.length} 個: x ${range[0].join("〜")}, y ${range[1].join("〜")}`,
            JSON.stringify(pixels.slice(0, 20))
        );
    }

    return { painted, "different": pixels.length };
}
