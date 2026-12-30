import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];
const RED   = [255, 0, 0];
const BLUE  = [0, 0, 255];

// 角の内側から外側へ 3 点。bevel は 1 点目まで、round は 2 点目まで、miter はすべて塗る
const JOINTS: Record<string, number[][]> = {
    "bevel": [BLACK, WHITE, WHITE],
    "round": [BLACK, BLACK, WHITE],
    "miter": [BLACK, BLACK, BLACK]
};

// 角の位置と、角の外側の向き
const CORNERS: Record<string, number[]> = {
    "curveCurve": [160, 100, 1, -1],
    "curveCurveUp": [160, 100, 1, 1],
    "lineCurve": [160, 100, 1, -1],
    "curveLine": [160, 100, 1, -1],
    "closed": [100, 100, -1, -1],
    "lineLine": [160, 100, 1, -1],
    "samePoint": [160, 100, 1, -1],
    "closedLine": [100, 100, -1, -1]
};

test.describe("線のつなぎ目", () => {
    for (const [scene, [x, y, dx, dy]] of Object.entries(CORNERS)) {
        for (const [joint, expected] of Object.entries(JOINTS)) {
            test(`${scene}-${joint}`, async ({ page }) => {
                await page.goto(`/e2e/pages/shape/outline.html?scene=${scene}-${joint}`);
                await waitForRender(page);
                const colors: number[][] = [];
                for (const distance of [3, 7.5, 10.5]) {
                    colors.push(await readPixel(page, x + dx * distance - 0.5, y + dy * distance - 0.5));
                }
                expect(colors).toEqual(expected);
            });
        }
    }

    // 直角の miter は、線の太さの 1.41 倍まで伸びる。上限がそれより小さければ bevel になる
    for (const scene of ["lineLine", "lineCurve", "closedLine"]) {
        for (const [limit, joint] of [["1.4", "bevel"], ["1.42", "miter"]]) {
            test(`miterLimit ${limit} の ${scene} は ${joint}`, async ({ page }) => {
                const [x, y, dx, dy] = CORNERS[scene];
                await page.goto(`/e2e/pages/shape/outline.html?scene=${scene}-miter-${limit}`);
                await waitForRender(page);
                const colors: number[][] = [];
                for (const distance of [3, 7.5, 10.5]) {
                    colors.push(await readPixel(page, x + dx * distance - 0.5, y + dy * distance - 0.5));
                }
                expect(colors).toEqual(JOINTS[joint]);
            });
        }
    }

    for (const joint of Object.keys(JOINTS)) {
        test(`滑らかな曲線には余分な形を付けない (${joint})`, async ({ page }) => {
            await page.goto(`/e2e/pages/shape/outline.html?scene=smooth-${joint}`);
            await waitForRender(page);
            // (190, 145) を、法線の向きに横切る
            const length = Math.hypot(30, 45);
            const colors: number[][] = [];
            for (const distance of [-18, -9, 0, 9, 18]) {
                colors.push(await readPixel(page, 190 - 45 / length * distance, 145 + 30 / length * distance));
            }
            expect(colors).toEqual([WHITE, BLACK, BLACK, BLACK, WHITE]);
        });
    }
});

test("square の端は、太さの半分だけ伸びる", async ({ page }) => {
    await page.goto("/e2e/pages/shape/outline.html?scene=square");
    await waitForRender(page);
    const colors: number[][] = [];
    for (const x of [84, 91, 150, 208, 215]) {
        colors.push(await readPixel(page, x, 100));
    }
    expect(colors).toEqual([WHITE, BLACK, BLACK, BLACK, WHITE]);
});

test("小さな円を拡大しても丸い", async ({ page }) => {
    await page.goto("/e2e/pages/shape/outline.html?scene=circle");
    await waitForRender(page);
    const inside: number[][] = [];
    const outside: number[][] = [];
    for (let degree = 9; degree < 90; degree += 9) {
        const x = Math.cos(degree * Math.PI / 180);
        const y = Math.sin(degree * Math.PI / 180);
        inside.push(await readPixel(page, 199.5 + x * 48, 149.5 + y * 48));
        outside.push(await readPixel(page, 199.5 + x * 52, 149.5 + y * 52));
    }
    expect(inside).toEqual(inside.map(() => BLACK));
    expect(outside).toEqual(outside.map(() => WHITE));
});

for (const kind of ["line", "bitmap", "gradient"]) {
    test(`円の線は、内側も外側も丸く、継ぎ目も見えない (${kind})`, async ({ page }) => {
        await page.goto(`/e2e/pages/shape/outline.html?scene=ring-${kind}`);
        await waitForRender(page);

        const source = (await page.screenshot()).toString("base64");
        const broken = await page.evaluate(async (data) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
            const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
            context.drawImage(image, 0, 0);
            const pixels = context.getImageData(0, 0, image.width, image.height).data;

            // ステージの座標で、中心 (200, 160)、太さの範囲は半径 90 から 110。縁の 1.5 画素だけは問わない
            const rect = document.querySelector("canvas")!.getBoundingClientRect();
            const scale = rect.width / 480;
            const centerX = rect.left + 200 * scale;
            const centerY = rect.top + 160 * scale;
            const size = Math.floor(120 * scale);
            let count = 0;
            for (let y = Math.floor(centerY) - size; y < centerY + size; ++y) {
                for (let x = Math.floor(centerX) - size; x < centerX + size; ++x) {
                    const radius = Math.hypot(x + 0.5 - centerX, y + 0.5 - centerY);
                    if (Math.abs(radius - 90 * scale) < 1.5 || Math.abs(radius - 110 * scale) < 1.5) {
                        continue;
                    }
                    const expected = radius > 90 * scale && radius < 110 * scale ? 0 : 255;
                    if (Math.abs(pixels[(y * image.width + x) * 4] - expected) > 8) {
                        ++count;
                    }
                }
            }
            return count;
        }, source);
        expect(broken).toBe(0);
    });
}

for (const kind of ["fill", "line"]) {
    test(`画素の無い画像で塗っても、後の描画が消えない (${kind})`, async ({ page }) => {
        await page.goto(`/e2e/pages/shape/outline.html?scene=emptyBitmap-${kind}`);
        await waitForRender(page);
        expect({
            "bitmap": await readPixel(page, 125, 125),
            "after": await readPixel(page, 225, 125),
            "other": await readPixel(page, 440, 280)
        }).toEqual({ "bitmap": WHITE, "after": RED, "other": BLUE });
    });
}
