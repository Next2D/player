import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

/** 描画の Worker が追いつくまで待ち、続けて 2 回同じになった絵を返す */
const open = async (page: Page, query: string): Promise<string> =>
{
    await page.goto(`/e2e/pages/blendmode/complex-batch.html?${query}`);
    await waitForRender(page);
    let previous = "";
    for (let idx = 0; idx < 20; ++idx) {
        const current = (await page.screenshot()).toString("base64");
        if (current === previous) {
            break;
        }
        previous = current;
        await page.waitForTimeout(150);
    }
    return previous;
};

/** 20 フレームのあいだに、Worker が描画先を切り替えた回数 (WebGPU は描画パス、WebGL は bindFramebuffer) */
const countPasses = async (page: Page): Promise<number> =>
{
    const workers = page.workers();
    await Promise.all(workers.map((worker) => worker.evaluate(() => {
        const scope = globalThis as any;
        scope.passes = 0;
        const prototype = scope.GPUCommandEncoder?.prototype;
        if (prototype) {
            const original = prototype.beginRenderPass;
            prototype.beginRenderPass = function (...args: unknown[]): unknown {
                ++scope.passes;
                return original.apply(this, args);
            };
        }
        const gl = scope.WebGL2RenderingContext?.prototype;
        if (gl) {
            const original = gl.bindFramebuffer;
            gl.bindFramebuffer = function (...args: unknown[]): unknown {
                ++scope.passes;
                return original.apply(this, args);
            };
        }
    })));
    await page.evaluate(() => (window as any).frames(20));
    const counts = await Promise.all(workers.map((worker) => worker.evaluate(() => (globalThis as any).passes as number)));
    return counts.reduce((sum, value) => sum + value, 0);
};

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ "width": 480, "height": 320 });
});

for (const scene of ["sparse", "dense", "modes", "mixed", "layer", "mask", "record"]) {
    test(`背景を読むブレンドをまとめても、1 つずつ描いた絵と同じになる (${scene})`, async ({ page }) => {
        const split = await open(page, `scene=${scene}&split`);
        expect(await open(page, `scene=${scene}`) === split).toBe(true);
    });
}

test("重ならないブレンドは、まとめて描く", async ({ page }) => {
    await open(page, "scene=sparse&split");
    const split = await countPasses(page);
    await open(page, "scene=sparse");
    const batched = await countPasses(page);
    expect(batched).toBeGreaterThan(0);
    expect(batched).toBeLessThan(split * 0.7);
});
