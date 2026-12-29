import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

test.describe("画面の左上にはみ出した入れ物の、右下の子が描かれる", () => {
    for (const type of ["plain", "blend", "filter", "blur", "cache", "nested"]) {
        test(type, async ({ page }) => {
            const errors: string[] = [];
            page.on("console", (message) => { message.type() === "error" && errors.push(message.text()) });
            await page.goto(`/e2e/pages/container/layer-culling.html?type=${type}`);
            await waitForRender(page);
            const left = (index: number): number => 50 + index * 90;
            expect({
                "shape": await readPixel(page, left(0), 70),
                "text": await readPixel(page, left(1), 70),
                "container": await readPixel(page, left(2), 70),
                "mask": await readPixel(page, left(3), 70),
                "batch": await readPixel(page, left(4), 70),
                "bottom": await readPixel(page, left(0), 270),
                "outside": await readPixel(page, left(1), 270)
            }).toEqual({
                "shape": [200, 60, 40],
                "text": [40, 80, 200],
                "container": [40, 160, 80],
                "mask": [160, 60, 200],
                "batch": [224, 160, 32],
                "bottom": [32, 160, 160],
                "outside": [221, 221, 221]
            });
            expect(errors).toEqual([]);
        });
    }
});
