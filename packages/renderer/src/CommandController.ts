import type { IMessage } from "./interface/IMessage";
import { $clearInstanceRecords } from "./DisplayObjectContainer/service/DisplayObjectContainerInstanceRecordService";
import { execute as commandInitializeContextService } from "./Command/service/CommandInitializeContextService";
import { execute as commandResizeService } from "./Command/service/CommandResizeService";
import { execute as commandRenderUseCase } from "./Command/usecase/CommandRenderUseCase";
import { execute as commandRemoveCacheService } from "./Command/service/CommandRemoveCacheService";
import { execute as commandClearCacheService } from "./Command/service/CommandClearCacheService";
import { execute as commandCaptureUseCase } from "./Command/usecase/CommandCaptureUseCase";
import { $context } from "./RendererUtil";
import { RenderFrameLimiter } from "./RenderFrameLimiter";
import { execute as displayObjectReportErrorService } from "./DisplayObject/service/DisplayObjectReportErrorService";

/**
 * @class
 */
export class CommandController
{
    private readonly frameLimiter = new RenderFrameLimiter(2);

    /**
     * @description workerの実行状態
     *              Execution status of worker
     *
     * @type {string}
     * @default "deactivate"
     * @public
     */
    public state: string;

    /**
     * @description 受け取ったメッセージ配列
     *              Received message array
     *
     * @type {array}
     * @default []
     * @public
     */
    public queue: IMessage[];

    /**
     * @description 直前の描画に失敗し、送り直しを頼んだあとか
     *              Whether the last rendering failed and a resend has been requested
     *
     * @type {boolean}
     * @default false
     * @private
     */
    private renderFailed: boolean;

    /**
     * @constructor
     * @public
     */
    constructor ()
    {
        this.state = "deactivate";
        this.queue = [];
        this.renderFailed = false;
    }

    /**
     * @description 処理を実行
     *              Execute process
     *
     * @return {Promise<void>}
     * @method
     * @public
     */
    async execute (): Promise<void>
    {
        this.state = "active";
        while (this.queue.length) {

            const object: IMessage | void = this.queue.shift();
            if (!object) {
                continue;
            }

            switch (object.command) {

                case "render":
                    try {
                        commandRenderUseCase(
                            object.buffer.subarray(0, object.length),
                            object.imageBitmaps as ImageBitmap[] | null
                        );
                        this.renderFailed = false;
                    } catch (error) {
                        this.recover(error, true);
                        this.requestResend();
                    }

                    // 描画完了したらメインスレッドにbufferを返却する
                    if ("getRenderCompletion" in $context) {
                        try {
                            const capacity = this.frameLimiter.track($context.getRenderCompletion());
                            if (capacity) {
                                await capacity;
                            }
                        } catch (error) {
                            // 完了を待てなくても、バッファは必ず返す (返さないとメインが送るのをやめる)
                            // Always return the buffer even if waiting fails, or the main thread stops sending
                            displayObjectReportErrorService(error);
                        }
                    }
                    globalThis.postMessage({
                        "message": "render",
                        "buffer": object.buffer
                    // @ts-ignore
                    }, [object.buffer.buffer]);
                    break;

                case "resize":
                    try {
                        commandResizeService(
                            object.buffer[0] as number,
                            object.buffer[1] as number,
                            Boolean(object.buffer[2])
                        );
                    } catch (error) {
                        this.recover(error, false);
                    }
                    break;

                case "initialize":
                    {
                        let renderer: string;
                        try {
                            renderer = await commandInitializeContextService(
                                object.canvas as OffscreenCanvas,
                                object.devicePixelRatio as number
                            );
                        } catch (error) {
                            // どの描画方式も使えない。メインに伝えて、起動を待ち続けないようにする
                            globalThis.postMessage({
                                "message": "rendererFailure",
                                "reason": "initialize",
                                "detail": error instanceof Error ? error.message : String(error)
                            });
                            throw error;
                        }
                        globalThis.postMessage({
                            "message": "renderFlowControl",
                            // Both backends must bound Main -> Worker render requests.
                            // Both backends additionally wait for GPU frame capacity above.
                            "enabled": true,
                            "renderer": renderer,
                            "maxTextureSize": $context.maxTextureSize
                        });
                    }
                    break;

                case "removeCache":
                    try {
                        commandRemoveCacheService(object.buffer);
                    } catch (error) {
                        this.recover(error, false);
                    }
                    break;

                case "cacheClear":
                    try {
                        commandClearCacheService();
                    } catch (error) {
                        this.recover(error, false);
                    }
                    break;

                case "capture":
                    {
                        let imageBitmap: ImageBitmap | null = null;
                        try {
                            imageBitmap = await commandCaptureUseCase(
                                object.buffer.subarray(0, object.length),
                                object.width as number,
                                object.height as number,
                                object.bgColor as number,
                                object.bgAlpha as number,
                                object.imageBitmaps as ImageBitmap[] | null
                            );
                        } catch (error) {
                            // 画像は作れなかった。待っているメインスレッドには null で返す
                            // No image was made; answer the waiting main thread with null
                            this.recover(error, false);
                            this.requestResend();
                        }

                        // 描画完了したらメインスレッドにbufferを返却する
                        globalThis.postMessage({
                            "message": "capture",
                            "buffer": object.buffer,
                            "imageBitmap": imageBitmap
                        // @ts-ignore
                        }, imageBitmap ? [object.buffer.buffer, imageBitmap] : [object.buffer.buffer]);
                    }
                    break;

                default:
                    break;

            }
        }

        this.state = "deactivate";
    }

    /**
     * @description 失敗した描画に含まれていた画像などは受け取れていないので、メインに送り直しを頼む。
     *              失敗が続く間は頼まない（毎フレームすべてを送り直すことになるため）。
     *              Images in the failed command were not received, so ask the main thread to send them again.
     *              Not asked again while failures continue, since everything would be resent on every frame.
     *
     * @return {void}
     * @method
     * @private
     */
    private requestResend (): void
    {
        if (this.renderFailed) {
            return ;
        }
        this.renderFailed = true;
        globalThis.postMessage({
            "message": "rendererFailure",
            "reason": "render"
        });
    }

    /**
     * @description 描画の途中で例外が出たあと、次の命令から正しく描けるように描画の状態を戻す。
     *              ここで止まると、命令を受け付けなくなり、画面が二度と更新されなくなる。
     *              Puts the drawing state back after an error in the middle of drawing, so that the next command
     *              draws correctly. Stopping here would leave commands unanswered and the screen frozen for good.
     *
     * @param  {unknown} error
     * @param  {boolean} present 途中まで描いた画面を出すか / whether to show what was drawn so far
     * @return {void}
     * @method
     * @private
     */
    private recover (error: unknown, present: boolean): void
    {
        displayObjectReportErrorService(error);
        $clearInstanceRecords();
        try {
            $context.recoverFrame(present);
        } catch (recover_error) {
            displayObjectReportErrorService(recover_error);
        }
    }
}
