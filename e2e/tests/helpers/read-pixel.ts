import type { Page } from "@playwright/test";
import { inflateSync } from "node:zlib";

/**
 * @description ステージ座標の 1 画素を RGB で読む（canvas の位置と拡大率で画面座標に直し、スクリーンショットの PNG を展開する）
 */
export const readPixel = async (page: Page, x: number, y: number, stageWidth = 480): Promise<number[]> =>
{
    const rect = await page.evaluate(() => {
        const r = document.querySelector("canvas")!.getBoundingClientRect();
        return { "left": r.left, "top": r.top, "width": r.width };
    });
    const scale = rect.width / stageWidth;
    const png = await page.screenshot({ "clip": {
        "x": Math.floor(rect.left + x * scale),
        "y": Math.floor(rect.top + y * scale),
        "width": 1,
        "height": 1
    } });
    let offset = 8;
    let channels = 4;
    const idat: Buffer[] = [];
    while (offset < png.length) {
        const length = png.readUInt32BE(offset);
        const type = png.toString("ascii", offset + 4, offset + 8);
        if (type === "IHDR") {
            channels = png[offset + 8 + 9] === 2 ? 3 : 4;
        } else if (type === "IDAT") {
            idat.push(png.subarray(offset + 8, offset + 8 + length));
        }
        offset += 12 + length;
    }
    const raw = inflateSync(Buffer.concat(idat));
    // 先頭 1 byte はフィルター種別。1 画素なので値そのもの
    return [raw[1], raw[2], raw[3]].slice(0, channels);
};
