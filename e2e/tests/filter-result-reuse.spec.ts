import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

/** 描画の Worker が追いつくまで待ち、続けて 2 回同じになった絵を返す */
const shot = async (page: Page): Promise<string> =>
{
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

const open = async (page: Page, query: string): Promise<string> =>
{
    await page.goto(`/e2e/pages/filter/result-reuse.html?${query}`);
    await waitForRender(page);
    return shot(page);
};

/** 違う画素の数と、いちばん大きい色の差 */
const compare = (page: Page, first: string, second: string): Promise<{ "different": number; "max": number }> =>
    page.evaluate(async (sources) => {
        const [a, b] = await Promise.all(sources.map(async (source) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            return context.getImageData(0, 0, image.width, image.height).data;
        }));
        let different = 0;
        let max = 0;
        for (let idx = 0; idx < a.length; idx += 4) {
            const diff = Math.max(Math.abs(a[idx] - b[idx]), Math.abs(a[idx + 1] - b[idx + 1]), Math.abs(a[idx + 2] - b[idx + 2]));
            max = Math.max(max, diff);
            different += +(diff > 0);
        }
        return { different, max };
    }, [first, second]);

/** Worker の中で、作って破棄していないテクスチャの数 (live) と、描画の回数 (draws) を数える */
const watch = async (page: Page): Promise<(name: "live" | "draws") => Promise<number>> =>
{
    const workers = page.workers();
    await Promise.all(workers.map((worker) => worker.evaluate(() => {
        const scope = globalThis as any;
        scope.live = scope.draws = 0;
        const count = (prototype: any, name: string, key: string, value: number): void => {
            const original = prototype[name];
            prototype[name] = function (...args: unknown[]): unknown {
                if (name !== "deleteTexture" || args[0]) {
                    scope[key] += value;
                }
                return original.apply(this, args);
            };
        };
        count(WebGL2RenderingContext.prototype, "createTexture", "live", 1);
        count(WebGL2RenderingContext.prototype, "deleteTexture", "live", -1);
        count(WebGL2RenderingContext.prototype, "drawArrays", "draws", 1);
        if (scope.GPUDevice) {
            count(scope.GPUDevice.prototype, "createTexture", "live", 1);
            count(scope.GPUTexture.prototype, "destroy", "live", -1);
            count(scope.GPURenderPassEncoder.prototype, "draw", "draws", 1);
        }
    })));
    return async (name) => {
        const counts = await Promise.all(
            workers.map((worker) => worker.evaluate((name) => (globalThis as any)[name] as number, name))
        );
        return counts.reduce((sum, value) => sum + value, 0);
    };
};

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ "width": 480, "height": 320 });
});

for (const op of [
    "none", "move", "edge", "scale", "rotate", "alpha", "parent", "color", "size", "text", "text-twice", "value", "filter",
    "blend-add", "blend-multiply", "blend-erase", "order", "hide", "remove", "mask", "mask-child", "parent-filter",
    "cache-clear", "blink", "reattach", "capture"
]) {
    test(`フィルター結果を使い回しても、毎回かけ直した絵と同じになる (${op})`, async ({ page }) => {
        const off = await open(page, `op=${op}&off`);
        const reused = await open(page, `op=${op}`);
        expect(await compare(page, off, reused)).toEqual({ "different": 0, "max": 0 });
    });
}

test("画面の大きさを変えても、毎回かけ直した絵と同じになる", async ({ page }) => {
    const shots: string[][] = [];
    for (const query of ["op=none&off", "op=none"]) {
        await page.setViewportSize({ "width": 480, "height": 320 });
        const list = [await open(page, query)];
        for (const [width, height] of [[300, 200], [480, 320]]) {
            await page.setViewportSize({ width, height });
            await page.waitForTimeout(300);
            await page.evaluate(() => (window as any).settle());
            await page.waitForTimeout(200);
            list.push(await shot(page));
        }
        shots.push(list);
    }
    expect(shots[1][1]).not.toBe(shots[1][0]);
    for (let idx = 0; idx < 3; ++idx) {
        expect((await compare(page, shots[0][idx], shots[1][idx])).different).toBe(0);
    }
});

test("変わらないフィルターは、かけ直さない", async ({ page }) => {
    const draws: number[] = [];
    for (const query of ["op=none&off", "op=none"]) {
        await open(page, query);
        const count = await watch(page);
        await page.evaluate(() => (window as any).frames(20));
        draws.push(await count("draws"));
    }
    expect(draws[1]).toBeGreaterThan(0);
    expect(draws[1]).toBeLessThan(draws[0] / 2);
});

test("フィルターや大きさを変え続けても、テクスチャが増え続けない", async ({ page }) => {
    await open(page, "op=none");
    const count = await watch(page);
    const churn = (times: number): Promise<void> =>
        page.evaluate((times) => (window as any).churn(times), times);
    // 再利用のためにためておくテクスチャが、増えきってから数える
    await churn(30);
    const before = await count("live");
    await churn(30);
    expect(await count("live") - before).toBeLessThanOrEqual(10);
});
