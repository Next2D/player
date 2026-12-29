import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

const capture = async (page: Page, query: string): Promise<string> =>
{
    await page.goto(`/e2e/pages/filter/container-move.html?${query}`);
    await waitForRender(page);
    await page.waitForTimeout(250);
    return (await page.screenshot()).toString("base64");
};

/** 2 枚の絵の、色の値の最大の差 */
const getMaxDifference = (page: Page, first: string, second: string): Promise<number> =>
    page.evaluate(async (sources) => {
        const [a, b] = await Promise.all(sources.map(async (source) => {
            const image = new Image();
            image.src = `data:image/png;base64,${source}`;
            await image.decode();
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            return context.getImageData(0, 0, image.width, image.height).data;
        }));
        return a.reduce((max, value, idx) => Math.max(max, Math.abs(value - b[idx])), a.length === b.length ? 0 : 255);
    }, [first, second]);

/** Worker の、1 フレームあたりの描画命令の数 */
const countDraws = async (page: Page, query: string): Promise<number> =>
{
    await capture(page, query);
    const workers = page.workers();
    await Promise.all(workers.map((worker) => worker.evaluate(() => {
        const scope = globalThis as any;
        scope.draws = scope.renders = 0;
        scope.addEventListener("message", (event: MessageEvent) => {
            if (event.data.command === "render") {
                ++scope.renders;
            }
        });
        for (const [prototype, names] of [
            [scope.WebGL2RenderingContext?.prototype, ["drawArrays", "drawArraysInstanced"]],
            [scope.GPURenderPassEncoder?.prototype, ["draw", "drawIndirect"]]
        ]) {
            for (const name of prototype ? names : []) {
                const original = prototype[name];
                prototype[name] = function (...args: unknown[]): unknown {
                    ++scope.draws;
                    return original.apply(this, args);
                };
            }
        }
    })));
    await page.evaluate(() => (window as any).move(20));
    await page.waitForTimeout(100);
    const counts = await Promise.all(workers.map((worker) => worker.evaluate(() => {
        const { draws, renders } = globalThis as any;
        return renders ? draws / renders as number : 0;
    })));
    return Math.max(...counts);
};

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ "width": 480, "height": 320 });
});

for (const change of [
    "none", "color", "deep", "text", "add", "remove", "order", "visible", "filter", "filter-value",
    "scale", "rotation", "alpha", "blend", "transform", "mask"
]) {
    test(`動かしながら変えたものが、毎フレーム作り直した絵と同じになる (${change})`, async ({ page }) => {
        const redrawn = await capture(page, `change=${change}&redraw`);
        const moved = await capture(page, `change=${change}`);
        const color = change === "alpha" || change === "transform";
        // 色変換は、WebGPU の使い回しでは 1 つのシェーダーで行うので、丸めの差だけは出る
        expect(await getMaxDifference(page, moved, redrawn)).toBeLessThanOrEqual(color ? 2 : 0);
    });
}

test("動かすだけなら、フィルターを作り直さない", async ({ page }) => {
    const redrawn = await countDraws(page, "count=12&redraw");
    const moved = await countDraws(page, "count=12");
    expect(moved).toBeGreaterThan(0);
    expect(moved).toBeLessThan(redrawn / 4);
});
