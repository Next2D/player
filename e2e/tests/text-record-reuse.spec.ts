import { test, expect } from "@playwright/test";
import { comparePages } from "./helpers/compare-pages";

test("描画データを使い回している間に文字を変えても、最初から変えて描いた絵と同じになる", async ({ page }, testInfo) => {
    const result = await comparePages(page, testInfo, [
        "/e2e/pages/textfield/record-reuse.html?mode=direct",
        "/e2e/pages/textfield/record-reuse.html?mode=reuse"
    ]);

    expect(result.painted).toBeGreaterThan(500);
    expect(result.different).toBe(0);
});
