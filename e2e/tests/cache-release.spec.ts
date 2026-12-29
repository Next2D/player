import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

/**
 * 描画キャッシュをまとめて捨てるときに、GPU の領域も返しているかを確かめる。
 * Worker の中で、作ったテクスチャと破棄したテクスチャの数の差 (live) と、
 * アトラスのような大きいテクスチャを作った回数 (large) を数える
 */
const open = async (page: Page, type: string): Promise<(name: "live" | "large") => Promise<number>> =>
{
    await page.setViewportSize({ "width": 480, "height": 320 });
    await page.goto(`/e2e/pages/cache/release.html?type=${type}`);
    await waitForRender(page);

    // 描画用のほかに zip を展開する Worker もあるので、すべての Worker で数える
    const workers = page.workers();
    await Promise.all(workers.map((worker) => worker.evaluate(() => {
        const scope = globalThis as any;
        scope.live  = 0;
        scope.large = 0;
        const count = (prototype: any, name: string, value: number): void => {
            const original = prototype[name];
            prototype[name] = function (...args: unknown[]): unknown {
                if (name !== "deleteTexture" || args[0]) {
                    scope.live += value;
                }
                const size = (args[0] as any)?.size;
                if (size && (size.width || size[0]) >= 2048) {
                    ++scope.large;
                }
                return original.apply(this, args);
            };
        };
        count(WebGL2RenderingContext.prototype, "createTexture", 1);
        count(WebGL2RenderingContext.prototype, "deleteTexture", -1);
        for (const name of ["texStorage2D", "texStorage3D"]) {
            const original = (WebGL2RenderingContext.prototype as any)[name];
            (WebGL2RenderingContext.prototype as any)[name] = function (...args: number[]): void {
                if (args[3] >= 2048) {
                    ++scope.large;
                }
                original.apply(this, args);
            };
        }
        if (scope.GPUDevice) {
            count(scope.GPUDevice.prototype, "createTexture", 1);
            count(scope.GPUTexture.prototype, "destroy", -1);
        }
    })));
    return async (name) => {
        const counts = await Promise.all(
            workers.map((worker) => worker.evaluate((name) => (globalThis as any)[name] as number, name))
        );
        return counts.reduce((sum, value) => sum + value, 0);
    };
};

test("画面の大きさを変えるたびに、フィルターのテクスチャが増え続けない", async ({ page }) => {
    const count = await open(page, "filter");
    const resize = async (times: number): Promise<void> => {
        for (let idx = 0; idx < times; ++idx) {
            await page.setViewportSize({ "width": 480 + (idx % 2 ? 0 : 60), "height": 320 + (idx % 2 ? 0 : 40) });
            await page.waitForTimeout(150);
        }
    };
    // 再利用のためにためておくテクスチャが、上限まで増えきってから数える
    await resize(12);
    const before = await count("live");
    await resize(12);
    expect(await count("live") - before).toBeLessThanOrEqual(6);
});

test("キャッシュを全消去するたびに、アトラスの領域が減り続けない", async ({ page }) => {
    const count = await open(page, "shape");
    const expected = await page.screenshot();
    for (let idx = 0; idx < 40; ++idx) {
        await page.evaluate(() => { (window as any).clearCache() });
        await page.waitForTimeout(50);
    }
    await page.waitForTimeout(200);
    expect(await count("large")).toBe(0);
    expect((await page.screenshot()).equals(expected)).toBe(true);
});

for (const type of ["layer", "two-layers", "nested-layer"]) {
    test(`入れ物を描き直すたびに、レイヤーのテクスチャが増え続けない (${type})`, async ({ page }) => {
        const count = await open(page, type);
        const move = async (times: number): Promise<void> => {
            await page.evaluate((times) => (window as any).move(times), times);
        };
        await move(60);
        const before = await count("live");
        await move(60);
        expect(await count("live") - before).toBeLessThanOrEqual(6);
    });
}
