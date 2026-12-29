import type { IInstanceRecord } from "@next2d/render-queue";
import {
    $beginInstanceRecording,
    $breakInstanceRecording,
    $endInstanceRecording,
    $appendInstances
} from "@next2d/render-queue";
import { $currentBlendMode } from "./Blend";
import { execute as blendFlushBatchService } from "./Blend/service/BlendFlushBatchService";
import { execute as blendDrawComplexQueueUseCase } from "./Blend/usecase/BlendDrawComplexQueueUseCase";
import { $complexBlendQueue } from "./Blend/ComplexBlendQueue";
import { execute as blendSwitchInstanceBatchService } from "./Blend/service/BlendSwitchInstanceBatchService";
import { execute as variantsBlendInstanceShaderService } from "./Shader/Variants/Blend/service/VariantsBlendInstanceShaderService";
import {
    $nativeShape,
    $nativePathActive,
    $setNativePathActive
} from "./NativeShape";
import {
    $currentPath,
    $vertices
} from "./PathCommand";
import { queueTextUpload, flushTextUploads, flushTextUploadsForNode, disposeTextUploads } from "./TextUploadBatch";
import { execute as contextGetRenderCompletionService } from "./Context/service/ContextGetRenderCompletionService";
import type { IAttachmentObject } from "./interface/IAttachmentObject";
import type { IBlendMode } from "./interface/IBlendMode";
import type { IBounds } from "./interface/IBounds";
import type { ITextureObject } from "./interface/ITextureObject";
import type { Node, TexturePacker } from "@next2d/texture-packer";
import { execute as beginPath } from "./PathCommand/service/PathCommandBeginPathService";
import { execute as moveTo } from "./PathCommand/usecase/PathCommandMoveToUseCase";
import { execute as lineTo } from "./PathCommand/usecase/PathCommandLineToUseCase";
import { execute as quadraticCurveTo } from "./PathCommand/usecase/PathCommandQuadraticCurveToUseCase";
import { execute as closePath } from "./PathCommand/usecase/PathCommandClosePathUseCase";
import { execute as arc } from "./PathCommand/usecase/PathCommandArcUseCase";
import { execute as bezierCurveTo } from "./PathCommand/usecase/PathCommandBezierCurveToUseCase";
import { execute as contextUpdateBackgroundColorService } from "./Context/service/ContextUpdateBackgroundColorService";
import { execute as contextFillBackgroundColorService } from "./Context/service/ContextFillBackgroundColorService";
import { execute as contextResizeUseCase } from "./Context/usecase/ContextResizeUseCase";
import { execute as contextClearRectUseCase } from "./Context/usecase/ContextClearRectUseCase";
import { execute as contextBindUseCase } from "./Context/usecase/ContextBindUseCase";
import { execute as contextDeferBindUseCase } from "./Context/usecase/ContextDeferBindUseCase";
import { execute as contextSyncAttachmentUseCase } from "./Context/usecase/ContextSyncAttachmentUseCase";
import { execute as contextSaveService } from "./Context/service/ContextSaveService";
import { execute as contextRestoreService } from "./Context/service/ContextRestoreService";
import { execute as contextSetTransformService } from "./Context/service/ContextSetTransformService";
import { execute as contextTransformService } from "./Context/service/ContextTransformService";
import { execute as contextResetService } from "./Context/service/ContextResetService";
import { execute as contextResetStyleService } from "./Context/service/ContextResetStyleService";
import { execute as contextBeginNodeRenderingService } from "./Context/service/ContextBeginNodeRenderingService";
import { execute as contextEndNodeRenderingService } from "./Context/service/ContextEndNodeRenderingService";
import { execute as contextFillUseCase } from "./Context/usecase/ContextFillUseCase";
import { execute as contextGradientFillUseCase } from "./Context/usecase/ContextGradientFillUseCase";
import { execute as contextGradientStrokeUseCase } from "./Context/usecase/ContextGradientStrokeUseCase";
import { execute as contextUseGridService } from "./Context/service/ContextUseGridService";
import { execute as contextClipUseCase } from "./Context/usecase/ContextClipUseCase";
import { execute as atlasManagerCreateNodeService } from "./AtlasManager/service/AtlasManagerCreateNodeService";
import { execute as atlasManagerRemoveNodeService } from "./AtlasManager/service/AtlasManagerRemoveNodeService";
import { execute as textureManagerReleaseTextureObjectUseCase } from "./TextureManager/usecase/TextureManagerReleaseTextureObjectUseCase";
import { execute as blnedDrawDisplayObjectUseCase } from "./Blend/usecase/BlnedDrawDisplayObjectUseCase";
import { execute as blnedClearArraysInstancedUseCase } from "./Blend/usecase/BlnedClearArraysInstancedUseCase";
import { execute as blnedDrawArraysInstancedUseCase } from "./Blend/usecase/BlnedDrawArraysInstancedUseCase";
import { execute as vertexArrayObjectBootUseCase } from "./VertexArrayObject/usecase/VertexArrayObjectBootUseCase";
import { execute as frameBufferManagerTransferMainCanvasService } from "./FrameBufferManager/service/FrameBufferManagerTransferMainCanvasService";
import { execute as blendBootUseCase } from "./Blend/usecase/BlendBootUseCase";
import { execute as maskBeginMaskService } from "./Mask/service/MaskBeginMaskService";
import { execute as maskSetMaskBoundsService } from "./Mask/service/MaskSetMaskBoundsService";
import { execute as maskEndMaskService } from "./Mask/service/MaskEndMaskService";
import { execute as maskMergeShapesUseCase } from "./Mask/usecase/MaskMergeShapesUseCase";
import { execute as maskLeaveMaskUseCase } from "./Mask/usecase/MaskLeaveMaskUseCase";
import { execute as contextDrawPixelsUseCase } from "./Context/usecase/ContextDrawPixelsUseCase";
import { execute as contextDrawElementUseCase } from "./Context/usecase/ContextDrawElementUseCase";
import { execute as contextBitmapFillUseCase } from "./Context/usecase/ContextBitmapFillUseCase";
import { execute as contextBitmapStrokeUseCase } from "./Context/usecase/ContextBitmapStrokeUseCase";
import { execute as contextStrokeUseCase } from "./Context/usecase/ContextStrokeUseCase";
import { execute as contextApplyFilterUseCase } from "./Context/usecase/ContextApplyFilterUseCase";
import { execute as contextContainerBeginLayerUseCase } from "./Context/usecase/ContextContainerBeginLayerUseCase";
import { execute as contextContainerEndLayerUseCase } from "./Context/usecase/ContextContainerEndLayerUseCase";
import { execute as contextContainerEndAtlasNodeUseCase } from "./Context/usecase/ContextContainerEndAtlasNodeUseCase";
import { execute as contextRecoverFrameUseCase } from "./Context/usecase/ContextRecoverFrameUseCase";
import { execute as contextContainerDrawCachedFilterUseCase } from "./Context/usecase/ContextContainerDrawCachedFilterUseCase";
import { execute as contextUpdateTransferBoundsService } from "./Context/service/ContextUpdateTransferBoundsService";
import { execute as contextDrawFillUseCase } from "./Context/usecase/ContextDrawFillUseCase";
import { execute as contextCreateImageBitmapService } from "./Context/service/ContextCreateImageBitmapService";
import { $setGradientLUTGeneratorMaxLength } from "./Shader/GradientLUTGenerator";
import { execute as shaderPrewarmUseCase } from "./Shader/usecase/ShaderPrewarmUseCase";
import {
    $getAtlasAttachmentObject,
    $clearTransferBounds,
    $getAtlasTextureObject,
    $setAtlasPageDirty,
    $rootNodes,
    $setActiveAtlasIndex,
    $setAtlasOwnerChangeHandler,
    $currentAtlasIndex
} from "./AtlasManager";
import { execute as frameBufferManagerTransferAtlasTextureService } from "./FrameBufferManager/service/FrameBufferManagerTransferAtlasTextureService";
import {
    $setReadFrameBuffer,
    $setDrawFrameBuffer,
    $currentAttachment,
    $attachmentDeferred,
    $setAtlasFrameBuffer,
    $setBitmapFrameBuffer
} from "./FrameBufferManager";
import {
    $RENDER_MAX_SIZE,
    $setRenderMaxSize,
    $setMaxTextureSize,
    $maxTextureSize,
    $setWebGL2RenderingContext,
    $setSamples,
    $getFloat32Array9,
    $getArray,
    $setContext,
    $setDevicePixelRatio,
    $viewportWidth,
    $viewportHeight
} from "./WebGLUtil";

export class Context
{
    private readonly _nodeRoots = new WeakMap<Node, TexturePacker>();

    /** Serial number given to a node every time it is drawn into. */
    private _drawId: number = 0;

    public readonly $stack: Float32Array[];
    public readonly $matrix: Float32Array;
    public $clearColorR: number;
    public $clearColorG: number;
    public $clearColorB: number;
    public $clearColorA: number;
    public $mainAttachmentObject: IAttachmentObject | null;
    public readonly $stackAttachmentObject: IAttachmentObject[];
    public globalAlpha: number;
    public globalCompositeOperation: IBlendMode;
    public imageSmoothingEnabled: boolean;
    public $fillStyle: Float32Array;
    public $strokeStyle: Float32Array;
    public readonly maskBounds: IBounds;
    public thickness: number;
    public caps: number;
    public joints: number;
    public miterLimit: number;
    public newDrawState: boolean = false;
    private readonly _pendingAtlasNodes: Node[] = [];

    constructor (
        gl: WebGL2RenderingContext,
        samples: number,
        device_pixel_ratio: number = 1
    ) {

        disposeTextUploads();
        $setWebGL2RenderingContext(gl);

        // アトラスの共有アタッチメントを別のページへ渡す前に、それまでの描き込みを転写する
        // (まだ描いていない文字の転送を先に描いてから)
        $setAtlasOwnerChangeHandler((): void =>
        {
            flushTextUploads();
            frameBufferManagerTransferAtlasTextureService();
        });
        const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
        $setRenderMaxSize(maxTextureSize);
        // レイヤーはステンシルやマルチサンプルのレンダーバッファも同じ大きさで持つ
        // A layer also holds stencil and multisample renderbuffers of the same size
        $setMaxTextureSize(Math.min(maxTextureSize, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || maxTextureSize));
        $setSamples(samples);
        $setDevicePixelRatio(device_pixel_ratio);

        this.$stack = $getArray();
        this.$stackAttachmentObject = $getArray();
        this.$matrix = $getFloat32Array9(1, 0, 0, 0, 1, 0, 0, 0, 1);

        // bakground color
        this.$clearColorR = 0;
        this.$clearColorG = 0;
        this.$clearColorB = 0;
        this.$clearColorA = 0;

        // stroke
        this.thickness  = 1;
        this.caps       = 0;
        this.joints     = 2;
        this.miterLimit = 0;

        // メインのアタッチメントオブジェクト
        this.$mainAttachmentObject = null;

        // グローバルアルファ、合成モード、イメージのスムージング設定
        this.globalAlpha              = 1;
        this.globalCompositeOperation = "normal";
        this.imageSmoothingEnabled    = false;

        // 塗りつぶしタイプ、ストロークタイプ
        this.$fillStyle   = new Float32Array([1, 1, 1, 1]);
        this.$strokeStyle = new Float32Array([1, 1, 1, 1]);

        // マスクの描画範囲
        this.maskBounds = {
            "xMin": 0,
            "yMin": 0,
            "xMax": 0,
            "yMax": 0
        };

        // WebTextureの設定
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

        // 初期化時に1回だけ設定するステート
        gl.clearColor(0, 0, 0, 0);
        gl.frontFace(gl.CCW);

        // FrameBufferManagerの初期起動
        $setReadFrameBuffer(gl);
        $setDrawFrameBuffer(gl);
        $getAtlasTextureObject();
        $setAtlasFrameBuffer(gl);
        $setBitmapFrameBuffer(gl);

        // VertexArrayObjectの初期起動
        vertexArrayObjectBootUseCase(gl);

        // ブレンドモードを起動する
        blendBootUseCase();

        // グラデーションの最大長を設定
        $setGradientLUTGeneratorMaxLength(gl);

        // 基本の描画で使うシェーダーを、最初の描画より前に作っておく
        shaderPrewarmUseCase();

        // コンテキストをセット
        $setContext(this);
    }

    clearTransferBounds (): void
    {
        $clearTransferBounds();
    }

    updateBackgroundColor (red: number, green: number, blue: number, alpha: number): void
    {
        contextUpdateBackgroundColorService(this, red, green, blue, alpha);
    }

    fillBackgroundColor (): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextFillBackgroundColorService(
            this.$clearColorR,
            this.$clearColorG,
            this.$clearColorB,
            this.$clearColorA
        );
    }

    resize (width: number, height: number, cache_clear: boolean = true): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }

        disposeTextUploads();
        contextResizeUseCase(this, width, height, cache_clear);
    }

    clearRect (x: number, y: number, w: number, h: number): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextClearRectUseCase(x, y, w, h);
    }

    bind (attachment_object: IAttachmentObject): void
    {
        flushTextUploads();
        contextBindUseCase(this, attachment_object);
    }

    /**
     * @description 描画先を attachment_object に戻す。GL のフレームバッファの切り替えは、次に GL で描く時点まで
     *              保留する (すぐ次の処理が同じ描画先へ切り替え直す場合、切り替えそのものを省ける)。
     *              アトラスへ描いた後に、元の描画先へ戻すときに使う。
     *              Go back to attachment_object as the render target. Switching the GL framebuffer is
     *              postponed until the next GL draw (and skipped altogether when the next operation
     *              switches straight back). Use it to return to the previous target after drawing
     *              into the atlas.
     *
     * @param  {IAttachmentObject} attachment_object
     * @return {void}
     * @method
     * @public
     */
    deferBind (attachment_object: IAttachmentObject): void
    {
        contextDeferBindUseCase(attachment_object);
    }

    queueTextElement (node: Node, canvas: OffscreenCanvas): boolean
    {
        if (!queueTextUpload(node, canvas)) {
            return false;
        }
        // beginNodeRendering() を通らないので、描き直したことをここで番号に残す
        // This skips beginNodeRendering(), so mark the node as redrawn here
        node.drawId = ++this._drawId;
        return true;
    }

    save (): void
    {
        contextSaveService(this);
    }

    restore (): void
    {
        contextRestoreService(this);
    }

    setTransform (
        a: number, b: number, c: number,
        d: number, e: number, f: number
    ): void {
        contextSetTransformService(this.$matrix, a, b, c, d, e, f);
    }

    transform (
        a: number, b: number, c: number,
        d: number, e: number, f: number
    ): void {
        contextTransformService(this, a, b, c, d, e, f);
    }

    reset (): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextResetService(this);
    }

    // 描画命令の並びのうち、index から続く経路の命令をまとめて処理する。実行環境が経路の実装を
    // 提供していればそれを使い、次に処理する命令の位置を返す。使えないときは -1 を返すので、
    // 呼び出し側が moveTo などを 1 つずつ呼ぶ。
    pathCommands (commands: Float32Array, index: number): number
    {
        if (!$nativeShape) {
            return -1;
        }

        // 3 次ベジェ曲線の分割数は画面上の拡大率で決まる (PathCommandBezierCurveToUseCase と同じ計算)
        const matrix = this.$matrix;
        const scaleX = matrix[0] * matrix[0] + matrix[1] * matrix[1];
        const scaleY = matrix[3] * matrix[3] + matrix[4] * matrix[4];
        const scaleSquared = scaleX > scaleY ? scaleX : scaleY;
        if (!(scaleSquared > 0)) {
            return -1;
        }

        if (!$nativePathActive) {
            // JavaScript 側で経路を作り始めていたら、混ぜない
            if ($currentPath.length || $vertices.length) {
                return -1;
            }
            $setNativePathActive(true);
        }

        return $nativeShape.path(commands, index, scaleSquared);
    }

    beginPath (): void
    {
        // reset color style
        contextResetStyleService(this);

        // begin path
        beginPath();
    }

    moveTo (x: number, y: number): void
    {
        moveTo(x, y);
    }

    lineTo (x: number, y: number): void
    {
        lineTo(x, y);
    }

    quadraticCurveTo (cx: number, cy: number, x: number, y: number): void
    {
        quadraticCurveTo(cx, cy, x, y);
    }

    fillStyle (red: number, green: number, blue: number, alpha: number): void
    {
        this.$fillStyle[0] = red;
        this.$fillStyle[1] = green;
        this.$fillStyle[2] = blue;
        this.$fillStyle[3] = alpha;
    }

    strokeStyle (red: number, green: number, blue: number, alpha: number): void
    {
        this.$strokeStyle[0] = red;
        this.$strokeStyle[1] = green;
        this.$strokeStyle[2] = blue;
        this.$strokeStyle[3] = alpha;
    }

    closePath (): void
    {
        closePath();
    }

    arc (x: number, y: number, radius: number): void
    {
        arc(x, y, radius);
    }

    bezierCurveTo (cx1: number, cy1: number, cx2: number, cy2: number, x: number, y: number): void
    {
        bezierCurveTo(cx1, cy1, cx2, cy2, x, y);
    }

    fill (): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextFillUseCase("fill");
    }

    gradientFill (
        type: number,
        stops: number[],
        matrix: Float32Array,
        spread: number,
        interpolation: number,
        focal: number
    ): void {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextGradientFillUseCase(
            type, stops, matrix,
            spread, interpolation, focal
        );
    }

    bitmapFill (
        pixels: Uint8Array,
        matrix: Float32Array,
        width: number,
        height: number,
        repeat: boolean,
        smooth: boolean
    ): void {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextBitmapFillUseCase(
            pixels, matrix, width, height, repeat, smooth
        );
    }

    stroke (): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextStrokeUseCase();
    }

    gradientStroke (
        type: number,
        stops: number[],
        matrix: Float32Array,
        spread: number,
        interpolation: number,
        focal: number
    ): void {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextGradientStrokeUseCase(
            type, stops, matrix,
            spread, interpolation, focal
        );
    }

    bitmapStroke (
        pixels: Uint8Array,
        matrix: Float32Array,
        width: number,
        height: number,
        repeat: boolean,
        smooth: boolean
    ): void {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextBitmapStrokeUseCase(
            pixels, matrix, width, height, repeat, smooth
        );
    }

    clip (): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextClipUseCase();
    }

    get currentAttachmentObject (): IAttachmentObject | null
    {
        return $currentAttachment;
    }

    get atlasAttachmentObject (): IAttachmentObject
    {
        return $getAtlasAttachmentObject();
    }

    /**
     * @description 描画先にできるテクスチャの一辺の上限 (px)
     *              Maximum side length (px) of a texture that can be rendered to
     *
     * @return {number}
     * @readonly
     * @public
     */
    get maxTextureSize (): number
    {
        return $maxTextureSize;
    }

    /**
     * @description アトラスに確保できるノードの一辺の上限 (px)
     *              Maximum side length (px) of a node allocated in the atlas
     *
     * @return {number}
     * @readonly
     * @public
     */
    get renderMaxSize (): number
    {
        return $RENDER_MAX_SIZE;
    }

    createNode (width: number, height: number): Node
    {
        const node = atlasManagerCreateNodeService(width, height);
        this._nodeRoots.set(node, $rootNodes[node.index]);
        return node;
    }

    /** Select the page of a live cached node without reallocating its rectangle. */
    reuseNode (node: Node): boolean
    {
        const root = this._nodeRoots.get(node);
        if (!root || root !== $rootNodes[node.index] || !node.used || node.pending) {
            return false;
        }
        flushTextUploadsForNode(node);
        $setActiveAtlasIndex(node.index);
        return true;
    }

    removeNode (node: Node): void
    {
        flushTextUploadsForNode(node);
        atlasManagerRemoveNodeService(node);
        this._nodeRoots.delete(node);
    }

    /**
     * @description CacheStore に格納された任意の値を解放する。
     *              Release any value stored in CacheStore.
     *
     *              CommandRemoveCacheService から instanceId / uniqueKey 単位で呼ばれ、
     *              その map に含まれる Node / ITextureObject / プリミティブの全てを
     *              安全に解放できるよう型判定で振り分ける。
     *              プリミティブ（fKey の数値など）はスキップする。
     *
     * @param  {*} value
     * @return {void}
     */
    releaseTextureCache (value: any): void
    {
        if (!value || typeof value !== "object") {
            return ;
        }
        if ("w" in value) {
            flushTextUploadsForNode(value as Node);
            atlasManagerRemoveNodeService(value as Node);
            this._nodeRoots.delete(value as Node);
        } else if ("resource" in value) {
            textureManagerReleaseTextureObjectUseCase(value as ITextureObject);
        }
    }

    beginNodeRendering (node: Node): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        this.newDrawState = true;
        node.drawId = ++this._drawId;

        // このページには未解決の描き込みがある(次回の解決対象)
        $setAtlasPageDirty(node.index);

        contextUpdateTransferBoundsService(node);
        contextBeginNodeRenderingService(node.x, node.y, node.w, node.h);
    }

    endNodeRendering (): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextEndNodeRenderingService();
    }

    drawFill (): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextDrawFillUseCase();
    }

    drawDisplayObject (
        node: Node,
        x_min: number,
        y_min: number,
        x_max: number,
        y_max: number,
        color_transform: Float32Array,
        color_transform_offset: number = 0
    ): void {
        // 表示するだけのノードは転写範囲に加えない (描き込んだ範囲は、描いたときに加えてあり、
        // 転写するまで残る。加えると、共有アタッチメントに残る別のページの内容で上書きしてしまう)
        blnedDrawDisplayObjectUseCase(
            node, x_min, y_min, x_max, y_max, color_transform, color_transform_offset
        );
    }

    drawArraysInstanced (): void
    {
        $breakInstanceRecording();

        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        blnedDrawArraysInstancedUseCase();
        blendDrawComplexQueueUseCase();
    }

    /**
     * @description これから追加するインスタンスを、使い回すために写し取り始める
     *              Starts recording the instances added from now on, to reuse them
     *
     * @return {void}
     */
    beginInstanceRecord (): void
    {
        // 前にためたブレンドと重なって途中で描き出すと、写し取れなくなるので、先に済ませる
        // Drawing queued blends in the middle would spoil the recording, so finish them first
        if ($complexBlendQueue.length) {
            blendFlushBatchService();
        }
        $beginInstanceRecording();
    }

    /**
     * @description 写し取りを終える。インスタンスだけでは同じ絵にならないときは null を返す
     *              Ends recording. Returns null when the instances alone do not give the same result
     *
     * @return {IInstanceRecord | null}
     */
    endInstanceRecord (): IInstanceRecord | null
    {
        const data = $endInstanceRecording();
        return data ? {
            data,
            "count": data.length / 22,
            "blendMode": $currentBlendMode,
            "atlasIndex": $currentAtlasIndex,
            "viewportWidth": $viewportWidth,
            "viewportHeight": $viewportHeight
        } : null;
    }

    /**
     * @description 写し取ったインスタンスを追加する。描画先の大きさが違うときは追加せずに false を返す
     *              Appends the recorded instances. Returns false without appending when the target size differs
     *
     * @param  {IInstanceRecord} record
     * @return {boolean}
     */
    drawInstanceRecord (record: IInstanceRecord): boolean
    {
        if (record.viewportWidth !== $viewportWidth || record.viewportHeight !== $viewportHeight) {
            return false;
        }
        if (record.count) {
            // 写したデータの位置は調べないので、たまっているブレンドを先に描いて順番を守る
            // The recorded positions are not checked, so draw queued blends first to keep the order
            if ($complexBlendQueue.length) {
                blendFlushBatchService();
            }
            blendSwitchInstanceBatchService(record.blendMode as IBlendMode, record.atlasIndex);
            $appendInstances(record.data);
            variantsBlendInstanceShaderService().count += record.count;
        }
        return true;
    }

    clearArraysInstanced (): void
    {
        blnedClearArraysInstancedUseCase();
    }

    transferMainCanvas (): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        frameBufferManagerTransferMainCanvasService();

        // このフレームで返された領域を木へ戻す
        for (let idx = 0; idx < $rootNodes.length; ++idx) {
            $rootNodes[idx]?.flush();
        }
    }

    drawPixels (node: Node, pixels: Uint8Array): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextDrawPixelsUseCase(node, pixels);
    }

    drawElement (node: Node, element: OffscreenCanvas | ImageBitmap, _flipY: boolean = false): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        contextDrawElementUseCase(node, element);
    }

    beginMask (): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        maskBeginMaskService();
    }

    setMaskBounds (
        x_min: number,
        y_min: number,
        x_max: number,
        y_max: number
    ): void {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        maskSetMaskBoundsService(x_min, y_min, x_max, y_max);
    }

    endMask (): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        maskMergeShapesUseCase();
        maskEndMaskService();
    }

    leaveMask (): void
    {
        this.drawArraysInstanced();
        maskLeaveMaskUseCase();
    }

    useGrid (grid_data: Float32Array | null): void
    {
        contextUseGridService(grid_data);
    }

    applyFilter (
        node: Node,
        unique_key: string,
        updated: boolean,
        width: number,
        height: number,
        is_scaled: boolean,
        matrix: Float32Array,
        color_transform: Float32Array,
        blend_mode: IBlendMode,
        bounds: Float32Array,
        params: Float32Array,
        scale: number = 1
    ): void {
        this.drawArraysInstanced();
        contextApplyFilterUseCase(
            node, unique_key, updated,
            width, height, is_scaled,
            matrix, color_transform, blend_mode,
            bounds, params, scale
        );
    }

    containerBeginLayer (width: number, height: number): void
    {
        this.drawArraysInstanced();
        contextContainerBeginLayerUseCase(width, height);
    }

    containerEndLayer (
        blend_mode: IBlendMode,
        matrix: Float32Array,
        color_transform: Float32Array | null,
        use_filter: boolean,
        filter_bounds: Float32Array | null,
        filter_params: Float32Array | null,
        unique_key: string,
        filter_key: string,
        scale: number = 1
    ): void {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }

        contextContainerEndLayerUseCase(
            blend_mode, matrix, color_transform,
            use_filter, filter_bounds, filter_params,
            unique_key, filter_key,
            scale
        );
    }

    containerBeginAtlasNode (width: number, height: number): Node
    {
        this.drawArraysInstanced();

        // アトラスノードを確保（後でコピー先として使用）
        const node = atlasManagerCreateNodeService(width, height);
        this._pendingAtlasNodes.push(node);

        // temp FBOを作成して子要素の描画先として設定
        contextContainerBeginLayerUseCase(width, height);

        return node;
    }

    containerEndAtlasNode (): void
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }

        const node = this._pendingAtlasNodes.pop()!;
        contextContainerEndAtlasNodeUseCase(node);
    }

    containerDrawCachedFilter (
        blend_mode: IBlendMode,
        matrix: Float32Array,
        color_transform: Float32Array,
        filter_bounds: Float32Array,
        unique_key: string,
        filter_key: string,
        scale: number = 1
    ): void {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }

        contextContainerDrawCachedFilterUseCase(
            blend_mode, matrix, color_transform,
            filter_bounds, unique_key, filter_key, scale
        );
    }

    /**
     * @description 描画の途中で例外が出たあと、次のフレームを正しく描けるように状態を戻す
     *              Puts the state back after an error in the middle of drawing, so that the next frame draws correctly
     *
     * @param  {boolean} present 途中まで描いた画面を出すか / whether to show what was drawn so far
     * @return {void}
     * @method
     * @public
     */
    recoverFrame (present: boolean): void
    {
        // 確保したまま使われなかったノードを返す
        while (this._pendingAtlasNodes.length) {
            this.removeNode(this._pendingAtlasNodes.pop() as Node);
        }

        contextRecoverFrameUseCase(this);

        if (present) {
            this.transferMainCanvas();
        }
    }

    async createImageBitmap (width: number, height: number): Promise<ImageBitmap>
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        return await contextCreateImageBitmapService(width, height);
    }
    getRenderCompletion (): Promise<void>
    {
        if ($attachmentDeferred) {
            contextSyncAttachmentUseCase(this);
        }
        flushTextUploads();
        return contextGetRenderCompletionService();
    }

}
