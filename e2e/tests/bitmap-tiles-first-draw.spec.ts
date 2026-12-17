import { test, expect, type Page, type Worker } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

interface ITiles {
    "SIZE": number;
    "COUNT": number;
    "COLUMNS": number;
    "STAGE_W": number;
    "BOTTOM": number[];
    "top": number[][];
}

interface IRevealResult {
    "maxFrame": number;
    "maxRender": number;
    "renders": number;
}

// 初めて表示するフレームの上限 (ミリ秒)。WebGPU の MSAA アトラスで、
// ビットマップ 1 枚ごとにアトラス全体をリゾルブしていた時は、これを大きく超えて止まった
const LIMIT = 150;

/**
 * @description レンダラー（Worker）の GPUQueue.submit を包み、提出から GPU 完了までの時間を記録するフック
 */
const GPU_HOOK = (): string =>
{
    const scope = self as unknown as Record<string, any>;
    const queue = scope.GPUQueue?.prototype;
    if (!queue) {
        return "no-webgpu";
    }
    if (scope.__gpuTimes) {
        return "already";
    }
    const times: number[] = [];
    scope.__gpuTimes = times;
    scope.__gpuPending = 0;
    // MSAA を解決する（resolveTarget 付きの）レンダーパスの数も数える
    scope.__resolvePasses = 0;
    const encoder = scope.GPUCommandEncoder.prototype;
    const beginRenderPass = encoder.beginRenderPass;
    encoder.beginRenderPass = function (descriptor: any) {
        for (const attachment of descriptor?.colorAttachments ?? []) {
            if (attachment?.resolveTarget) {
                scope.__resolvePasses++;
            }
        }
        return beginRenderPass.call(this, descriptor);
    };
    const submit = queue.submit;
    queue.submit = function (...args: any[]) {
        const start = performance.now();
        const result = submit.apply(this, args);
        scope.__gpuPending++;
        const done = (): void => {
            scope.__gpuPending--;
            times.push(performance.now() - start);
        };
        this.onSubmittedWorkDone().then(done, done);
        return result;
    };
    return "hooked";
};

const readGpuTimes = async (workers: Worker[]): Promise<number[]> =>
{
    const all: number[] = [];
    for (const worker of workers) {
        // 提出済みの処理がすべて終わるまで待つ
        for (let i = 0; i < 200; i++) {
            const pending = await worker.evaluate(() => Reflect.get(self, "__gpuPending") as number | undefined)
                .catch(() => 0);
            if (!pending) {
                break;
            }
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        const times = await worker.evaluate(() => {
            const list = Reflect.get(self, "__gpuTimes") as number[] | undefined;
            if (!list) {
                return [];
            }
            return list.splice(0, list.length);
        }).catch(() => [] as number[]);
        all.push(...times);
    }
    return all;
};

const takeResolvePasses = async (workers: Worker[]): Promise<number> =>
{
    let total = 0;
    for (const worker of workers) {
        total += await worker.evaluate(() => {
            const count = (Reflect.get(self, "__resolvePasses") as number | undefined) ?? 0;
            Reflect.set(self, "__resolvePasses", 0);
            return count;
        }).catch(() => 0);
    }
    return total;
};

const expectColor = (actual: number[], expected: number[], label: string): void =>
{
    for (let i = 0; i < 3; i++) {
        expect(Math.abs(actual[i] - expected[i]), `${label}: ${actual} != ${expected}`).toBeLessThanOrEqual(2);
    }
};

const checkTiles = async (page: Page, tiles: ITiles, label: string): Promise<void> =>
{
    for (const index of [0, 1, 39, 40, 255, 256, 399, 512, 777, 799]) {
        const x = (index % tiles.COLUMNS) * tiles.SIZE;
        const y = Math.floor(index / tiles.COLUMNS) * tiles.SIZE;
        // 上半分は番号ごとの色、下半分は共通の青（上下が反転していないことも確かめる）
        expectColor(await readPixel(page, x + 8, y + 4, tiles.STAGE_W), tiles.top[index], `${label} #${index} top`);
        expectColor(await readPixel(page, x + 8, y + 12, tiles.STAGE_W), tiles.BOTTOM, `${label} #${index} bottom`);
    }
};

interface IMeasure {
    "summary": string;
    "maxFrame": number;
    "maxRender": number;
    "maxGpu": number;
}

// 時間を測り直す回数の上限。GPU プロセスが一時的に止まると（並列実行の負荷など）、
// 1 回だけ数百ミリ秒かかることがある。退行なら毎回超えるので、別のページで測り直しても超える
const ATTEMPTS = 2;

/**
 * @description 新しいページでタイルを一斉に表示し、時間を測って、色とリゾルブの回数を確かめる
 */
const measure = async (page: Page, project: string, attempt: number): Promise<IMeasure> =>
{
    const workers: Worker[] = [];
    page.on("worker", (worker) => { workers.push(worker) });
    await page.goto("/e2e/pages/shape/bitmap-tiles-first-draw.html");
    await waitForRender(page);
    for (const worker of workers) {
        await worker.evaluate(GPU_HOOK).catch(() => null);
    }
    await readGpuTimes(workers);
    await takeResolvePasses(workers);

    const tiles = await page.evaluate(() => Reflect.get(window, "__TILES__")) as ITiles;
    const renderer = await page.evaluate(() => Reflect.get(Reflect.get(window, "__FLOW__"), "renderer")) as string;

    const result = await page.evaluate(
        () => (Reflect.get(window, "__reveal") as (frames: number) => Promise<IRevealResult>)(60)
    ) as IRevealResult;
    const gpuTimes = await readGpuTimes(workers);
    const maxGpu = Math.max(0, ...gpuTimes);
    const resolvePasses = await takeResolvePasses(workers);

    const summary = `attempt=${attempt} renderer=${renderer} maxFrame=${result.maxFrame.toFixed(1)}ms `
        + `maxRender=${result.maxRender.toFixed(1)}ms renders=${result.renders} `
        + `maxGpu=${maxGpu.toFixed(1)}ms submits=${gpuTimes.length} resolvePasses=${resolvePasses}`;
    console.log(`[bitmap-tiles][${project}] ${summary}`);

    await waitForRender(page);
    await checkTiles(page, tiles, "表示直後");

    // 後からベクターを描くと、アトラスへの描画とリゾルブが起きる。ビットマップが消えたり古い内容に戻ったりしない
    await page.evaluate(() => (Reflect.get(window, "__drawVector") as () => void)());
    await waitForRender(page);
    await checkTiles(page, tiles, "ベクター描画後");
    expectColor(await readPixel(page, 40, 360, tiles.STAGE_W), [0x30, 0xA0, 0x40], "vector");

    // 時間は環境で変わるので、リゾルブの回数でも確かめる。タイルの枚数に比例してはいけない（測り直さない）
    if (renderer === "webgpu") {
        expect(resolvePasses, `MSAA を解決するパスの数 (${summary})`).toBeLessThan(100);
    }

    return { summary, "maxFrame": result.maxFrame, "maxRender": result.maxRender, maxGpu };
};

test.describe("内容の違うビットマップを一度に初めて表示する", () => {

    test("800 枚を同じフレームで表示しても止まらず、色も正しい", async ({ page, context }, testInfo) => {
        let current = page;
        let measured: IMeasure | null = null;
        for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
            if (attempt > 1) {
                // 一時的な停止を測り直す。初めての表示を測るため、新しいページで最初から表示する
                await current.close();
                current = await context.newPage();
            }
            measured = await measure(current, testInfo.project.name, attempt);
            testInfo.annotations.push({ "type": "perf", "description": measured.summary });
            if (measured.maxFrame < LIMIT && measured.maxRender < LIMIT && measured.maxGpu < LIMIT) {
                break;
            }
        }

        const { summary, maxFrame, maxRender, maxGpu } = measured as IMeasure;
        expect(maxFrame, `最長の rAF 間隔 (${summary})`).toBeLessThan(LIMIT);
        expect(maxRender, `最長の描画往復 (${summary})`).toBeLessThan(LIMIT);
        expect(maxGpu, `最長の GPU 処理時間 (${summary})`).toBeLessThan(LIMIT);
    });
});
