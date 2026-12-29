import type { IAttachmentObject } from "./interface/IAttachmentObject";
import type { ITextureObject } from "./interface/ITextureObject";
import { execute as frameBufferManagerCreateAttachmentUseCase } from "./FrameBufferManager/usecase/FrameBufferManagerCreateAttachmentUseCase";
import { execute as frameBufferManagerReleaseTemporaryAttachmentUseCase } from "./FrameBufferManager/usecase/FrameBufferManagerReleaseTemporaryAttachmentUseCase";
import { execute as frameBufferManagerCreateRenderPassDescriptorService } from "./FrameBufferManager/service/FrameBufferManagerCreateRenderPassDescriptorService";
import { execute as frameBufferManagerCreateStencilRenderPassDescriptorService } from "./FrameBufferManager/service/FrameBufferManagerCreateStencilRenderPassDescriptorService";
import { TexturePool } from "./TexturePool";
import { $getOrCreateView } from "./FillTexturePool";

/**
 * @description フレームバッファとアタッチメントの管理クラス
 *              Manager class for frame buffers and attachments
 */
export class FrameBufferManager
{
    private device: GPUDevice;
    private format: GPUTextureFormat;
    private attachments: Map<string, IAttachmentObject>;
    private currentAttachment: IAttachmentObject | null;
    private idCounter: { "nextId": number; "textureId": number; "stencilId": number };
    private texturePool: TexturePool;
    private pendingReleases: IAttachmentObject[] = [];
    private deferredColorView: GPUTextureView | null = null;
    private readonly deferredColor: GPUColorDict = { "r": 0, "g": 0, "b": 0, "a": 0 };
    private readonly deferredStencilViews: WeakSet<GPUTextureView> = new WeakSet();

    /**
     * @description FrameBufferManagerのコンストラクタ
     *              Constructor for FrameBufferManager
     * @param {GPUDevice}        device - WebGPUデバイス / WebGPU device
     * @param {GPUTextureFormat} format - テクスチャフォーマット / Texture format
     */
    constructor(device: GPUDevice, format: GPUTextureFormat)
    {
        this.device = device;
        this.format = format;
        this.attachments = new Map();
        this.currentAttachment = null;
        this.idCounter = { "nextId": 1, "textureId": 1, "stencilId": 1 };
        this.texturePool = new TexturePool(device);
    }

    /**
     * @description フレームの開始処理を行う
     *              Begin a new frame
     * @return {void}
     */
    beginFrame(): void
    {
        this.texturePool.beginFrame();
    }

    /**
     * @description 新しいアタッチメントを作成する
     *              Create a new attachment
     * @param  {string}  name   - アタッチメント名 / Attachment name
     * @param  {number}  width  - テクスチャの幅 / Texture width
     * @param  {number}  height - テクスチャの高さ / Texture height
     * @param  {boolean} [msaa=false] - MSAAを有効にするか / Whether to enable MSAA
     * @param  {boolean} [mask=false] - マスクを有効にするか / Whether to enable mask
     * @return {IAttachmentObject}
     */
    createAttachment(
        name: string,
        width: number,
        height: number,
        msaa: boolean = false,
        mask: boolean = false
    ): IAttachmentObject
    {
        return frameBufferManagerCreateAttachmentUseCase(
            this.device,
            this.format,
            this.attachments,
            name,
            width,
            height,
            msaa,
            mask,
            this.idCounter
        );
    }

    /**
     * @description 名前でアタッチメントを取得する
     *              Get an attachment by name
     * @param  {string} name - アタッチメント名 / Attachment name
     * @return {IAttachmentObject | undefined}
     */
    getAttachment(name: string): IAttachmentObject | undefined
    {
        return this.attachments.get(name);
    }

    /**
     * @description 現在のアタッチメントを設定する
     *              Set the current attachment
     * @param  {IAttachmentObject | null} attachment - 設定するアタッチメント / Attachment to set
     * @return {void}
     */
    setCurrentAttachment(attachment: IAttachmentObject | null): void
    {
        this.currentAttachment = attachment;
    }

    /**
     * @description 現在のアタッチメントを取得する
     *              Get the current attachment
     * @return {IAttachmentObject | null}
     */
    getCurrentAttachment(): IAttachmentObject | null
    {
        return this.currentAttachment;
    }

    /**
     * @description レンダーパスディスクリプタを作成する
     *              Create a render pass descriptor
     * @param  {GPUTextureView}      view                  - カラーテクスチャビュー / Color texture view
     * @param  {number}              [r=0]                 - クリアカラーR値 / Clear color R value
     * @param  {number}              [g=0]                 - クリアカラーG値 / Clear color G value
     * @param  {number}              [b=0]                 - クリアカラーB値 / Clear color B value
     * @param  {number}              [a=0]                 - クリアカラーA値 / Clear color A value
     * @param  {GPULoadOp}           [load_op="clear"]     - ロードオペレーション / Load operation
     * @param  {GPUTextureView|null} [resolve_target=null] - MSAAリゾルブターゲット / MSAA resolve target
     * @return {GPURenderPassDescriptor}
     */
    createRenderPassDescriptor(
        view: GPUTextureView,
        r: number = 0,
        g: number = 0,
        b: number = 0,
        a: number = 0,
        load_op: GPULoadOp = "clear",
        resolve_target: GPUTextureView | null = null
    ): GPURenderPassDescriptor {
        return this.applyDeferredClear(
            frameBufferManagerCreateRenderPassDescriptorService(view, r, g, b, a, load_op, resolve_target),
            view, null
        );
    }

    /**
     * @description ステンシル付きレンダーパスディスクリプタを作成する
     *              Create a render pass descriptor with stencil
     * @param  {GPUTextureView}      color_view                - カラーテクスチャビュー / Color texture view
     * @param  {GPUTextureView}      stencil_view              - ステンシルテクスチャビュー / Stencil texture view
     * @param  {GPULoadOp}           [color_load_op="load"]    - カラーロードオペレーション / Color load operation
     * @param  {GPULoadOp}           [stencil_load_op="clear"] - ステンシルロードオペレーション / Stencil load operation
     * @param  {GPUTextureView|null} [resolve_target=null]     - MSAAリゾルブターゲット / MSAA resolve target
     * @return {GPURenderPassDescriptor}
     */
    createStencilRenderPassDescriptor(
        color_view: GPUTextureView,
        stencil_view: GPUTextureView,
        color_load_op: GPULoadOp = "load",
        stencil_load_op: GPULoadOp = "clear",
        resolve_target: GPUTextureView | null = null
    ): GPURenderPassDescriptor {
        return this.applyDeferredClear(
            frameBufferManagerCreateStencilRenderPassDescriptorService(
                color_view,
                stencil_view,
                color_load_op,
                stencil_load_op,
                resolve_target
            ),
            color_view, stencil_view
        );
    }

    /**
     * @description カラーのクリアを、次にこのビューへ描くパスまで遅らせる。クリアだけのパスを開かず、
     *              そのパスの読み込み (load) をクリアに置き換える。
     *              描画パス以外で読む前には flushDeferredColorClear を呼ぶこと。
     *              Defers a color clear to the next pass that draws into the view. Instead of opening a
     *              clear-only pass, the load of that pass becomes the clear.
     *              Call flushDeferredColorClear before reading the texture outside of a render pass.
     *
     * @param  {GPUTextureView} view - カラーテクスチャビュー / Color texture view
     * @param  {number} r - クリアカラーR値 / Clear color R value
     * @param  {number} g - クリアカラーG値 / Clear color G value
     * @param  {number} b - クリアカラーB値 / Clear color B value
     * @param  {number} a - クリアカラーA値 / Clear color A value
     * @return {void}
     */
    deferColorClear(view: GPUTextureView, r: number, g: number, b: number, a: number): void
    {
        this.deferredColorView = view;
        this.deferredColor.r = r;
        this.deferredColor.g = g;
        this.deferredColor.b = b;
        this.deferredColor.a = a;
    }

    /**
     * @description ステンシルのクリアを、次にこのビューを使うパスまで遅らせる
     *              Defers a stencil clear to the next pass that uses the view
     *
     * @param  {GPUTextureView} view - ステンシルテクスチャビュー / Stencil texture view
     * @return {void}
     */
    deferStencilClear(view: GPUTextureView): void
    {
        this.deferredStencilViews.add(view);
    }

    /**
     * @description このビューのカラーのクリアが残っていれば、クリアだけのパスを開いて済ませる
     *              Runs a clear-only pass when a color clear of the view is still deferred
     *
     * @param  {GPUCommandEncoder} command_encoder - コマンドエンコーダ / Command encoder
     * @param  {GPUTextureView} view - カラーテクスチャビュー / Color texture view
     * @return {void}
     */
    flushDeferredColorClear(command_encoder: GPUCommandEncoder, view: GPUTextureView): void
    {
        if (this.deferredColorView === view) {
            command_encoder.beginRenderPass(
                this.createRenderPassDescriptor(view, 0, 0, 0, 0, "load")
            ).end();
        }
    }

    /**
     * @description 遅らせているクリアがあれば、パスの読み込みを置き換える
     *              Replaces the loads of the pass with the deferred clears, if any
     *
     * @param  {GPURenderPassDescriptor} descriptor - 書き換える記述子 / Descriptor to rewrite
     * @param  {GPUTextureView} color_view - カラーテクスチャビュー / Color texture view
     * @param  {GPUTextureView | null} stencil_view - ステンシルテクスチャビュー / Stencil texture view
     * @return {GPURenderPassDescriptor}
     */
    private applyDeferredClear(
        descriptor: GPURenderPassDescriptor,
        color_view: GPUTextureView,
        stencil_view: GPUTextureView | null
    ): GPURenderPassDescriptor {

        if (this.deferredColorView === color_view) {
            this.deferredColorView = null;

            // もともとクリアするパスなら、遅らせた分は要らない
            const attachment = (descriptor.colorAttachments as GPURenderPassColorAttachment[])[0];
            if (attachment.loadOp === "load") {
                const color = attachment.clearValue as GPUColorDict;
                color.r = this.deferredColor.r;
                color.g = this.deferredColor.g;
                color.b = this.deferredColor.b;
                color.a = this.deferredColor.a;
                attachment.loadOp = "clear";
            }
        }

        if (stencil_view && this.deferredStencilViews.delete(stencil_view)) {
            (descriptor.depthStencilAttachment as GPURenderPassDepthStencilAttachment).stencilLoadOp = "clear";
        }

        return descriptor;
    }

    /**
     * @description アタッチメントを破棄する
     *              Destroy an attachment by name
     * @param  {string} name - アタッチメント名 / Attachment name
     * @return {void}
     */
    destroyAttachment(name: string): void
    {
        const attachment = this.attachments.get(name);
        if (attachment) {
            if (attachment.texture) {
                attachment.texture.resource.destroy();
            }
            if (attachment.stencil) {
                attachment.stencil.resource.destroy();
            }
            // Atlas scratch is shared and released by AtlasManager as a group.
            if (name !== "atlas" && !name.startsWith("atlas_")) {
                attachment.msaaTexture?.resource.destroy();
                attachment.msaaStencil?.resource.destroy();
            }
            this.attachments.delete(name);
        }
    }

    /**
     * @description 一時的なアタッチメントを作成する
     *              Create a temporary attachment
     * @param  {number} width  - テクスチャの幅 / Texture width
     * @param  {number} height - テクスチャの高さ / Texture height
     * @return {IAttachmentObject}
     */
    createTemporaryAttachment(width: number, height: number): IAttachmentObject
    {
        const name = `temp_${this.idCounter.nextId}`;
        const usage = GPUTextureUsage.RENDER_ATTACHMENT |
                      GPUTextureUsage.TEXTURE_BINDING |
                      GPUTextureUsage.COPY_SRC |
                      GPUTextureUsage.COPY_DST |
                      GPUTextureUsage.STORAGE_BINDING;

        // プールから再利用したGPUTextureのviewはWeakMapでキャッシュして再生成を避ける。
        // view identityが安定することで、viewをキーにしたBindGroupキャッシュも有効になる。
        const gpuTexture = this.texturePool.acquire(width, height, "rgba8unorm", usage);
        const textureView = $getOrCreateView(gpuTexture);

        const texture: ITextureObject = {
            "id": this.idCounter.textureId++,
            "resource": gpuTexture,
            "view": textureView,
            width,
            height,
            "area": width * height,
            "smooth": true
        };

        const attachment: IAttachmentObject = {
            "id": this.idCounter.nextId++,
            width,
            height,
            "clipLevel": 0,
            "msaa": false,
            "mask": false,
            "color": null,
            texture,
            "stencil": null,
            "msaaTexture": null,
            "msaaStencil": null
        };

        this.attachments.set(name, attachment);
        return attachment;
    }

    /**
     * @description 一時アタッチメントをリリースキューに追加する
     *              Add a temporary attachment to the release queue
     * @param  {IAttachmentObject} attachment - リリースするアタッチメント / Attachment to release
     * @return {void}
     */
    releaseTemporaryAttachment(attachment: IAttachmentObject): void
    {
        frameBufferManagerReleaseTemporaryAttachmentUseCase(
            this.attachments,
            this.pendingReleases,
            attachment
        );
    }

    /**
     * @description 保留中のリリースを実行する
     *              Flush all pending releases
     * @return {void}
     */
    flushPendingReleases(): void
    {
        for (const att of this.pendingReleases) {
            // 入れ物のレイヤーのように、プールを通さずに作ったテクスチャは破棄する
            // Textures made outside the pool, such as container layers, are destroyed
            if (att.texture && !this.texturePool.release(att.texture.resource)) {
                att.texture.resource.destroy();
            }
            if (att.msaaTexture) {
                att.msaaTexture.resource.destroy();
            }
            if (att.stencil) {
                att.stencil.resource.destroy();
            }
            if (att.msaaStencil) {
                att.msaaStencil.resource.destroy();
            }
        }
        this.pendingReleases = [];
    }

    /**
     * @description 全リソースを破棄する
     *              Dispose all resources
     * @return {void}
     */
    dispose(): void
    {
        for (const attachment of this.attachments.values()) {
            if (attachment.texture) {
                attachment.texture.resource.destroy();
            }
            if (attachment.stencil) {
                attachment.stencil.resource.destroy();
            }
        }
        this.attachments.clear();
        this.currentAttachment = null;
        this.texturePool.dispose();
    }
}
