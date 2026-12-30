import type { DisplayObject } from "../../DisplayObject";
import { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { Shape } from "../../Shape";
import { Sprite } from "../../Sprite";
import { stage } from "../../Stage";
import { renderQueue } from "@next2d/render-queue";
import { $cacheStore } from "@next2d/cache";
import { TextField } from "@next2d/text";
import { execute as textFieldBlinkingUseCase } from "../../../../text/src/TextField/usecase/TextFieldBlinkingUseCase";
import { BlurFilter } from "@next2d/filters";
import { Matrix } from "@next2d/geom";
import { describe, expect, it, beforeEach, afterEach } from "vitest";

const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
const color  = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

const rect = (width: number, height: number, rgb: number): Shape =>
{
    const shape = new Shape();
    shape.graphics.beginFill(rgb).drawRect(0, 0, width, height).endFill();
    return shape;
};

const wrapped = (width: number, height: number, rgb: number): Sprite =>
{
    const sprite = new Sprite();
    sprite.addChild(rect(width, height, rgb));
    return sprite;
};

/**
 * 描画データを作り、その中身を返す
 * Generates the render queue and returns a copy of it
 */
const generateRaw = (): number[] =>
{
    renderQueue.offset = 0;
    stage.$generateRenderQueue(stage, [], matrix, color);
    return Array.from(renderQueue.buffer.subarray(0, renderQueue.offset));
};

/**
 * 写したデータの前に付く目印 (1, 4, 番号, 長さ) の位置を返す
 * Returns the positions of the marks (1, 4, id, length) put before copied records
 */
const findMarks = (queue: number[]): number[] =>
{
    const marks: number[] = [];
    for (let idx = 0; idx < queue.length - 5; ++idx) {
        if (queue[idx] === 1 && queue[idx + 1] === 4 && queue[idx + 2] > 0
            && queue[idx + 3] >= 256 && queue[idx + 4] === 1 && queue[idx + 5] === 0
        ) {
            marks.push(idx);
        }
    }
    return marks;
};

/**
 * 目印を除いた描画データを返す
 * Generates the render queue without the marks
 */
const generate = (): number[] =>
{
    const queue = generateRaw();
    for (const mark of findMarks(queue).reverse()) {
        queue.splice(mark, 4);
    }
    return queue;
};

/**
 * 覚えた描画データをすべて捨て、使い回さずに作ったときの中身を返す（比べる元）
 * Drops every stored record and returns the queue generated without reuse (the reference)
 */
const generateWithoutReuse = (): number[] =>
{
    const drop = (display_object: DisplayObject): void =>
    {
        const target = display_object as DisplayObjectContainer & Shape;
        target.$renderRecordValid = false;
        target.$renderRecordSkip  = 0;
        if (display_object.isContainerEnabled) {
            for (const child of (display_object as DisplayObjectContainer).children) {
                drop(child);
            }
        }
    };
    drop(stage);
    return generate();
};

const countValidContainers = (container: DisplayObjectContainer): number =>
{
    let count = container.$renderRecordValid ? 1 : 0;
    for (const child of container.children) {
        if (child.isContainerEnabled) {
            count += countValidContainers(child as DisplayObjectContainer);
        }
    }
    return count;
};

describe("DisplayObjectContainer render record reuse test", () =>
{
    let root: Sprite;
    let buildings: Sprite[];

    beforeEach(() =>
    {
        stage.rendererWidth  = 800;
        stage.rendererHeight = 600;
        stage.rendererScale  = 1;

        root = new Sprite();
        buildings = [];
        for (let idx = 0; idx < 4; ++idx) {
            const building = new Sprite();
            building.x = idx * 120;
            building.y = 100;
            building.addChild(wrapped(50, 80, 0x336699));
            building.addChild(wrapped(30, 80, 0x993366));
            buildings.push(building);
            root.addChild(building);
        }
        stage.addChild(root);
    });

    afterEach(() =>
    {
        stage.removeChild(root);
        $cacheStore.reset();
    });

    it("copies stored records while nothing changes, with the same output", () =>
    {
        // 1 回目でキャッシュを作り、2 回目で入力を覚え、3 回目で描画データを覚える
        // The 1st pass makes the caches, the 2nd stores the inputs, the 3rd stores the records
        for (let idx = 0; idx < 3; ++idx) {
            generate();
        }
        expect(countValidContainers(root)).toBeGreaterThan(0);

        const copied = generate();
        expect(copied).toEqual(generateWithoutReuse());
    });

    it("puts the same id before a copied record while nothing changes, and a new id after a change", () =>
    {
        for (let idx = 0; idx < 4; ++idx) {
            generateRaw();
        }
        const first = generateRaw();
        const marks = findMarks(first);
        expect(marks).toHaveLength(1);
        expect(first[marks[0] + 2]).toBe(root.$renderRecordId);
        expect(first[marks[0] + 3]).toBe(root.$renderRecordLength);
        expect(first.length).toBeGreaterThanOrEqual(marks[0] + 4 + root.$renderRecordLength);
        expect(generateRaw()).toEqual(first);

        // 変えたあとは、覚え直すまで目印を付けない
        // After a change, no mark is put until the record is stored again
        const id = root.$renderRecordId;
        buildings[0].x = 3;
        expect(findMarks(generateRaw())).toHaveLength(0);
        for (let idx = 0; idx < 40; ++idx) {
            generateRaw();
        }
        const settled = generateRaw();
        const next = findMarks(settled);
        expect(next).toHaveLength(1);
        expect(settled[next[0] + 2]).not.toBe(id);
    });

    it("reflects a change deep inside a stored container", () =>
    {
        for (let idx = 0; idx < 4; ++idx) {
            generate();
        }

        const face = buildings[2].getChildAt(1) as Sprite;
        face.x = 7;

        const output = generate();
        expect(buildings[2].$renderRecordValid).toBe(false);
        expect(output).toEqual(generateWithoutReuse());
    });

    it("reflects a change of the parent position", () =>
    {
        for (let idx = 0; idx < 4; ++idx) {
            generate();
        }

        root.x = 15;
        const output = generate();
        expect(output).toEqual(generateWithoutReuse());
    });

    it("does not copy a record whose render cache was removed", () =>
    {
        for (let idx = 0; idx < 4; ++idx) {
            generate();
        }
        expect(buildings[1].$renderRecordValid).toBe(true);

        // 形は変えずに、描画キャッシュだけを消す
        // Remove only the render cache, without changing the shape
        const shape = (buildings[1].getChildAt(0) as Sprite).getChildAt(0) as Shape;
        $cacheStore.removeById(shape.uniqueKey);

        // 写さずに作り直したので、キャッシュも作り直されている
        // Generated again instead of copied, so the cache was made again
        const output = generate();
        expect($cacheStore.has(shape.uniqueKey)).toBe(true);

        // 同じくキャッシュを消してから、使い回さずに作ったものと同じ
        // The same as generating without reuse after removing the cache in the same way
        $cacheStore.removeById(shape.uniqueKey);
        expect(output).toEqual(generateWithoutReuse());
    });

    describe("text inside", () =>
    {
        let textField: TextField;

        beforeEach(() =>
        {
            textField = new TextField();
            textField.text = "0";
            buildings[3].addChild(textField);
            for (let idx = 0; idx < 4; ++idx) {
                generate();
            }
        });

        it("stores a container with unchanged text", () =>
        {
            expect(buildings[3].$renderRecordValid).toBe(true);
            expect(root.$renderRecordValid).toBe(true);
            const output = generate();
            expect(output).toEqual(generateWithoutReuse());
        });

        const changes: [string, (text_field: TextField) => void][] = [
            ["text", (text_field) => { text_field.text = "changed" }],
            ["border", (text_field) => { text_field.border = true }],
            ["background", (text_field) => { text_field.background = true }],
            ["width", (text_field) => { text_field.width = 321 }],
            ["autoSize", (text_field) => { text_field.autoSize = "left" }],
            ["stopIndex", (text_field) => { text_field.stopIndex = 0 }],
            ["focusVisible", (text_field) => { textFieldBlinkingUseCase(text_field) }],
            ["x", (text_field) => { text_field.x = 5 }],
            ["scaleX", (text_field) => { text_field.scaleX = 2 }],
            ["alpha", (text_field) => { text_field.alpha = 0.5 }],
            ["visible", (text_field) => { text_field.visible = false }],
            ["blendMode", (text_field) => { text_field.blendMode = "add" }]
        ];
        for (const [name, change] of changes) {
            it(`does not copy an old record after changing ${name}`, () =>
            {
                const before = generate();
                change(textField);
                const output = generate();
                expect(output).not.toEqual(before);

                // 落ち着いた後の描画データも、使い回さずに作ったものと同じ
                // Once settled, the output still equals the one generated without reuse
                for (let idx = 0; idx < 40; ++idx) {
                    generate();
                }
                expect(root.$renderRecordValid).toBe(true);
                const settled = generate();
                expect(settled).toEqual(generateWithoutReuse());
            });
        }

        it("does not copy a record whose text cache was removed", () =>
        {
            $cacheStore.removeById(textField.uniqueKey);
            const output = generate();
            expect($cacheStore.has(textField.uniqueKey)).toBe(true);
            $cacheStore.removeById(textField.uniqueKey);
            expect(output).toEqual(generateWithoutReuse());
        });

        it("does not store a container whose text has filters or cacheAsBitmap", () =>
        {
            textField.filters = [new BlurFilter(4, 4)];
            for (let idx = 0; idx < 40; ++idx) {
                generate();
            }
            expect(buildings[3].$renderRecordValid).toBe(false);

            textField.filters = null;
            textField.cacheAsBitmap = new Matrix(2, 0, 0, 2, 0, 0);
            for (let idx = 0; idx < 40; ++idx) {
                generate();
            }
            expect(buildings[3].$renderRecordValid).toBe(false);
            expect(buildings[0].$renderRecordValid).toBe(true);
        });
    });

    it("reflects a change inside a subtree after it was hidden and shown again", () =>
    {
        const hidden = buildings[0];
        const face   = hidden.getChildAt(0) as Sprite;
        for (let idx = 0; idx < 4; ++idx) {
            generate();
        }

        // 隠しているあいだに中を変えると、中の印は読み飛ばされて残る
        // Changing the inside while hidden leaves the marks inside, as it is skipped
        hidden.visible = false;
        face.x = 3;
        for (let idx = 0; idx < 4; ++idx) {
            generate();
        }

        hidden.visible = true;
        for (let idx = 0; idx < 4; ++idx) {
            generate();
        }

        // 残った印で伝搬が止まらず、変更が画面に出る
        // The marks left inside do not stop the propagation, so the change is shown
        (face.getChildAt(0) as Shape).x = 9;
        const output = generate();
        expect(output).toEqual(generateWithoutReuse());
    });
});
