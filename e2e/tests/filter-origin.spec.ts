import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

const RED   = [200, 60, 40];
const WHITE = [255, 255, 255];

// 原点から離れた位置に描いた図形にフィルターを付けると、描き始めの位置の分だけずれていた
test("フィルターを付けても、図形は描いた位置に出る", async ({ page }) => {
    await page.goto("/e2e/pages/filter/filter-origin.html");
    await waitForRender(page);

    for (const [index, name] of ["正の位置", "負の位置", "拡大", "回転"].entries()) {
        const x = index * 120 + 60;
        const [halfWidth, halfHeight] = name === "回転" ? [20, 30] : [30, 20];
        const read = (dx: number, dy: number): Promise<number[]> => readPixel(page, x + dx, 60 + dy);
        expect({
            "leftTop": await read(8 - halfWidth, 8 - halfHeight),
            "rightBottom": await read(halfWidth - 8, halfHeight - 8),
            "left": await read(-halfWidth - 8, 0),
            "right": await read(halfWidth + 8, 0),
            "top": await read(0, -halfHeight - 8),
            "bottom": await read(0, halfHeight + 8)
        }, name).toEqual({
            "leftTop": RED, "rightBottom": RED,
            "left": WHITE, "right": WHITE, "top": WHITE, "bottom": WHITE
        });
    }
});
