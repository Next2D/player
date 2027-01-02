import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";

const open = async (page: Page) => {
    await page.goto("/e2e/pages/pointer/embedded.html?left=0&top=0&width=400&height=300");
    await waitForRender(page);
    await page.evaluate(() => {
        const { stage, Shape, Sprite } = (window as any).next2d.display;
        const { TextField } = (window as any).next2d.text;
        const root = stage.getChildAt(0);
        const logs: string[] = (window as any).logs = [];
        // 下地の図形と文字を重ねた、1 つのボタン
        const button = new Sprite();
        const shape = button.addChild(new Shape());
        shape.graphics.beginFill(0xcccccc).drawRect(0, 0, 200, 100).endFill();
        const label = button.addChild(new TextField());
        label.width = 80;
        label.height = 40;
        label.text = "BUTTON";
        button.x = 100;
        button.y = 100;
        root.addChild(button);
        ["red", "green", "blue", "black", "button"].forEach((name, index) => {
            for (const type of ["pointerdown", "dblclick"]) {
                root.getChildAt(index).addEventListener(type, () => { logs.push(`${name}:${type}`) });
            }
        });
    });
    await page.waitForTimeout(200);
};

// 実際の操作の速さに左右されないよう、ページの中で続けて押す
const press = (page: Page, points: [number, number][]) => page.evaluate((points) => {
    const canvas = document.querySelector("canvas")!;
    canvas.setPointerCapture = () => {};
    for (const [clientX, clientY] of points) {
        for (const type of ["pointerdown", "pointerup"]) {
            canvas.dispatchEvent(new PointerEvent(type, { clientX, clientY, "pointerId": 1, "bubbles": true, "cancelable": true }));
        }
    }
    return (window as any).logs as string[];
}, points);

const RED: [number, number] = [20, 20];
const GREEN: [number, number] = [380, 20];
const BLUE: [number, number] = [20, 280];

test("別のボタンを素早く続けて押すと、どれにも pointerdown が届く", async ({ page }) => {
    await open(page);
    expect(await press(page, [RED, GREEN, BLUE])).toEqual(["red:pointerdown", "green:pointerdown", "blue:pointerdown"]);
});

test("何もない所の直後にボタンを押しても、pointerdown が届く", async ({ page }) => {
    await open(page);
    expect(await press(page, [[200, 50], RED])).toEqual(["red:pointerdown"]);
});

test("同じボタンを素早く 2 回押すと、ダブルクリックになる", async ({ page }) => {
    await open(page);
    expect(await press(page, [RED, GREEN, GREEN])).toEqual(["red:pointerdown", "green:pointerdown", "green:dblclick"]);
});

test("1 つのボタンの下地と文字を続けて押しても、ダブルクリックになる", async ({ page }) => {
    await open(page);
    expect(await press(page, [[280, 180], [110, 110]])).toEqual(["button:pointerdown", "button:dblclick"]);
});
