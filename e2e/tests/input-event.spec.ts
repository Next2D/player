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

test("入力欄ではない文字をクリックしても、stage にキー入力が届く", async ({ page }) => {
    await page.goto("/e2e/pages/video/loop.html");
    await page.waitForFunction(() => (window as any).video);
    await page.evaluate(() => {
        const { stage } = (window as any).next2d.display;
        const { TextField } = (window as any).next2d.text;
        const keys: string[] = (window as any).keys = [];
        for (const type of ["keydown", "keyup"]) {
            stage.addEventListener(type, (event: any) => { keys.push(`${type}:${event.keyCode}`) });
        }
        const root = (window as any).video.parent;
        const fields: any = (window as any).fields = {};
        for (const [name, type, y] of [["label", "static", 20], ["input", "input", 100]] as const) {
            const field = fields[name] = new TextField();
            field.type = type;
            field.width = 200;
            field.height = 40;
            field.text = "SCORE";
            field.y = y;
            root.addChild(field);
        }
        // クリックがその文字に当たったことも確かめる
        fields.hits = 0;
        fields.label.addEventListener("pointerdown", () => { ++fields.hits });
    });
    await page.waitForTimeout(200);

    // ステージは画面に合わせて拡大し、中央に置かれる
    const click = async (x: number, y: number) => {
        const { width, height } = page.viewportSize()!;
        const scale = Math.min(width / 400, height / 300);
        await page.mouse.click((width - 400 * scale) / 2 + x * scale, (height - 300 * scale) / 2 + y * scale);
        // ダブルクリックと見なされない間隔をあける
        await page.waitForTimeout(350);
    };
    const take = () => page.evaluate(() => (window as any).keys.splice(0));
    const arrow = ["keydown:37", "keyup:37"];

    await click(20, 40);
    await page.keyboard.press("ArrowLeft");
    expect(await page.evaluate(() => (window as any).fields.hits)).toBe(1);
    expect(await take()).toEqual(arrow);

    // 入力欄を選んでいる間は、今までどおり stage には届かない
    await click(20, 120);
    expect(await page.evaluate(() => (window as any).fields.input.focus)).toBe(true);
    await page.keyboard.press("ArrowLeft");
    expect(await take()).toEqual([]);

    // 入力欄から文字へ移ると、また届く
    await click(20, 40);
    expect(await page.evaluate(() => (window as any).fields.input.focus)).toBe(false);
    await page.keyboard.press("ArrowLeft");
    expect(await take()).toEqual(arrow);
});
