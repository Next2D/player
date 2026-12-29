import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

const capture = async (page: Page, query: string, action = ""): Promise<string> =>
{
    await page.setViewportSize({ "width": 480, "height": 320 });
    await page.goto(`/e2e/pages/filter/oversized-container.html?${query}`);
    await waitForRender(page);
    await page.waitForTimeout(400);
    if (action) {
        await page.evaluate(action);
        await page.waitForTimeout(200);
    }
    return (await page.screenshot()).toString("base64");
};

/** 指定した位置の色 */
const readColors = (page: Page, source: string, points: number[][]): Promise<number[][]> =>
    page.evaluate(async ({ source, points }) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        context.drawImage(image, 0, 0);
        return points.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data.slice(0, 3)]);
    }, { source, points });

/** 色が大きく違う画素の数。縁のぼやけの分は、少しだけ許す */
const countDifferent = (page: Page, first: string, second: string): Promise<number> =>
    page.evaluate(async (sources) => {
        const [a, b] = await Promise.all(sources.map(async (source) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            return context.getImageData(0, 0, image.width, image.height).data;
        }));
        let count = 0;
        for (let idx = 0; idx < a.length; idx += 4) {
            count += +(Math.max(...[0, 1, 2].map((offset) => Math.abs(a[idx + offset] - b[idx + offset]))) > 24);
        }
        return count;
    }, [first, second]);

// 左上、左下、中央上、中央下、中の小さな図形 (黄色の上、水色の上)、入れ物の外、後に描く図形
const points = [[60, 80], [60, 240], [280, 80], [280, 240], [200, 160], [260, 160], [450, 100], [440, 280]];
const outside = [[0, 255, 255], [40, 180, 60]];

test.describe("画面や上限より大きい入れ物", () => {

    for (const query of [
        "size=1000", "size=10000", "size=20000", "size=20000&nest", "size=20000&innerblend"
    ]) {
        test(`乗算の色と位置が正しい (${query})`, async ({ page }) => {
            const colors = await readColors(page, await capture(page, `${query}&blend=multiply`), points);
            expect(colors).toEqual([
                [255, 128, 0], [128, 255, 0], [0, 128, 255], [0, 255, 128], [64, 96, 0], [0, 96, 192], ...outside
            ]);
        });
    }

    test("layer の中では、下の絵が無いので乗算されない", async ({ page }) => {
        const colors = await readColors(page, await capture(page, "size=20000&blend=multiply&nest=layer"), points);
        expect(colors).toEqual([
            [255, 128, 255], [128, 255, 128], [255, 128, 255], [128, 255, 128], [64, 96, 192], [64, 96, 192], ...outside
        ]);
    });

    test("layer と透明度は、入れ物ごと 1 回だけかかる", async ({ page }) => {
        const colors = await readColors(page, await capture(page, "size=20000&blend=layer&alpha=0.5"), points);
        const half = [[255, 192, 128], [192, 255, 64], [128, 192, 255], [64, 255, 192], [160, 176, 96], [32, 176, 224]];
        const max = Math.max(...colors.slice(0, 6).flatMap((color, idx) =>
            color.map((value, i) => Math.abs(value - half[idx][i]))));
        expect(max, JSON.stringify(colors)).toBeLessThanOrEqual(2);
        expect(colors.slice(6)).toEqual(outside);
    });

    test("ブレンド付きのまま動かしても、中身の位置が合う", async ({ page }) => {
        // どちらも、画面の外から中へ動かす分と、中の図形だけを動かす分を含む
        const action = "moveTarget(-300); setTimeout(() => { moveTarget(260); moveMark(-50) }, 60)";
        const plain = await capture(page, "size=20000", action);
        const layer = await capture(page, "size=20000&blend=layer", action);
        // WebGL では、ブレンド無しの大きな図形が右端の 1 列 (320 画素) だけ広く描かれる
        expect(await countDifferent(page, plain, layer)).toBeLessThanOrEqual(320);
    });

    test("回転したブレンド付きの入れ物が、ブレンド無しと同じ絵になる", async ({ page }) => {
        const plain = await capture(page, "size=20000&rotation=30");
        const layer = await capture(page, "size=20000&rotation=30&blend=layer");
        // 縁の滑らかさは、入れ物の大きさに関係なく、ブレンドの有無で少し違う
        expect(await countDifferent(page, plain, layer)).toBeLessThan(1200);
    });

    // フィルターは縮めてかけて引き伸ばすので、色の境目 (合わせて約 1,200 画素) の両側 2 画素ずつまでは違ってよい
    for (const query of [
        "size=10000", "size=20000", "size=20000&rotation=30", "size=20000&nest", "size=20000&nest=layer",
        "size=20000&alpha=0.5", "size=20000&innerblend"
    ]) {
        test(`フィルター付きの入れ物が、フィルター無しと同じ位置と大きさになる (${query})`, async ({ page }) => {
            // 透明度は、フィルターがあると入れ物ごとにかかるので、layer と比べる
            const plain = await capture(page, `${query}${query.includes("alpha") ? "&blend=layer" : ""}`);
            const filtered = await capture(page, `${query}&filter=color`);
            expect(await countDifferent(page, plain, filtered)).toBeLessThan(1200 * 4);
        });
    }

    test("フィルターと乗算を両方付けても正しい", async ({ page }) => {
        const plain = await capture(page, "size=20000&blend=multiply");
        const filtered = await capture(page, "size=20000&blend=multiply&filter=color");
        const inside = points.slice(0, 4).concat(points.slice(6));
        expect(await readColors(page, filtered, inside)).toEqual(await readColors(page, plain, inside));
        expect(await countDifferent(page, plain, filtered)).toBeLessThan(1200 * 4);
    });

    for (const blend of ["normal", "multiply"]) {
        test(`前の結果を使い回して動かしても、位置が合う (${blend})`, async ({ page }) => {
            const plain = await capture(page, `size=20000&blend=${blend}`, "moveTarget(-60)");
            const filtered = await capture(page, `size=20000&blend=${blend}&filter=color`, "moveTarget(-60)");
            expect(await countDifferent(page, plain, filtered)).toBeLessThan(1200 * 4);
        });
    }

    test("光彩が、縁の外側に見た目の幅のまま出る", async ({ page }) => {
        const source = await capture(page, "size=20000&filter=glow");
        const [inside, glow, far] = await readColors(page, source, [[340, 60], [366, 60], [410, 60]]);
        expect(inside).toEqual([255, 128, 255]);
        expect(glow[0] - glow[1]).toBeGreaterThan(60);
        expect(far).toEqual([0, 255, 255]);
    });
});
