import { execute } from "./DisplayObjectContainerGenerateRenderQueueUseCase";
import { describe, expect, it } from "vitest";
import { renderQueue } from "@next2d/render-queue";
import { $cacheStore } from "@next2d/cache";
import { MovieClip } from "../../MovieClip";
import { Shape } from "../../Shape";
import { $RENDERER_CONTAINER_TYPE } from "../../DisplayObjectUtil";
import { Matrix } from "@next2d/geom";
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
        $cacheStore.set(`${movieClip.instanceId}`, "bLocalBounds", new Float32Array([0, 0, 100, 80]));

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
        $cacheStore.set(`${movieClip.instanceId}`, "bLocalBounds", new Float32Array([0, 0, 100, 80]));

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
            new Float32Array([0, 0, 100, 80])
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
});