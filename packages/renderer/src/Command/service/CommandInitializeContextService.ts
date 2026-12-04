import { Context as WebGLContext } from "@next2d/webgl";
import { Context as WebGPUContext } from "@next2d/webgpu";
import {
    $setCanvas,
    $setContext,
    $samples
} from "../../RendererUtil";

/**
 * @description 開発時用のフラグ
 *              Flag for development use
 *
 * @type {boolean}
 * @private
 */
const useWebGPU: boolean = true;

/**
 * @description WebGPU のアダプターとデバイスを待つ上限 (ミリ秒)。ドライバーが応答しないと、Promise がいつまでも解決しない
 *              Upper bound (ms) to wait for the WebGPU adapter and device. An unresponsive driver never settles the Promise.
 *
 * @type {number}
 * @private
 */
const WEBGPU_TIMEOUT: number = 3000;

/**
 * @description Promise を時間制限付きで待ちます。失敗・時間切れは null。時間切れの後に届いた値は on_late に渡します
 *              Waits for a Promise with a time limit. Failure or timeout gives null. A value arriving after the timeout goes to on_late.
 *
 * @param  {Promise} promise
 * @param  {function} [on_late]
 * @return {Promise}
 * @method
 * @private
 */
const waitWithTimeout = <T>(
    promise: Promise<T | null>,
    on_late: ((value: T) => void) | null = null
): Promise<T | null> => {
    return new Promise<T | null>((resolve): void =>
    {
        let settled = false;
        const timerId = setTimeout((): void =>
        {
            settled = true;
            resolve(null);
        }, WEBGPU_TIMEOUT);

        promise.then((value: T | null): void =>
        {
            if (settled) {
                if (value && on_late) {
                    on_late(value);
                }
                return ;
            }
            settled = true;
            clearTimeout(timerId);
            resolve(value);
        }, (): void =>
        {
            if (!settled) {
                settled = true;
                clearTimeout(timerId);
                resolve(null);
            }
        });
    });
};

/**
 * @description WebGPU のコンテキストを作ります。アダプター・デバイス・コンテキストのどれかが取れなければ false。
 *              キャンバスは getContext("webgpu") が成功するまで使われないので、false のときは同じキャンバスで WebGL2 を使える
 *              Creates the WebGPU context. Returns false when the adapter, device or context is unavailable.
 *              The canvas is not taken until getContext("webgpu") succeeds, so WebGL2 can use it after false.
 *
 * @param  {OffscreenCanvas} canvas
 * @param  {number} device_pixel_ratio
 * @return {Promise<boolean>}
 * @method
 * @private
 */
const initializeWebGPU = async (
    canvas: OffscreenCanvas,
    device_pixel_ratio: number
): Promise<boolean> => {

    if (!("gpu" in navigator)) {
        return false;
    }

    const gpu = navigator.gpu as GPU;
    const adapter = await waitWithTimeout(gpu.requestAdapter());
    if (!adapter) {
        return false;
    }

    // 時間切れの後に届いたデバイスは使わないので、すぐに破棄する
    const device = await waitWithTimeout(
        adapter.requestDevice(),
        (late: GPUDevice): void => late.destroy()
    );
    if (!device) {
        return false;
    }

    const context = canvas.getContext("webgpu");
    if (!context) {
        device.destroy();
        return false;
    }

    void device.lost.then((info) => {
        if (info.reason !== "destroyed") {
            globalThis.postMessage({ "message": "rendererFailure", "reason": "device-lost" });
        }
    });
    device.addEventListener("uncapturederror", (event) => {
        if (event.error instanceof GPUOutOfMemoryError) {
            globalThis.postMessage({ "message": "rendererFailure", "reason": "gpu-memory" });
        }
    });

    const preferredFormat = gpu.getPreferredCanvasFormat();
    $setContext(new WebGPUContext(device, context, preferredFormat, device_pixel_ratio));
    return true;
};

/**
 * @description OffscreenCanvasからWebGL2またはWebGPUのコンテキストを取得します。
 *              WebGPU が使えない (アダプター・デバイスが取れない、時間切れ) ときは WebGL2 に切り替えます。
 *              Get WebGL2 or WebGPU context from OffscreenCanvas.
 *              Falls back to WebGL2 when WebGPU is unavailable (no adapter or device, or a timeout).
 *
 * @param  {OffscreenCanvas} canvas
 * @param  {number} device_pixel_ratio
 * @return {Promise<string>} 使った描画方式 / the renderer used ("webgpu" | "webgl")
 * @method
 * @protected
 */
export const execute = async (
    canvas: OffscreenCanvas,
    device_pixel_ratio: number
): Promise<string> => {

    // Set OffscreenCanvas
    $setCanvas(canvas);

    if (useWebGPU && await initializeWebGPU(canvas, device_pixel_ratio)) {
        return "webgpu";
    }

    const gl: WebGL2RenderingContext | null = canvas.getContext("webgl2", {
        "stencil": true,
        "premultipliedAlpha": true,
        "antialias": false,
        "depth": false
    });

    if (!gl) {
        throw new Error("webgl2 is not supported.");
    }

    // Set CanvasToWebGLContext
    $setContext(new WebGLContext(gl, $samples, device_pixel_ratio));
    return "webgl";
};
