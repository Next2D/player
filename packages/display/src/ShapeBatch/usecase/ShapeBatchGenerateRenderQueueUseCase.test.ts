import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Matrix } from "@next2d/geom";
import { renderQueue } from "@next2d/render-queue";
import { $cacheStore, $cacheIdRegistry } from "@next2d/cache";
import { Shape } from "../../Shape";
import { Sprite } from "../../Sprite";
import { Graphics } from "../../Graphics";
import { ShapeBatch } from "../../ShapeBatch";
import { execute } from "./ShapeBatchGenerateRenderQueueUseCase";
import { execute as shapeGenerateRenderQueueUseCase } from "../../Shape/usecase/ShapeGenerateRenderQueueUseCase";
import { execute as displayObjectContainerGenerateRenderQueueUseCase } from "../../DisplayObjectContainer/usecase/DisplayObjectContainerGenerateRenderQueueUseCase";
import { $renderRecordState } from "../../DisplayObjectUtil";

describe("ShapeBatchGenerateRenderQueueUseCase.js test", () =>
{
    const identity = new Float32Array([1, 0, 0, 1, 0, 0]);
    const color = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
    const batches: ShapeBatch[] = [];
    const shapes: Shape[] = [];
    let savedBuffer: Float32Array;
    let savedOffset: number;
    let nextColor = 0x102030;

    // 試験ごとに中身の違う描画命令にして、ほかの試験のキャッシュと混ざらないようにする
    // Each test uses different drawing commands, so caches of other tests are not shared
    const makeGraphics = (width = 20, height = 30): Graphics => {
        const graphics = new Graphics();
        graphics.beginFill(nextColor++).drawRect(0, 0, width, height).endFill();
        return graphics;
    };
    const makeBatch = (): ShapeBatch => {
        const batch = new ShapeBatch();
        batches.push(batch);
        return batch;
    };
    const generate = (batch: ShapeBatch, matrix = identity, transform = color): Float32Array => {
        renderQueue.offset = 0;
        execute(batch, matrix, transform, 800, 600);
        batch.changed = false;
        return renderQueue.buffer.slice(0, renderQueue.offset);
    };

    beforeEach(() => {
        savedBuffer = renderQueue.buffer;
        savedOffset = renderQueue.offset;
        renderQueue.buffer = new Float32Array(4096);
        renderQueue.offset = 0;
        $renderRecordState.hitShapes.length = 0;
    });
    afterEach(() => {
        vi.restoreAllMocks();
        for (const batch of batches) {
            batch.clear();
        }
        batches.length = 0;
        for (const shape of shapes) {
            $cacheIdRegistry.release(shape);
        }
        shapes.length = 0;
        $renderRecordState.hitShapes.length = 0;
        renderQueue.buffer = savedBuffer;
        renderQueue.offset = savedOffset;
    });

    it("writes the same image record as a cacheAsBitmap Shape scaled inside a container", () =>
    {
        // Shape: 自分の拡大率 3 (= 解像度)、親で 0.5 倍・30 度回転・移動
        // Shape: own scale 3 (= resolution), parent scales by 0.5, rotates 30 degrees and moves
        const graphics = makeGraphics();
        const parent = new Matrix();
        parent.scale(0.5, 0.5);
        parent.rotate(30 * Math.PI / 180);
        parent.translate(100, 50);

        const batch = makeBatch();
        batch.addSource(graphics, 3);
        const index = batch.addInstance(0);
        const display = new Matrix(3, 0, 0, 3, 0, 0);
        display.concat(parent);
        batch.setMatrix(index, display.a, display.b, display.c, display.d, display.tx, display.ty);
        const batchQueue = generate(batch);

        // 入れ物の見出し: 表示・入れ物・ブレンド通常・レイヤー無し・マスク無し・子 1 つ、子の depth と clipDepth
        // Container header: shown, container, normal blend, no layer, no mask, one child; child depth and clipDepth
        expect(Array.from(batchQueue.subarray(0, 8))).toEqual([1, 0, 11, 0, 0, 1, -1, 0]);

        const shape = new Shape();
        shapes.push(shape);
        shape.graphics.beginFill(nextColor - 1).drawRect(0, 0, 20, 30).endFill();
        shape.cacheAsBitmap = new Matrix();
        shape.scaleX = 3;
        shape.scaleY = 3;
        renderQueue.offset = 0;
        shapeGenerateRenderQueueUseCase(shape, parent.rawData, color, 800, 600);
        const shapeQueue = renderQueue.buffer.slice(0, renderQueue.offset);

        // instanceId (31) より前は同じ
        // Everything before instanceId (31) is the same
        const image = batchQueue.subarray(8);
        for (let idx = 0; idx < 31; ++idx) {
            expect(image[idx]).toBeCloseTo(shapeQueue[idx], 3);
        }
        expect(image[26]).toBe(2);
        expect(image[29]).toBe(3);
        expect(image[30]).toBe(3);

        // 先に作った ShapeBatch はキャッシュが無いので描画命令を送り、同じ中身の Shape はそのキャッシュを使う
        // The ShapeBatch made first has no cache and sends its commands; the Shape with the same content uses that cache
        const commands = graphics.buffer;
        expect(image[32]).toBe(0);
        expect(image[33]).toBe(commands.length);
        expect(Array.from(image.subarray(34, 34 + commands.length))).toEqual(Array.from(commands));
        expect(Array.from(image.subarray(34 + commands.length))).toEqual([11, 0]);
        expect(shapeQueue[32]).toBe(1);
    });

    it("writes the bounds of the four transformed corners for any sign of the matrix", () =>
    {
        // 原点をずらした図形を、反転・回転・傾きを含む行列で置き、4 隅を変換した範囲と比べる
        // Place a shape off the origin with matrices including flips, rotations and skews, and
        // compare with the bounds of the four transformed corners
        const graphics = new Graphics();
        graphics.beginFill(nextColor++).drawRect(-5, -7, 20, 30).endFill();
        const batch = makeBatch();
        const index = batch.addInstance(batch.addSource(graphics));
        const cases: number[][] = [
            [1, 0, 0, 1, 400, 300],
            [-1, 0, 0, 1, 400, 300],
            [1, 0, 0, -1, 400, 300],
            [-1.5, 0, 0, -0.5, 400, 300],
            [0, 1, -1, 0, 400, 300],
            [0, -2, 1, 0, 400, 300],
            [0.8, 0.6, -0.6, 0.8, 400, 300],
            [-0.8, 0.6, -0.6, -0.8, 400, 300],
            [0.8, -0.6, 0.6, 0.8, 400, 300],
            [1, 0.3, -0.4, 1, 400, 300],
            [-1, -0.3, 0.4, -1, 400, 300]
        ];
        for (const [a, b, c, d, tx, ty] of cases) {
            batch.setMatrix(index, a, b, c, d, tx, ty);
            const image = generate(batch).subarray(8);
            const xs = [-5, 15, -5, 15].map((x, i) => a * x + c * (i < 2 ? -7 : 23) + tx);
            const ys = [-5, 15, -5, 15].map((x, i) => b * x + d * (i < 2 ? -7 : 23) + ty);
            expect(Array.from(image.subarray(16, 20))).toEqual([
                Math.fround(Math.min(...xs)), Math.fround(Math.min(...ys)),
                Math.fround(Math.max(...xs)), Math.fround(Math.max(...ys))
            ]);
        }
    });

    it("pushes only 0 for hidden, outside and transparent images", () =>
    {
        const batch = makeBatch();
        const source = batch.addSource(makeGraphics());
        batch.addInstance(source);
        const hidden = batch.addInstance(source);
        const outside = batch.addInstance(source);
        batch.setVisible(hidden, false);
        batch.setMatrix(outside, 1, 0, 0, 1, 900, 0);

        const queue = generate(batch);
        expect(queue[5]).toBe(3);
        const first = queue.subarray(6);
        expect(first[2]).toBe(1);
        // 1 枚目: depth, clipDepth, 記録 (描画命令を送る), 2 枚目と 3 枚目は depth, clipDepth, 0
        // First: depth, clipDepth, record (sending commands); second and third are depth, clipDepth, 0
        expect(Array.from(queue.subarray(queue.length - 6))).toEqual([-1, 0, 0, -1, 0, 0]);

        batch.visible = false;
        expect(Array.from(generate(batch))).toEqual([0]);

        batch.visible = true;
        batch.alpha = 0;
        expect(Array.from(generate(batch))).toEqual([0]);
    });

    it("sends drawing commands on a miss and keeps the source for container reuse on a hit", () =>
    {
        const batch = makeBatch();
        const source = batch.addSource(makeGraphics(), 2);
        batch.addInstance(source);
        batch.addInstance(source);

        const blockBefore = $renderRecordState.block;
        const miss = generate(batch);
        expect(miss[6 + 2 + 32]).toBe(0);
        expect($renderRecordState.block).toBe(blockBefore + 1);
        expect($renderRecordState.hitShapes.length).toBe(0);

        batch.invalidate();
        const hit = generate(batch);
        expect(hit[6 + 2 + 32]).toBe(1);
        expect(hit.length).toBe(6 + 2 * (2 + 32 + 1 + 2));
        expect($renderRecordState.block).toBe(blockBefore + 1);
        // 2 枚とも同じ元なので、覚えるのは 1 つ
        // Both images share the source, so it is kept once
        expect($renderRecordState.hitShapes).toEqual([batch.$sources[0]]);
    });

    it("copies the previous record while nothing changes", () =>
    {
        const batch = makeBatch();
        const source = batch.addSource(makeGraphics());
        batch.addInstance(source);
        generate(batch);
        const stored = generate(batch);
        expect(batch.$renderRecordValid).toBe(true);

        const keys = vi.spyOn($cacheStore, "generateKeys");
        $renderRecordState.hitShapes.length = 0;
        const copied = generate(batch);
        expect(copied).toEqual(stored);
        expect(keys).not.toHaveBeenCalled();
        expect($renderRecordState.hitShapes).toEqual([batch.$sources[0]]);

        // 親の行列が変わったら作り直す
        // Regenerated when the parent matrix changes
        const moved = generate(batch, new Float32Array([1, 0, 0, 1, 10, 0]));
        expect(moved[6 + 2 + 6]).toBe(10);

        // 画像の行列が変わったら作り直し、その回は覚えない
        // Regenerated when an image matrix changes, and not stored on that pass
        batch.setMatrix(0, 1, 0, 0, 1, 5, 0);
        expect(batch.$renderRecordValid).toBe(false);
        renderQueue.offset = 0;
        execute(batch, identity, color, 800, 600);
        expect(renderQueue.buffer[6 + 2 + 6]).toBe(5);
        expect(batch.$renderRecordValid).toBe(false);
    });

    it("regenerates when the cache was removed", () =>
    {
        const batch = makeBatch();
        const source = batch.addSource(makeGraphics());
        batch.addInstance(source);
        generate(batch);
        generate(batch);
        expect(batch.$renderRecordValid).toBe(true);

        $cacheStore.removeById(batch.$sources[0].uniqueKey);
        const queue = generate(batch);
        expect(queue[6 + 2 + 32]).toBe(0);
    });

    it("re-acquires the cache ID when the source is invalidated", () =>
    {
        const batch = makeBatch();
        const source = batch.addSource(makeGraphics());
        batch.addInstance(source);
        generate(batch);
        const release = vi.spyOn($cacheIdRegistry, "release");
        const owner = batch.$sources[0].owner;

        const graphics = batch.$sources[0].graphics;
        graphics.clear();
        graphics.beginFill(nextColor++).drawRect(0, 0, 40, 10).endFill();
        batch.invalidateSource(source);
        expect(release).toHaveBeenCalledWith(owner);
        expect(batch.$sources[0].uniqueKey).toBe("");

        const queue = generate(batch);
        expect(batch.$sources[0].uniqueKey).not.toBe("");
        expect(queue[6 + 2 + 22]).toBe(40);
        expect(queue[6 + 2 + 32]).toBe(0);
    });

    it("multiplies the parent matrix and color transform", () =>
    {
        const batch = makeBatch();
        const source = batch.addSource(makeGraphics(), 2);
        const index = batch.addInstance(source);
        batch.setMatrix(index, 2, 0, 0, 2, 10, 20);
        batch.x = 100;

        const queue = generate(batch, new Float32Array([0.5, 0, 0, 0.5, 0, 0]), new Float32Array([1, 1, 1, 0.5, 0, 0, 0, 0]));
        const image = queue.subarray(8);
        expect(Array.from(image.subarray(2, 8))).toEqual([1, 0, 0, 1, 55, 10]);
        expect(image[11]).toBe(0.5);
        // ラスタライズの倍率は解像度だけで決まる
        // The rasterization scale comes from the resolution only
        expect(image[29]).toBe(2);
        expect(image[30]).toBe(2);
    });

    it("is dispatched by the container render queue", () =>
    {
        const sprite = new Sprite();
        const batch = makeBatch();
        batch.addInstance(batch.addSource(makeGraphics()));
        sprite.addChild(batch);

        renderQueue.offset = 0;
        displayObjectContainerGenerateRenderQueueUseCase(sprite, [], identity, color, 800, 600);
        const queue = renderQueue.buffer.slice(0, renderQueue.offset);
        // 入れ物 (6)、子の depth と clipDepth (2)、ShapeBatch の見出し
        // Container (6), child depth and clipDepth (2), ShapeBatch header
        expect(Array.from(queue.subarray(8, 14))).toEqual([1, 0, 11, 0, 0, 1]);
        expect(batch.changed).toBe(false);

        batch.visible = false;
        renderQueue.offset = 0;
        displayObjectContainerGenerateRenderQueueUseCase(sprite, [], identity, color, 800, 600);
        expect(renderQueue.offset).toBe(9);
        expect(renderQueue.buffer[8]).toBe(0);
    });

    // 試験ごとに中身の違う画素にして、ほかの試験のキャッシュと混ざらないようにする
    // Each test uses different pixels, so caches of other tests are not shared
    const makePixels = (width: number, height: number): Uint8Array => {
        const pixels = new Uint8Array(width * height * 4);
        const seed = nextColor++;
        for (let idx = 0; idx < pixels.length; ++idx) {
            pixels[idx] = seed + idx * 7 & 0xff;
        }
        return pixels;
    };

    it("writes the same image record as a Shape given the same pixels with setBitmapBuffer", () =>
    {
        const pixels = makePixels(6, 5);
        const parent = new Matrix();
        parent.rotate(20 * Math.PI / 180);
        parent.translate(120, 40);

        const batch = makeBatch();
        const source = batch.addBitmapSource(6, 5, pixels);
        const index = batch.addInstance(source);
        const display = new Matrix(2, 0, 0, 2, -3, -10);
        display.concat(parent);
        batch.setMatrix(index, display.a, display.b, display.c, display.d, display.tx, display.ty);
        const batchQueue = generate(batch);
        expect(Array.from(batchQueue.subarray(0, 8))).toEqual([1, 0, 11, 0, 0, 1, -1, 0]);

        const shape = new Shape();
        shapes.push(shape);
        shape.setBitmapBuffer(6, 5, pixels);
        shape.scaleX = 2;
        shape.scaleY = 2;
        shape.x = -3;
        shape.y = -10;
        renderQueue.offset = 0;
        shapeGenerateRenderQueueUseCase(shape, parent.rawData, color, 800, 600);
        const shapeQueue = renderQueue.buffer.slice(0, renderQueue.offset);

        // instanceId (31) より前は同じ。同じ配列なので、キャッシュの ID も同じ
        // Everything before instanceId (31) is the same; the same array gives the same cache ID
        const image = batchQueue.subarray(8);
        for (let idx = 0; idx < 31; ++idx) {
            expect(image[idx]).toBeCloseTo(shapeQueue[idx], 3);
        }
        expect(image[26]).toBe(1);
        expect(image[27]).toBe(shapeQueue[27]);
        expect(image[28]).toBe(0);

        // 先に作った ShapeBatch が画素を送り (4 バイトずつ詰める)、Shape はそのキャッシュを使う
        // The ShapeBatch made first sends the pixels (4 bytes per element); the Shape uses that cache
        const words = Math.ceil(pixels.length / 4);
        expect(image[32]).toBe(0);
        expect(image[33]).toBe(pixels.length);
        const sent = new Uint8Array(image.buffer, image.byteOffset + 34 * 4, pixels.length);
        expect(Array.from(sent)).toEqual(Array.from(pixels));
        expect(Array.from(image.subarray(34 + words))).toEqual([11, 0]);
        expect(shapeQueue[32]).toBe(1);
    });

    it("blocks the parent record on a pixel send and reuses the record on a hit", () =>
    {
        const batch = makeBatch();
        const source = batch.addBitmapSource(4, 4, makePixels(4, 4));
        batch.addInstance(source);

        const blockBefore = $renderRecordState.block;
        const miss = generate(batch);
        expect(miss[6 + 2 + 32]).toBe(0);
        expect($renderRecordState.block).toBe(blockBefore + 1);

        batch.invalidate();
        const hit = generate(batch);
        expect(hit[6 + 2 + 32]).toBe(1);
        expect(hit.length).toBe(6 + 2 + 32 + 1 + 2);
        expect($renderRecordState.hitShapes).toEqual([batch.$sources[source]]);

        // 変わっていなければ、前の回の描画データを写す
        // When nothing changed, the previous render data is copied
        $renderRecordState.hitShapes.length = 0;
        expect(Array.from(generate(batch))).toEqual(Array.from(hit));
        expect($renderRecordState.hitShapes).toEqual([batch.$sources[source]]);
    });

    it("switches the source of an image and replaces the pixels of a source", () =>
    {
        const first = makePixels(4, 4);
        const second = makePixels(8, 2);
        const batch = makeBatch();
        const a = batch.addBitmapSource(4, 4, first);
        const b = batch.addBitmapSource(8, 2, second);
        const index = batch.addInstance(a);
        generate(batch);
        const keyA = batch.$sources[a].uniqueKey;

        batch.setSourceIndex(index, b);
        const queue = generate(batch);
        expect(queue[8 + 22]).toBe(8);
        expect(queue[8 + 23]).toBe(2);
        expect(queue[8 + 27]).toBe(+batch.$sources[b].uniqueKey);

        // 画素を差し替えると、前の画像の ID を手放して取り直す
        // Replacing the pixels releases the previous image's ID and takes another one
        const release = vi.spyOn($cacheIdRegistry, "release");
        batch.setSourceBitmap(a, 2, 2, makePixels(2, 2));
        expect(release).toHaveBeenCalledWith(batch.$sources[a].owner);
        batch.setSourceIndex(index, a);
        const replaced = generate(batch);
        expect(replaced[8 + 22]).toBe(2);
        expect(replaced[8 + 33]).toBe(16);
        expect(batch.$sources[a].uniqueKey).not.toBe("");
        expect(keyA).not.toBe("");
    });

    it("pushes only 0 for an empty pixel source", () =>
    {
        const batch = makeBatch();
        batch.addInstance(batch.addBitmapSource(0, 0, new Uint8Array(0)));
        expect(Array.from(generate(batch))).toEqual([1, 0, 11, 0, 0, 1, -1, 0, 0]);
    });
});
