import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

const RED   = [255, 0, 0];
const WHITE = [255, 255, 255];
const BLUE  = [0, 0, 255];

test.describe("線を含むマスク", () => {
    for (const line of ["solid", "gradient2", "gradient3", "gradient8", "radial2", "bitmap"]) {
        for (const order of ["first", "middle", "last", "both"]) {
            test(`${line}-${order}`, async ({ page }) => {
                await page.goto(`/e2e/pages/mask/line-mask.html?scene=${line}-${order}`);
                await waitForRender(page);
                expect({
                    "left": await readPixel(page, 70, 70),
                    "line": await readPixel(page, 170, 70),
                    "right": await readPixel(page, 270, 70),
                    "outside": await readPixel(page, 400, 70),
                    "after": await readPixel(page, 70, 250)
                }).toEqual({ "left": RED, "line": WHITE, "right": RED, "outside": WHITE, "after": BLUE });
            });
        }
    }
});
