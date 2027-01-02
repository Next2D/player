import { test, expect } from "@playwright/test";

test("圧縮された JSON を同時に読み込んでも、それぞれの Loader に自分の中身が入る", async ({ page }) => {
    await page.goto("/e2e/pages/video/loop.html");
    await page.waitForFunction(() => (window as any).video);

    const results = await page.evaluate(async () => {
        const { Loader } = (window as any).next2d.display;

        // symbols の名前で、どの JSON の中身かを見分ける
        const compress = async (name: string): Promise<object> => {
            const json = encodeURIComponent(JSON.stringify({
                "stage": { "width": 100, "height": 100, "fps": 60, "bgColor": "#ffffff" },
                "characters": [{ "extends": "next2d.display.MovieClip", "controller": [], "dictionary": [], "labels": [], "placeMap": [], "placeObjects": [], "sounds": [] }],
                "symbols": [[name, 0]]
            }));
            const stream = new Blob([json]).stream().pipeThrough(new CompressionStream("deflate"));
            const buffer = new Uint8Array(await new Response(stream).arrayBuffer());
            return { "type": "zlib", "buffer": Array.from(buffer) };
        };

        const names = ["a", "b", "c"];
        const objects: any[] = await Promise.all(names.map(compress));
        // 壊れたデータは、その Loader だけが失敗する
        objects.splice(1, 0, { "type": "zlib", "buffer": [0x78, 0x9c, 0x07] });

        return Promise.all(objects.map(async (object) => {
            const loader = new Loader();
            let complete = 0;
            loader.contentLoaderInfo.addEventListener("complete", () => { ++complete });
            const state = await Promise.race([
                loader.loadJSON(object).then(() => "loaded", () => "failed"),
                new Promise((resolve) => { setTimeout(() => resolve("timeout"), 3000) })
            ]);
            return [state, complete, Array.from(loader.contentLoaderInfo.data?.symbols.keys() ?? [])];
        }));
    });

    expect(results).toEqual([
        ["loaded", 1, ["a"]],
        ["failed", 0, []],
        ["loaded", 1, ["b"]],
        ["loaded", 1, ["c"]]
    ]);
});

test("壊れた JSON を load() すると、待ち続けずに失敗する", async ({ page }) => {
    await page.route(/broken\.json$/, (route) => route.fulfill({ "json": { "type": "zlib", "buffer": [0x78, 0x9c, 0x07] } }));
    await page.goto("/e2e/pages/video/loop.html");
    await page.waitForFunction(() => (window as any).video);

    expect(await page.evaluate(() => {
        const { display, net } = (window as any).next2d;
        return Promise.race([
            new display.Loader().load(new net.URLRequest("/broken.json")).then(() => "loaded", () => "failed"),
            new Promise((resolve) => { setTimeout(() => resolve("timeout"), 3000) })
        ]);
    })).toBe("failed");
});
