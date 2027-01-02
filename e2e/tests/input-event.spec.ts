import { test, expect } from "@playwright/test";

test("保存したキー・ホイール・ポインターのイベントの値は、次の入力で変わらない", async ({ page }) => {
    await page.goto("/e2e/pages/video/loop.html");
    await page.waitForFunction(() => (window as any).video);
    await page.evaluate(() => {
        const { stage } = (window as any).next2d.display;
        const saved: any[] = (window as any).saved = [];
        // 画面の倍率で変わる値もあるので、受け取った時の値と比べる
        const first: number[] = (window as any).first = [];
        const read = (window as any).read = (event: any) => event.keyCode ?? event.deltaY ?? event.pageX;
        for (const type of ["keydown", "wheel", "pointerdown"]) {
            stage.addEventListener(type, (event: any) => { saved.push(event); first.push(read(event)) });
        }
    });

    await page.mouse.move(390, 290);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowRight");
    await page.mouse.wheel(0, 120);
    await page.mouse.wheel(0, -60);
    await page.mouse.click(390, 290);
    await page.waitForTimeout(400);
    await page.mouse.click(380, 280);
    await page.waitForFunction(() => (window as any).saved.length >= 6);

    const [first, later] = await page.evaluate(() =>
        [(window as any).first, (window as any).saved.map((window as any).read)]);
    expect(later).toEqual(first);
    expect(new Set(first).size).toBe(6);
    expect(first.slice(0, 2)).toEqual([37, 39]);
});
