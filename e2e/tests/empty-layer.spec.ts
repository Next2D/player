import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

test.describe("描く中身の無い入れ物のブレンドとフィルター", () => {

    // WebGPU では大きさ 0 の一時テクスチャが検証エラーになり、同じフレームで作った絵がすべて捨てられていた
    test("同じフレームのほかの絵は、消えずに描かれる", async ({ page }) => {
        await page.goto("/e2e/pages/container/empty-layer.html");
        await waitForRender(page);
        expect({
            "back": await readPixel(page, 300, 200),
            "shape": await readPixel(page, 80, 80),
            "layer": await readPixel(page, 200, 80)
        }).toEqual({ "back": [255, 255, 255], "shape": [200, 60, 40], "layer": [40, 80, 200] });
    });
});
