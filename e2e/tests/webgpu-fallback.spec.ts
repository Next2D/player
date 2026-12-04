import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

// --disable-gpu で起動すると、navigator.gpu はあるのに requestAdapter() が null を返す
test.use({ "launchOptions": { "args": ["--disable-gpu"] } });

test.describe("WebGPU が使えない環境", () => {

    test("アダプターが取れなくても、WebGL に切り替えて描く", async ({ page }) => {
        await page.goto("/e2e/pages/renderer/webgpu-fallback.html");
        await waitForRender(page);

        const center = await readPixel(page, 120, 80);
        const expected = [200, 60, 40];
        for (let i = 0; i < 3; i++) {
            expect(Math.abs(center[i] - expected[i]), `${center} != ${expected}`).toBeLessThanOrEqual(2);
        }
    });
});
