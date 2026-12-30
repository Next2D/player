import { test, expect } from "@playwright/test";
import { comparePages } from "./helpers/compare-pages";

test("画面の外にある間に文字を変えて動かしても、最初からその状態で描いた絵と同じになる", async ({ page }, testInfo) => {
    const result = await comparePages(page, testInfo, [
        "/e2e/pages/textfield/offscreen.html?mode=direct",
        "/e2e/pages/textfield/offscreen.html?mode=scroll"
    ]);

    expect(result.painted).toBeGreaterThan(500);
    expect(result.different).toBe(0);
});
