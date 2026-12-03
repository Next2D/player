import { test, expect, type Page, type Worker } from "@playwright/test";
import { inflateSync } from "node:zlib";
import { waitForRender } from "./helpers/wait-for-render";

/**
 * @description ステージ座標の 1 画素を RGB で読む（canvas の位置と拡大率で画面座標に直し、スクリーンショットの PNG を展開する）
 */
const readPixel = async (page: Page, x: number, y: number, stageWidth = 480): Promise<number[]> =>
{
    const rect = await page.evaluate(() => {
        const r = document.querySelector("canvas")!.getBoundingClientRect();
        return { "left": r.left, "top": r.top, "width": r.width };
    });
    const scale = rect.width / stageWidth;
    const png = await page.screenshot({ "clip": {
        "x": Math.floor(rect.left + x * scale), "y": Math.floor(rect.top + y * scale), "width": 1, "height": 1
    } });
    let offset = 8;
    let channels = 4;
    const idat: Buffer[] = [];
    while (offset < png.length) {
        const length = png.readUInt32BE(offset);
        const type = png.toString("ascii", offset + 4, offset + 8);
        if (type === "IHDR") {
            channels = png[offset + 8 + 9] === 2 ? 3 : 4;
        } else if (type === "IDAT") {
            idat.push(png.subarray(offset + 8, offset + 8 + length));
        }
        offset += 12 + length;
    }
    const raw = inflateSync(Buffer.concat(idat));
    // 先頭 1 byte はフィルター種別。1 画素なので値そのもの
    return [raw[1], raw[2], raw[3]].slice(0, channels);
};

const RED = [200, 60, 40];
const BLUE = [40, 80, 200];

const expectColor = (actual: number[], expected: number[], label: string): void =>
{
    for (let i = 0; i < 3; i++) {
        expect(Math.abs(actual[i] - expected[i]), `${label}: ${actual} != ${expected}`).toBeLessThanOrEqual(2);
    }
};

test.describe("グラデーション・ビットマップの塗りと線の色", () => {

    // 直前の半透明な単色の塗り・線の色と透明度を引き継ぐと、白い背景が透けて色が薄くなる
    test("半透明な単色の後でも、模様の塗りと線は不透明に描かれる", async ({ page }) => {
        await page.goto("/e2e/pages/shape/pattern-style-after-solid.html");
        await waitForRender(page);

        const probes = await page.evaluate(() => Reflect.get(window, "__PROBES__")) as { x: number; y: number }[];
        const labels = ["beginBitmapFill", "beginGradientFill", "lineBitmapStyle", "lineGradientStyle"];
        for (const [index, probe] of probes.entries()) {
            expectColor(await readPixel(page, probe.x, probe.y), RED, labels[index]);
        }
    });

    test("同じ画像を並べた塗りは、どの方法でも同じ色になる", async ({ page }) => {
        await page.goto("/e2e/pages/shape/shared-bitmap-tiles.html");
        await waitForRender(page);

        const rows = ["bitmapFill(canvas)", "bitmapFill(buffer)", "setBitmapBuffer", "beginFill"];
        for (const [index, y] of [8, 84, 160, 236].entries()) {
            for (const column of [0, 5]) {
                const x = 8 + column * 76;
                expectColor(await readPixel(page, x + 56, y + 56), RED, `${rows[index]} #${column} red`);
                expectColor(await readPixel(page, x + 8, y + 8), BLUE, `${rows[index]} #${column} blue`);
            }
        }
    });
});

/**
 * @description レンダラー（Worker）のテクスチャ転送を数えるフック。WebGPU と WebGL の両方を見る
 */
const HOOK = (): string =>
{
    const scope = self as unknown as Record<string, any>;
    if (scope.__uploads) {
        return "already";
    }
    const uploads: string[] = [];
    scope.__uploads = uploads;
    const queue = scope.GPUQueue?.prototype;
    if (queue) {
        const writeTexture = queue.writeTexture;
        queue.writeTexture = function (...args: any[]) {
            const size = args[3];
            uploads.push(`${size.width ?? size[0]}x${size.height ?? size[1] ?? 1}`);
            return writeTexture.apply(this, args);
        };
        const copyExternal = queue.copyExternalImageToTexture;
        queue.copyExternalImageToTexture = function (...args: any[]) {
            const size = args[2];
            uploads.push(`${size.width ?? size[0]}x${size.height ?? size[1] ?? 1}`);
            return copyExternal.apply(this, args);
        };
    }
    for (const proto of [scope.WebGL2RenderingContext?.prototype, scope.WebGLRenderingContext?.prototype]) {
        if (!proto) {
            continue;
        }
        for (const name of ["texImage2D", "texSubImage2D"]) {
            const original = proto[name];
            proto[name] = function (...args: any[]) {
                let width = 0;
                let height = 0;
                if (args.length >= 8 && typeof args[3] === "number") {
                    width = name === "texImage2D" ? args[3] : args[4];
                    height = name === "texImage2D" ? args[4] : args[5];
                } else {
                    const source = args[args.length - 1];
                    width = source?.width ?? 0;
                    height = source?.height ?? 0;
                }
                if (width * height) {
                    uploads.push(`${width}x${height}`);
                }
                return original.apply(this, args);
            };
        }
    }
    return "hooked";
};

test("同じ画像を使う Shape はテクスチャを共有し、転送は増えない", async ({ page }) => {
    const workers: Worker[] = [];
    page.on("worker", (worker) => { workers.push(worker) });
    await page.goto("/e2e/pages/shape/shared-bitmap-tiles.html?manual");
    await waitForRender(page);

    for (const target of [page, ...workers]) {
        await target.evaluate(HOOK).catch(() => null);
    }

    const count = async (): Promise<number> =>
    {
        let total = 0;
        for (const target of [page, ...workers]) {
            const uploads = await target.evaluate(() => {
                const list = Reflect.get(self, "__uploads") as string[] | undefined;
                return list ? list.filter((size) => size === "64x64").length : 0;
            }).catch(() => 0);
            total += uploads;
        }
        return total;
    };

    // 1 個ずつ（各行 1 枚）置いた時の転送と、40 個ずつ置いた時の転送を比べる
    await page.evaluate(() => (Reflect.get(window, "__addTiles") as (n: number) => void)(1));
    await waitForRender(page);
    const one = await count();

    await page.evaluate(() => (Reflect.get(window, "__addTiles") as (n: number) => void)(40));
    await waitForRender(page);
    const many = await count() - one;

    expect(one, "最初の 1 枚は転送される").toBeGreaterThan(0);
    expect(many, `同じ画像の Shape を 120 個足しても転送は増えない（1 枚目: ${one}）`).toBe(0);
});
