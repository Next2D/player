import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

const open = async (page: Page, type: string): Promise<void> =>
{
    await page.setViewportSize({ "width": 480, "height": 320 });
    await page.goto(`/e2e/pages/cache/atlas-batch.html?type=${type}`);
    await waitForRender(page);
};

test("1 フレームでまとめて描いた絵が、1 つずつ描いた絵と同じになる", async ({ page }) =>
{
    await open(page, "single");
    const single = (await page.screenshot()).toString("base64");
    await open(page, "batch");
    const batch = (await page.screenshot()).toString("base64");

    const { different, colored } = await page.evaluate(async (sources) => {
        const [first, second] = await Promise.all(sources.map(async (source) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            return context.getImageData(0, 0, image.width, image.height).data;
        }));
        let different = 0;
        let colored = 0;
        for (let idx = 0; idx < first.length; idx += 4) {
            if (Math.max(
                Math.abs(first[idx] - second[idx]),
                Math.abs(first[idx + 1] - second[idx + 1]),
                Math.abs(first[idx + 2] - second[idx + 2])
            ) > 2) {
                ++different;
            }
            if (first[idx] < 250) {
                ++colored;
            }
        }
        return { different, colored };
    }, [single, batch]);
    expect(colored).toBeGreaterThan(30000);
    expect(different).toBe(0);
});

test("図形 1 つの描き直しで、アトラスの全面を読み書きしない", async ({ page }, info) =>
{
    test.skip(info.project.name !== "webgpu", "WebGPU の描画パスを数える");

    await open(page, "batch");
    const workers = page.workers();
    await Promise.all(workers.map((worker) => worker.evaluate(() => {
        const scope = globalThis as any;
        scope.passes = 0;
        scope.large  = 0;
        if (!scope.GPUCommandEncoder) {
            return;
        }
        const views = new WeakMap<object, any>();
        const createView = scope.GPUTexture.prototype.createView;
        scope.GPUTexture.prototype.createView = function (...args: unknown[]): unknown {
            const view = createView.apply(this, args);
            views.set(view, this);
            return view;
        };
        const begin = scope.GPUCommandEncoder.prototype.beginRenderPass;
        scope.GPUCommandEncoder.prototype.beginRenderPass = function (descriptor: any): unknown {
            ++scope.passes;
            for (const attachment of descriptor.colorAttachments) {
                for (const view of [attachment.view, attachment.resolveTarget]) {
                    const texture = view && views.get(view);
                    if (texture && texture.width >= 4096 && texture.height >= 4096) {
                        ++scope.large;
                    }
                }
            }
            return begin.call(this, descriptor);
        };
    })));

    // 計測を始める前に作ったビューの大きさは分からないので、画面の大きさを変えてアトラスを作り直させる
    await page.setViewportSize({ "width": 520, "height": 340 });
    await page.waitForTimeout(1000);
    await page.evaluate(() => (window as any).redraw(5));
    await Promise.all(workers.map((worker) => worker.evaluate(() => {
        (globalThis as any).passes = (globalThis as any).large = 0;
    })));
    await page.evaluate(() => (window as any).redraw(20));

    const sum = async (name: string): Promise<number> => (await Promise.all(
        workers.map((worker) => worker.evaluate((key) => (globalThis as any)[key] as number, name))
    )).reduce((total, value) => total + value, 0);
    expect(await sum("passes")).toBeGreaterThan(20);
    expect(await sum("large")).toBe(0);
});
