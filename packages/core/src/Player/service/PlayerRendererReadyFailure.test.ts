import { $rendererWorker } from "../../RendererWorker";
import { describe, expect, it, vi } from "vitest";

vi.mock("@next2d/display", () => ({ "stage": { "$generateRenderQueue": vi.fn() } }));
vi.mock("../../RendererWorker", () => ({
    "$rendererWorker": { "postMessage": vi.fn(), "addEventListener": vi.fn() }
}));
vi.mock("@next2d/render-queue", () => ({
    "renderQueue": { "trim": vi.fn(), "offset": 0, "buffer": new Float32Array(16) }
}));
vi.mock("../../CoreUtil", () => ({ "$renderMatrix": new Float32Array([1, 0, 0, 1, 0, 0]) }));

describe("描画側の初期化に失敗したとき", () =>
{
    it("$rendererReady が失敗で終わる (createRootMovieClip が待ち続けない)", async () =>
    {
        const { $rendererReady } = await import("./PlayerRenderingPostMessageService");
        const onMessage = vi.mocked($rendererWorker.addEventListener).mock.calls[0][1] as (event: MessageEvent) => void;

        onMessage({ "data": { "message": "rendererFailure", "reason": "initialize", "detail": "webgl2 is not supported." } } as MessageEvent);
        await expect($rendererReady).rejects.toThrow("webgl2 is not supported.");

        // 初期化の後のデバイス喪失などは、起動の失敗として扱わない
        onMessage({ "data": { "message": "rendererFailure", "reason": "device-lost" } } as MessageEvent);
    });
});
