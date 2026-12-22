import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

type Point = { "x": number; "y": number };

const RED   = [200, 60, 40];
const BLUE  = [40, 80, 200];
const GREEN = [40, 160, 80];
const WHITE = [255, 255, 255];

test.describe("マスクの中のマスク（WebGPU）", () => {

    test.beforeEach(async ({ page }) => {
        await page.goto("/e2e/pages/mask/nested-mask.html");
        const hasWebGPU = await page.evaluate(async () => !!await navigator.gpu?.requestAdapter());
        test.skip(!hasWebGPU, "WebGPU が使える環境だけで確認する");
        await waitForRender(page);
    });

    // WebGPU で 2 段以上重ねると、検証エラーでフレームごと捨てられ、画面全体が消えていた
    for (const level of [2, 3, 6, 8]) {
        test(`${level} 段重ねても、すべてのマスクの内側だけを描く`, async ({ page }) => {
            const probes = await page.evaluate(() => Reflect.get(window, "__PROBES__")) as Record<string, Record<string, Point>>;
            const read = (point: Point): Promise<number[]> => readPixel(page, point.x, point.y);
            const probe = probes[`level${level}`];
            expect({
                "inside": await read(probe.inside),
                "outsideOuter": await read(probe.outsideOuter),
                "outsideInner": await read(probe.outsideInner)
            }).toEqual({ "inside": RED, "outsideOuter": WHITE, "outsideInner": WHITE });
        });
    }

    test("内側のマスクを抜けた後の兄弟と、マスクの無い図形も描く", async ({ page }) => {
        const probes = await page.evaluate(() => Reflect.get(window, "__PROBES__"));
        const read = (point: Point): Promise<number[]> => readPixel(page, point.x, point.y);
        expect({
            "upper": await read(probes.sibling.upper),
            "lower": await read(probes.sibling.lower),
            "outside": await read(probes.sibling.outside),
            "after": await read(probes.after)
        }).toEqual({ "upper": RED, "lower": BLUE, "outside": WHITE, "after": GREEN });
    });

    test("1 つのマスクに図形が 8 個あっても、画面が消えずに全部の内側を描く", async ({ page }) => {
        const probes = await page.evaluate(() => Reflect.get(window, "__PROBES__"));
        const read = (point: Point): Promise<number[]> => readPixel(page, point.x, point.y);
        expect({
            "first": await read(probes.many.first),
            "gap": await read(probes.many.gap),
            "last": await read(probes.many.last)
        }).toEqual({ "first": RED, "gap": WHITE, "last": RED });
    });
});
