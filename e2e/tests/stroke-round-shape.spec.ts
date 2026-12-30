import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

/**
 * 中心から見た半円の縁を 1 度ずつ調べ、縁のすぐ内側で塗られていない点と、すぐ外側で塗られている点を数える
 */
const cases = [
    { "type": "cap",  "name": "太い線の丸い端が角ばらない", "x": 340, "y": 160, "r": 100 },
    { "type": "join", "name": "鋭く折り返す線にも丸いつなぎ目が付く", "x": 340, "y": 160, "r": 50 }
];

for (const { type, name, x, y, r } of cases) {
    test(name, async ({ page }) => {
        await page.setViewportSize({ "width": 480, "height": 320 });
        await page.goto(`/e2e/pages/shape/stroke-round-shape.html?type=${type}`);
        await waitForRender(page);
        const source = (await page.screenshot()).toString("base64");

        const result = await page.evaluate(async ({ source, x, y, r }) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            const ratio = image.width / window.innerWidth;
            const red = (angle: number, radius: number): number => context.getImageData(
                Math.floor((x + radius * Math.cos(angle)) * ratio),
                Math.floor((y + radius * Math.sin(angle)) * ratio), 1, 1
            ).data[0];
            let missing  = 0;
            let overflow = 0;
            for (let degree = -85; degree <= 85; ++degree) {
                const angle = degree * Math.PI / 180;
                if (red(angle, r - 1.2) > 100) {
                    ++missing;
                }
                if (red(angle, r + 1.5) < 155) {
                    ++overflow;
                }
            }
            return { missing, overflow };
        }, { source, x, y, r });

        expect(result).toEqual({ "missing": 0, "overflow": 0 });
    });
}

test("折り返した線の本体に丸い端が重なっても、穴が空かない", async ({ page }) => {
    await page.setViewportSize({ "width": 480, "height": 320 });
    await page.goto("/e2e/pages/shape/stroke-round-shape.html?type=overlap");
    await waitForRender(page);
    const source = (await page.screenshot({
        "clip": { "x": 105, "y": 115, "width": 230, "height": 90 }
    })).toString("base64");

    const unpainted = await page.evaluate(async (source) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        context.drawImage(image, 0, 0);
        const data = context.getImageData(0, 0, image.width, image.height).data;
        let count = 0;
        for (let idx = 0; idx < data.length; idx += 4) {
            if (data[idx] > 100) {
                ++count;
            }
        }
        return count;
    }, source);

    expect(unpainted).toBe(0);
});
