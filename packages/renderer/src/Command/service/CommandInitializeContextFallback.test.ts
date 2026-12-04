import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@next2d/webgl", () => ({ "Context": vi.fn(function () { return { "kind": "webgl" } }) }));
vi.mock("@next2d/webgpu", () => ({ "Context": vi.fn(function () { return { "kind": "webgpu" } }) }));

import { execute } from "./CommandInitializeContextService";

describe("CommandInitializeContextService の WebGPU からの切り替え", () =>
{
    const canvas = (): OffscreenCanvas => ({
        "getContext": vi.fn((id: string) => id === "webgl2" ? {} : null)
    } as unknown as OffscreenCanvas);

    const setGPU = (gpu: unknown): void => {
        Object.defineProperty(navigator, "gpu", { "value": gpu, "configurable": true });
    };

    afterEach(() => {
        Reflect.deleteProperty(navigator, "gpu");
        vi.useRealTimers();
    });

    it("アダプターが取れないときは WebGL を使う", async () =>
    {
        setGPU({ "requestAdapter": vi.fn(async () => null) });
        const target = canvas();
        expect(await execute(target, 1)).toBe("webgl");
        expect(target.getContext).toHaveBeenCalledWith("webgl2", expect.anything());
        expect(target.getContext).not.toHaveBeenCalledWith("webgpu");
    });

    it("アダプターの取得が応答しないときは、時間切れで WebGL を使う", async () =>
    {
        vi.useFakeTimers();
        setGPU({ "requestAdapter": vi.fn(() => new Promise(() => {})) });
        const result = execute(canvas(), 1);
        await vi.advanceTimersByTimeAsync(3000);
        expect(await result).toBe("webgl");
    });

    it("時間切れの後に届いたデバイスは破棄する", async () =>
    {
        vi.useFakeTimers();
        const device = { "destroy": vi.fn() };
        let deliver: (value: unknown) => void = () => {};
        setGPU({
            "requestAdapter": vi.fn(async () => ({
                "requestDevice": vi.fn(() => new Promise((resolve) => { deliver = resolve }))
            }))
        });
        const result = execute(canvas(), 1);
        await vi.advanceTimersByTimeAsync(3000);
        expect(await result).toBe("webgl");
        deliver(device);
        await Promise.resolve();
        expect(device.destroy).toHaveBeenCalled();
    });

    it("webgpu のコンテキストが取れないときは、デバイスを破棄して WebGL を使う", async () =>
    {
        const device = { "destroy": vi.fn() };
        setGPU({ "requestAdapter": vi.fn(async () => ({ "requestDevice": vi.fn(async () => device) })) });
        expect(await execute(canvas(), 1)).toBe("webgl");
        expect(device.destroy).toHaveBeenCalled();
    });

    it("WebGL2 も使えないときは例外にする", async () =>
    {
        setGPU({ "requestAdapter": vi.fn(async () => null) });
        const target = { "getContext": vi.fn(() => null) } as unknown as OffscreenCanvas;
        await expect(execute(target, 1)).rejects.toThrow("webgl2 is not supported.");
    });
});
