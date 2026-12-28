import { execute } from "./DisplayObjectContainerGenerateRenderQueueUseCase";
import { execute as stageGenerateRenderQueueUseCase } from "../../Stage/usecase/StageGenerateRenderQueueUseCase";
import { TextField } from "@next2d/text";
import { describe, expect, it } from "vitest";
import { renderQueue } from "@next2d/render-queue";
import { $cacheStore } from "@next2d/cache";
import { MovieClip } from "../../MovieClip";
import { Shape } from "../../Shape";
import { $RENDERER_CONTAINER_TYPE } from "../../DisplayObjectUtil";
import { ColorTransform, Matrix } from "@next2d/geom";
import { BlurFilter } from "@next2d/filters";
import { stage } from "../../Stage";

describe("DisplayObjectContainerGenerateRenderQueueUseCase.js test", () =>
{
    it("execute test", () =>
    {
        const movieClip = new MovieClip();
        movieClip.addChild(new MovieClip());
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        renderQueue.offset = 0;
        expect(renderQueue.offset).toBe(0);

        renderQueue.buffer.fill(0);
        expect(renderQueue.buffer.length).toBe(256);

        execute(
            movieClip, [], matrix, colorTransform,
            0, 0
        );

        expect(renderQueue.buffer[0]).toBe(1);
        expect(renderQueue.buffer[1]).toBe($RENDERER_CONTAINER_TYPE);
        expect(renderQueue.buffer[2]).toBe(11);
        expect(renderQueue.buffer[3]).toBe(0); // normal blendMode
        expect(renderQueue.buffer[4]).toBe(0);
        expect(renderQueue.buffer[5]).toBe(movieClip.children.length);
        expect(renderQueue.buffer[6]).toBe(-1);
        expect(renderQueue.buffer[7]).toBe(0);
        expect(renderQueue.buffer[8]).toBe(0);
        expect(renderQueue.offset).toBe(9);

        renderQueue.buffer.fill(0);
        renderQueue.offset = 0;
    });

    it("cacheAsBitmap null の場合は通常パスを使用", () =>
    {
        const movieClip = new MovieClip();
        movieClip.addChild(new MovieClip());
        movieClip.cacheAsBitmap = null;

        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        renderQueue.offset = 0;
        renderQueue.buffer.fill(0);

        execute(movieClip, [], matrix, colorTransform, 0, 0);

        // 通常パス: visible=1, CONTAINER_TYPE, blendMode(11=normal), useLayer=0
        expect(renderQueue.buffer[0]).toBe(1);
        expect(renderQueue.buffer[1]).toBe($RENDERER_CONTAINER_TYPE);
        expect(renderQueue.buffer[2]).toBe(11);
        expect(renderQueue.buffer[3]).toBe(0); // useLayer=0(no filter, normal blend)

        renderQueue.buffer.fill(0);
        renderQueue.offset = 0;
    });

    it("cacheAsBitmap 設定時に cache miss で専用形式を生成", () =>
    {
        const movieClip = new MovieClip();
        const childShape = new Shape();
        // 大きさ 0 の中身は描かないので、範囲のある図形にする
        childShape.graphics.beginFill(0xff0000).drawRect(0, 0, 10, 10).endFill();
        movieClip.addChild(childShape);

        movieClip.cacheAsBitmap = new Matrix(1, 0, 0, 1, 0, 0);
        stage.rendererScale = 1;

        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        // キャッシュをクリア
        $cacheStore.removeById(`${movieClip.instanceId}`);

        renderQueue.offset = 0;
        renderQueue.buffer.fill(0);

        execute(movieClip, [], matrix, colorTransform, 800, 600);

        // visible=1, CONTAINER_TYPE
        expect(renderQueue.buffer[0]).toBe(1);
        expect(renderQueue.buffer[1]).toBe($RENDERER_CONTAINER_TYPE);
        // blendMode (normal=11)
        expect(renderQueue.buffer[2]).toBe(11);
        // useLayer=1
        expect(renderQueue.buffer[3]).toBe(1);

        // layerType=2 (cacheAsBitmap), cacheHit=0
        expect(renderQueue.buffer[6]).toBe(2);
        expect(renderQueue.buffer[7]).toBe(0);

        // instanceId
        expect(renderQueue.buffer[8]).toBe(movieClip.instanceId);

        // filterBounds (フィルターなし: すべて0)
        expect(renderQueue.buffer[10]).toBe(0);
        expect(renderQueue.buffer[11]).toBe(0);
        expect(renderQueue.buffer[12]).toBe(0);
        expect(renderQueue.buffer[13]).toBe(0);

        // renderScaleX, renderScaleY
        expect(renderQueue.buffer[14]).toBe(1); // renderScaleX
        expect(renderQueue.buffer[15]).toBe(1); // renderScaleY
        // parent matrix a, b, c, d
        expect(renderQueue.buffer[16]).toBe(1); // matrix[0]
        expect(renderQueue.buffer[17]).toBe(0); // matrix[1]
        expect(renderQueue.buffer[18]).toBe(0); // matrix[2]
        expect(renderQueue.buffer[19]).toBe(1); // matrix[3]

        // メインスレッドのキャッシュストアにキャッシュキーが設定される
        const cacheKey = $cacheStore.generateKeys(1, 1, colorTransform[7]);
        const cached = $cacheStore.get(
            `${movieClip.instanceId}`,
            "bitmapKey"
        );
        expect(cached).toBe(cacheKey);

        // cleanup
        $cacheStore.removeById(`${movieClip.instanceId}`);
        movieClip.cacheAsBitmap = null;
        renderQueue.buffer.fill(0);
        renderQueue.offset = 0;
    });

    it("cacheAsBitmap cache hit で子要素をスキップ", () =>
    {
        const movieClip = new MovieClip();
        const childShape = new Shape();
        movieClip.addChild(childShape);

        movieClip.cacheAsBitmap = new Matrix(1, 0, 0, 1, 0, 0);
        stage.rendererScale = 1;

        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        // キャッシュストアにキャッシュキーとローカルバウンズを事前設定（cache hitを模擬）
        const cacheKey = $cacheStore.generateKeys(1, 1, colorTransform[7]);
        $cacheStore.set(`${movieClip.instanceId}`, "bitmapKey", cacheKey);
        $cacheStore.set(`${movieClip.instanceId}`, "bLocalBounds", new Float32Array([0, 0, 100, 80, 1, 1]));

        renderQueue.offset = 0;
        renderQueue.buffer.fill(0);

        const offsetBefore = renderQueue.offset;
        execute(movieClip, [], matrix, colorTransform, 800, 600);
        const offsetAfter = renderQueue.offset;

        // visible=1, CONTAINER_TYPE
        expect(renderQueue.buffer[0]).toBe(1);
        expect(renderQueue.buffer[1]).toBe($RENDERER_CONTAINER_TYPE);
        // blendMode (normal=11)
        expect(renderQueue.buffer[2]).toBe(11);
        // useLayer=1
        expect(renderQueue.buffer[3]).toBe(1);

        // layerType=2 (cacheAsBitmap), cacheHit=1
        expect(renderQueue.buffer[6]).toBe(2);
        expect(renderQueue.buffer[7]).toBe(1);

        // instanceId
        expect(renderQueue.buffer[8]).toBe(movieClip.instanceId);

        // cache hit の場合、子要素のデータは含まれない（offsetが小さい）
        expect(offsetAfter - offsetBefore).toBeLessThan(35);

        // cleanup
        $cacheStore.removeById(`${movieClip.instanceId}`);
        movieClip.cacheAsBitmap = null;
        renderQueue.buffer.fill(0);
        renderQueue.offset = 0;
    });

    it("cacheAsBitmap: 子要素変更後もキャッシュが維持される", () =>
    {
        const movieClip = new MovieClip();
        const childShape = new Shape();
        movieClip.addChild(childShape);

        movieClip.cacheAsBitmap = new Matrix(1, 0, 0, 1, 0, 0);
        stage.rendererScale = 1;

        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        const cacheKey = $cacheStore.generateKeys(1, 1, colorTransform[7]);

        // キャッシュヒット状態を作る
        $cacheStore.set(`${movieClip.instanceId}`, "bitmapKey", cacheKey);
        $cacheStore.set(`${movieClip.instanceId}`, "bLocalBounds", new Float32Array([0, 0, 100, 80, 1, 1]));

        // 子要素を変更
        movieClip.addChild(new Shape());

        renderQueue.offset = 0;
        renderQueue.buffer.fill(0);

        execute(movieClip, [], matrix, colorTransform, 800, 600);

        // layerType=2 (cacheAsBitmap), cacheHit=1 → キャッシュが維持されている
        expect(renderQueue.buffer[6]).toBe(2);
        expect(renderQueue.buffer[7]).toBe(1);

        // cleanup
        $cacheStore.removeById(`${movieClip.instanceId}`);
        movieClip.cacheAsBitmap = null;
        renderQueue.buffer.fill(0);
        renderQueue.offset = 0;
    });

    it("cacheAsBitmap: cache miss時にmatrix a/b/c/dがrenderScaleを使用（rendererScaleを含む）", () =>
    {
        const movieClip = new MovieClip();
        const childShape = new Shape();
        // 大きさ 0 の中身は描かないので、範囲のある図形にする
        childShape.graphics.beginFill(0xff0000).drawRect(0, 0, 10, 10).endFill();
        movieClip.addChild(childShape);

        movieClip.cacheAsBitmap = new Matrix(1, 0, 0, 1, 0, 0);
        // rendererScale=2でテスト（parentScaleではなくrendererScaleを使用）
        stage.rendererScale = 2;

        const matrix = new Float32Array([2, 0, 0, 2, 100, 50]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        $cacheStore.removeById(`${movieClip.instanceId}`);

        renderQueue.offset = 0;
        renderQueue.buffer.fill(0);

        execute(movieClip, [], matrix, colorTransform, 800, 600);

        // renderScaleX, renderScaleY = 2, parent matrix a,b,c,d
        expect(renderQueue.buffer[14]).toBe(2); // renderScaleX
        expect(renderQueue.buffer[15]).toBe(2); // renderScaleY
        expect(renderQueue.buffer[16]).toBe(2); // matrix[0]
        expect(renderQueue.buffer[17]).toBe(0); // matrix[1]

        // cleanup
        $cacheStore.removeById(`${movieClip.instanceId}`);
        movieClip.cacheAsBitmap = null;
        renderQueue.buffer.fill(0);
        renderQueue.offset = 0;
        stage.rendererScale = 1;
    });

    it("cacheAsBitmap: cache hit時にもrenderScaleを使用", () =>
    {
        const movieClip = new MovieClip();
        const childShape = new Shape();
        movieClip.addChild(childShape);

        movieClip.cacheAsBitmap = new Matrix(1, 0, 0, 1, 0, 0);
        // rendererScale=2でテスト
        stage.rendererScale = 2;

        const matrix = new Float32Array([2, 0, 0, 2, 100, 50]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        // renderScale = cacheScale(1) * ownScale(1) * rendererScale(2) = 2
        const cacheKey = $cacheStore.generateKeys(2, 2, colorTransform[7]);
        $cacheStore.set(
            `${movieClip.instanceId}`,
            "bitmapKey", cacheKey
        );
        // HIT高速パスに必要なローカルバウンズ
        $cacheStore.set(
            `${movieClip.instanceId}`,
            "bLocalBounds",
            new Float32Array([0, 0, 100, 80, 2, 2])
        );

        renderQueue.offset = 0;
        renderQueue.buffer.fill(0);

        execute(movieClip, [], matrix, colorTransform, 800, 600);

        // cache hit
        expect(renderQueue.buffer[7]).toBe(1);

        // renderScaleX, renderScaleY = cacheScale(1) * ownScale(1) * rendererScale(2) = 2
        expect(renderQueue.buffer[14]).toBe(2); // renderScaleX
        expect(renderQueue.buffer[15]).toBe(2); // renderScaleY
        // parent matrix a, b, c, d
        expect(renderQueue.buffer[16]).toBe(2); // matrix[0] = parentScale
        expect(renderQueue.buffer[17]).toBe(0); // matrix[1]
        expect(renderQueue.buffer[18]).toBe(0); // matrix[2]
        expect(renderQueue.buffer[19]).toBe(2); // matrix[3] = parentScale

        // cleanup
        $cacheStore.removeById(`${movieClip.instanceId}`);
        movieClip.cacheAsBitmap = null;
        stage.rendererScale = 1;
        renderQueue.buffer.fill(0);
        renderQueue.offset = 0;
    });

    it("cacheAsBitmap: rendererScale変更でキャッシュキーが変わる", () =>
    {
        const movieClip = new MovieClip();
        movieClip.addChild(new Shape());

        movieClip.cacheAsBitmap = new Matrix(1, 0, 0, 1, 0, 0);

        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        // 実パイプラインでは$renderMatrixにrendererScaleが含まれるため
        // matrixパラメータもrendererScaleを反映する必要がある

        // rendererScale=1 でmatrix=[1,0,0,1]（$renderMatrixシミュレート）
        stage.rendererScale = 1;
        const matrix1 = new Float32Array([1, 0, 0, 1, 0, 0]);
        const cacheKey1 = $cacheStore.generateKeys(1, 1, colorTransform[7]);
        $cacheStore.set(
            `${movieClip.instanceId}`,
            "bitmapKey", cacheKey1
        );

        // rendererScale=2 でmatrix=[2,0,0,2]（$renderMatrixがscale=2に変更）
        stage.rendererScale = 2;
        const matrix2 = new Float32Array([2, 0, 0, 2, 0, 0]);
        const cacheKey2 = $cacheStore.generateKeys(2, 2, colorTransform[7]);
        expect(cacheKey1).not.toBe(cacheKey2);

        renderQueue.offset = 0;
        renderQueue.buffer.fill(0);

        execute(movieClip, [], matrix2, colorTransform, 800, 600);

        // cache miss（cacheHit=0）: parentScaleX=2（rendererScale含む）→ キャッシュキー変更
        expect(renderQueue.buffer[7]).toBe(0);

        // cleanup
        stage.rendererScale = 1;
        $cacheStore.removeById(`${movieClip.instanceId}`);
        movieClip.cacheAsBitmap = null;
        renderQueue.buffer.fill(0);
        renderQueue.offset = 0;
    });
    it("マスクが画面外のときは、子を描かない（マスク無しとして全部描かない）", () =>
    {
        const build = (maskX: number) => {
            const container = new MovieClip();
            const child = new Shape();
            child.graphics.beginFill(0xff0000).drawRect(0, 0, 10, 10).endFill();
            container.addChild(child);
            const mask = new Shape();
            mask.graphics.beginFill(0).drawRect(0, 0, 10, 10).endFill();
            mask.x = maskX;
            container.mask = mask;
            return container;
        };
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);
        const run = (maskX: number) => {
            renderQueue.offset = 0;
            renderQueue.buffer.fill(0);
            execute(build(maskX), [], matrix, colorTransform, 100, 100);
            return renderQueue.buffer.slice(0, renderQueue.offset);
        };

        // 画面外: マスク無し(0)・子 1 個・その子は描かない(0) で終わる
        const outside = run(5000);
        expect(Array.from(outside.slice(-5))).toEqual([0, 1, outside[outside.length - 3], 0, 0]);

        // 画面内: マスクの範囲を送り、子は描く（キューが続く）
        const inside = run(0);
        expect(inside.length).toBeGreaterThan(outside.length);

        renderQueue.buffer.fill(0);
        renderQueue.offset = 0;
    });

    describe("描く中身の無い入れ物に、ブレンドやフィルターが付いているとき", () =>
    {
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        const box = (): Shape =>
        {
            const shape = new Shape();
            shape.graphics.beginFill(0xff0000).drawRect(0, 0, 10, 20).endFill();
            return shape;
        };

        // 描かない印の 0 だけを積むこと (大きさ 0 や無限大の一時テクスチャを作らせない)
        const expectSkipped = (container: MovieClip): void =>
        {
            renderQueue.offset = 0;
            renderQueue.buffer.fill(0);
            execute(container, [], matrix, colorTransform, 800, 600);
            expect(renderQueue.offset).toBe(1);
            expect(renderQueue.buffer[0]).toBe(0);
            renderQueue.buffer.fill(0);
            renderQueue.offset = 0;
        };

        it("子がすべて非表示なら描かない", () =>
        {
            const container = new MovieClip();
            const shape = container.addChild(box());
            shape.visible = false;
            container.blendMode = "layer";
            expectSkipped(container);
        });

        it("子が空の入れ物だけなら描かない", () =>
        {
            const container = new MovieClip();
            container.addChild(new MovieClip());
            container.blendMode = "layer";
            expectSkipped(container);
        });

        it("空の入れ物と、中身がすべて非表示の入れ物が混ざっていても描かない", () =>
        {
            const container = new MovieClip();
            container.addChild(new MovieClip());
            const inner = container.addChild(new MovieClip());
            inner.addChild(box()).visible = false;
            container.blendMode = "multiply";
            expectSkipped(container);
        });

        it("フィルターが付いていても描かない", () =>
        {
            const container = new MovieClip();
            container.addChild(box()).visible = false;
            container.filters = [new BlurFilter(4, 4)];
            expectSkipped(container);
        });

        it("cacheAsBitmap が付いていて、子がすべて非表示なら描かない", () =>
        {
            const container = new MovieClip();
            container.addChild(box()).visible = false;
            container.cacheAsBitmap = new Matrix(1, 0, 0, 1, 0, 0);
            stage.rendererScale = 1;
            expectSkipped(container);
        });

        it("cacheAsBitmap が付いていて、子が空の入れ物だけなら描かない", () =>
        {
            const container = new MovieClip();
            container.addChild(new MovieClip());
            container.cacheAsBitmap = new Matrix(1, 0, 0, 1, 0, 0);
            stage.rendererScale = 1;
            expectSkipped(container);
        });

        it("描かなかった後でも、子が表示されれば、その大きさのレイヤーで描く", () =>
        {
            const container = new MovieClip();
            const shape = container.addChild(box());
            shape.visible = false;
            container.blendMode = "layer";
            expectSkipped(container);

            shape.visible = true;
            execute(container, [], matrix, colorTransform, 800, 600);
            expect(renderQueue.buffer[0]).toBe(1);
            expect(renderQueue.buffer[3]).toBe(1);
            expect(renderQueue.buffer[4]).toBe(10);
            expect(renderQueue.buffer[5]).toBe(20);
            renderQueue.buffer.fill(0);
            renderQueue.offset = 0;
        });
    });

    describe("前に作った描画データの再利用", () =>
    {
        const matrix = new Float32Array([1, 0, 0, 1, 0, 0]);
        const colorTransform = new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]);

        const box = (x: number = 0): Shape =>
        {
            const shape = new Shape();
            shape.graphics.beginFill(0xff0000).drawRect(0, 0, 10, 20).endFill();
            shape.x = x;
            return shape;
        };

        const generate = (container: MovieClip): number[] =>
        {
            renderQueue.offset = 0;
            execute(container, [], matrix, colorTransform, 800, 600);
            const queue = Array.from(renderQueue.buffer.subarray(0, renderQueue.offset));
            renderQueue.offset = 0;
            return queue;
        };

        // 記録ができるまで、変更の無いまま描く
        const settle = (container: MovieClip): void =>
        {
            for (let idx = 0; idx < 20; ++idx) {
                generate(container);
            }
        };

        const dropRecords = (object: any): void =>
        {
            object.$renderRecordValid = false;
            if (object.isContainerEnabled) {
                for (const child of object.children) {
                    dropRecords(child);
                }
            }
        };

        // 記録を使った描画データが、記録を全部捨てて作り直したものと同じこと
        const expectFresh = (root: MovieClip): void =>
        {
            settle(root);
            const reused = generate(root);
            dropRecords(root);
            expect(reused).toEqual(generate(root));
        };

        const scene = (): { root: MovieClip, inner: MovieClip, shape: Shape } =>
        {
            const root  = new MovieClip();
            const inner = root.addChild(new MovieClip());
            const shape = inner.addChild(box(30));
            root.addChild(box(100));
            return { root, inner, shape };
        };

        it("変更が無ければ記録を使い、同じ描画データになる", () =>
        {
            const { root, inner } = scene();
            settle(root);
            expect(inner.$renderRecordValid).toBe(true);
            expectFresh(root);
        });

        it.each<[string, (s: { root: MovieClip, inner: MovieClip, shape: Shape }) => void]>([
            ["位置", ({ shape }) => { shape.x = 200 }],
            ["透明度", ({ shape }) => { shape.alpha = 0.5 }],
            ["表示", ({ shape }) => { shape.visible = false }],
            ["ブレンド", ({ shape }) => { shape.blendMode = "add" }],
            ["親の位置", ({ inner }) => { inner.x = 50 }],
            ["子の追加", ({ inner }) => { inner.addChild(box(60)) }],
            ["子の削除", ({ shape }) => { shape.remove() }],
            ["描き直し", ({ shape }) => { shape.graphics.clear().beginFill(0xff).drawRect(0, 0, 40, 40).endFill() }],
            ["描き足し", ({ shape }) => { shape.graphics.beginFill(0xff).drawRect(50, 0, 40, 40).endFill() }]
        ])("%sを変えると、作り直したものと同じになる", (_name, change) =>
        {
            const target = scene();
            settle(target.root);
            const before = generate(target.root);

            change(target);

            expectFresh(target.root);
            expect(generate(target.root)).not.toEqual(before);
        });

        it("空の図形に後から描くと、表示される", () =>
        {
            const root  = new MovieClip();
            const inner = root.addChild(new MovieClip());
            const shape = inner.addChild(new Shape());
            root.addChild(box(100));
            settle(root);

            shape.graphics.beginFill(0xff0000).drawRect(0, 0, 10, 10).endFill();
            expectFresh(root);
        });

        it("別の入れ物の中の図形をマスクにすると、その図形は描かなくなる", () =>
        {
            const { root, shape } = scene();
            const owner = root.addChild(new MovieClip());
            owner.addChild(box(30));
            settle(root);

            owner.mask = shape;
            expectFresh(root);
        });

        it("マスクを外すと、マスクだった図形がまた描かれる", () =>
        {
            const { root, shape } = scene();
            const owner = root.addChild(new MovieClip());
            owner.addChild(box(30));
            owner.mask = shape;
            settle(root);

            owner.mask = null;
            expectFresh(root);
        });

        it("マスクが画面外の間に動かした中身は、マスクが戻ると新しい位置で描く", () =>
        {
            const { root, inner, shape } = scene();
            const mask = new Shape();
            mask.graphics.beginFill(0).drawRect(0, 0, 500, 500).endFill();
            root.mask = mask;
            settle(root);
            expect(inner.$renderRecordValid).toBe(true);

            mask.x = 5000;
            root.changed = true;
            generate(root);
            shape.x = 200;
            generate(root);
            mask.x = 0;
            root.changed = true;
            expectFresh(root);
        });

        it("画面外のタイムラインマスクで隠れた間に動かした中身も、マスクが戻ると新しい位置で描く", () =>
        {
            const { root, inner, shape } = scene();
            const clip = root.addChildAt(box(0), 0);
            settle(root);

            clip.placeId = 0;
            clip.clipDepth = 10;
            clip.x = 5000;
            generate(root);
            shape.x = 200;
            generate(root);
            expect(inner.changed).toBe(true);
            clip.x = 0;
            expectFresh(root);
        });

        it.each<[string, (s: { root: MovieClip, inner: MovieClip, shape: Shape }) => { matrix?: Matrix, color?: ColorTransform }, (v: any) => void]>([
            ["図形の Matrix", ({ shape }) => { const matrix = new Matrix(); shape.matrix = matrix; return { matrix } }, (v) => { v.matrix.tx = 77 }],
            ["入れ物の Matrix", ({ inner }) => { const matrix = new Matrix(); inner.matrix = matrix; return { matrix } }, (v) => { v.matrix.ty = 33 }],
            ["図形の ColorTransform", ({ shape }) => { const color = new ColorTransform(); shape.colorTransform = color; return { color } }, (v) => { v.color.alphaMultiplier = 0.5 }]
        ])("渡した%sを直接書き換えると、次の描画に反映する", (_name, assign, mutate) =>
        {
            const target = scene();
            const outer = new MovieClip();
            outer.addChild(target.root);
            const values = assign(target);
            settle(outer);
            const before = generate(outer);
            expect(target.root.$renderRecordValid).toBe(true);

            mutate(values);
            const after = generate(outer);
            expect(after).not.toEqual(before);
            dropRecords(outer);
            expect(after).toEqual(generate(outer));
        });

        it("変更した直後の入れ物だけを先に描いても（captureToCanvas）、全体は新しい内容で描く", () =>
        {
            const { root, inner, shape } = scene();
            settle(root);

            shape.x = 200;
            renderQueue.offset = 0;
            stageGenerateRenderQueueUseCase(inner, [], matrix, colorTransform, 800, 600);
            renderQueue.offset = 0;
            expectFresh(root);
        });
    });

    describe("cacheAsBitmap を付けた入れ物は、自身の位置・回転・大きさを表示に反映する", () =>
    {
        const scene = (cache_scale: number = 1) =>
        {
            const container = new MovieClip();
            const shape = container.addChild(new Shape());
            shape.graphics.beginFill(0xff0000).drawRect(10, 20, 30, 40).endFill();
            container.cacheAsBitmap = new Matrix(cache_scale, 0, 0, cache_scale, 0, 0);
            return container;
        };
        const generate = (container: MovieClip, in_filter_layer: boolean = false) =>
        {
            renderQueue.offset = 0;
            execute(
                container, [], new Float32Array([1, 0, 0, 1, 0, 0]),
                new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]), 800, 600, in_filter_layer
            );
            const queue = Array.from(renderQueue.buffer.subarray(0, renderQueue.offset));
            renderQueue.offset = 0;
            return {
                "hit": queue[7],
                "size": queue.slice(4, 6),
                "scale": queue.slice(14, 16),
                // レンダラーが使う行列 (matrix / renderScale) と左上の位置
                "draw": [
                    queue[16] / queue[14], queue[17] / queue[14],
                    queue[18] / queue[15], queue[19] / queue[15],
                    queue[20], queue[21]
                ].map((value) => Math.round(value * 1000) / 1000 + 0)
            };
        };

        it("動かしても、キャッシュを使ったまま描く位置だけが変わる", () =>
        {
            const container = scene();
            expect(generate(container)).toMatchObject({ "hit": 0, "size": [30, 40], "draw": [1, 0, 0, 1, 10, 20] });

            container.x = 100;
            expect(generate(container)).toMatchObject({ "hit": 1, "draw": [1, 0, 0, 1, 110, 20] });
        });

        it("回転と反転も、キャッシュを使ったまま反映する", () =>
        {
            const container = scene();
            generate(container);

            container.rotation = 90;
            expect(generate(container)).toMatchObject({ "hit": 1, "draw": [0, 1, -1, 0, -20, 10] });

            container.rotation = 0;
            container.scaleX = -1;
            expect(generate(container)).toMatchObject({ "hit": 1, "draw": [-1, 0, 0, 1, -10, 20] });
        });

        it("大きさを変えると、その解像度で作り直して等倍で描く", () =>
        {
            const container = scene();
            generate(container);

            container.scaleX = container.scaleY = 2;
            const expected = { "scale": [2, 2], "draw": [1, 0, 0, 1, 20, 40] };
            expect(generate(container)).toMatchObject({ "hit": 0, "size": [60, 80], ...expected });
            expect(generate(container)).toMatchObject({ "hit": 1, ...expected });
        });

        it("キーが変わらないほど小さい拡大でも、表示の大きさは今の値になる", () =>
        {
            const container = scene();
            generate(container);

            container.scaleX = 1.004;
            expect(generate(container)).toMatchObject({ "hit": 1, "scale": [1, 1], "draw": [1.004, 0, 0, 1, 10.04, 20] });
        });

        it("キャッシュの倍率は、入れ物の原点を中心にかかる。フィルターの中では親の倍率に任せる", () =>
        {
            const container = scene(2);
            container.x = 100;
            expect(generate(container)).toMatchObject({ "hit": 0, "draw": [1, 0, 0, 1, 120, 40] });
            expect(generate(container)).toMatchObject({ "hit": 1, "draw": [1, 0, 0, 1, 120, 40] });
            expect(generate(container, true)).toMatchObject({ "hit": 1, "draw": [0.5, 0, 0, 0.5, 110, 20] });
        });
    });

    it("TextField をマスクにしたときは、マスク無しと同じ描画データになる", () =>
    {
        const build = (type: "none" | "mask" | "timeline"): number[] =>
        {
            const container = new MovieClip();
            const text = container.addChild(new TextField());
            text.text = "mask";
            text.placeId = 0;
            text.visible = type !== "none";
            const shape = container.addChild(new Shape());
            shape.graphics.beginFill(0xff0000).drawRect(0, 0, 10, 10).endFill();
            if (type === "mask") {
                container.mask = text;
            }
            if (type === "timeline") {
                text.clipDepth = 5;
            }
            renderQueue.offset = 0;
            execute(container, [], new Float32Array([1, 0, 0, 1, 0, 0]), new Float32Array([1, 1, 1, 1, 0, 0, 0, 0]), 800, 600);
            const length = renderQueue.offset;
            const head = Array.from(renderQueue.buffer.subarray(0, 9));
            renderQueue.buffer.fill(0);
            renderQueue.offset = 0;
            return [length, ...head];
        };
        // 先に描いた図形のキャッシュが残っていると長さが変わるので、同じ条件にそろえてから比べる
        build("none");
        const none = build("none");
        expect(build("mask")).toEqual(none);
        expect(build("timeline")).toEqual(none);
    });
});
