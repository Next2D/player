import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

// ボタンは 400x300 のステージの四隅に 40x40 で置いてある。押す点は、それぞれの中心
const BUTTONS: [string, number, number][] = [["red", 20, 20], ["green", 380, 20], ["blue", 20, 280], ["black", 380, 280]];

const SCENES = [
    { "name": "ページの左上", "left": 0, "top": 0, "width": 400, "height": 300, "scroll": [0, 0] },
    { "name": "余白がある", "left": 150, "top": 80, "width": 400, "height": 300, "scroll": [0, 0] },
    { "name": "スクロールした先", "left": 500, "top": 900, "width": 400, "height": 300, "scroll": [420, 760] },
    { "name": "拡大して左右に余りがある", "left": 100, "top": 60, "width": 900, "height": 600, "scroll": [0, 0] },
    { "name": "縮小して上下に余りがある", "left": 100, "top": 60, "width": 200, "height": 400, "scroll": [0, 0] }
];

for (const deviceScaleFactor of [1, 2]) {
    test.describe(`ページに埋め込んだステージのポインター座標（画面の倍率 ${deviceScaleFactor}）`, () => {
        test.use({ deviceScaleFactor });

        for (const scene of SCENES) {
            test(scene.name, async ({ page }) => {
                const { left, top, width, height, scroll } = scene;
                await page.goto(`/e2e/pages/pointer/embedded.html?left=${left}&top=${top}&width=${width}&height=${height}`);
                await waitForRender(page);
                await page.evaluate(([x, y]) => window.scrollTo(x, y), scroll);

                // canvas の位置を使わず、埋め込んだ枠の位置だけから、押す場所を決める
                const scale = Math.min(width / 400, height / 300);
                const originX = left - scroll[0] + (width - 400 * scale) / 2;
                const originY = top - scroll[1] + (height - 300 * scale) / 2;
                for (const [, x, y] of BUTTONS) {
                    await page.mouse.click(originX + x * scale, originY + y * scale);
                    // ダブルクリックと見なされない間隔をあける
                    await page.waitForTimeout(350);
                }

                const pressed = await page.evaluate(() => (window as any).pressed as [string, number, number][]);
                expect(pressed.map(([name]) => name)).toEqual(BUTTONS.map(([name]) => name));
                pressed.forEach(([, x, y], index) => {
                    expect(Math.abs(x - BUTTONS[index][1])).toBeLessThan(1.5);
                    expect(Math.abs(y - BUTTONS[index][2])).toBeLessThan(1.5);
                });
            });
        }
    });
}
