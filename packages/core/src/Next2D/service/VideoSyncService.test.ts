import { execute } from "./VideoSyncService";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Video } from "@next2d/media";
import type { DisplayObjectContainer } from "@next2d/display";

describe("VideoSyncService.js test", () =>
{
    let element: any;
    let video: any;

    // 何回目の描画で絵が出るか
    let drawableAt = 1;
    let draws = 0;

    afterEach(() =>
    {
        vi.unstubAllGlobals();
    });

    beforeEach(() =>
    {
        drawableAt = 1;
        draws = 0;
        vi.stubGlobal("OffscreenCanvas", class {
            getContext (): object
            {
                return {
                    "drawImage": () => { ++draws },
                    "getImageData": () => ({ "data": [0, 0, 0, draws >= drawableAt ? 255 : 0] })
                };
            }
        });
        element = {
            "currentTime": 0,
            "play": vi.fn(async () => { expect(video.muted).toBe(true) }),
            "pause": vi.fn()
        };
        video = {
            "isVideo": true, "muted": false, "loaded": true, "paused": true, "currentTime": 0,
            "$videoElement": element, "play": vi.fn(), "pause": vi.fn(), "seek": vi.fn()
        };
    });

    it("止まっている動画は、イベントの届く play / pause / seek を使わずに準備する", async () =>
    {
        await execute(video as Video);

        expect(element.play).toHaveBeenCalledTimes(1);
        expect(element.pause).toHaveBeenCalledTimes(1);
        expect([video.play, video.pause, video.seek].map((mock) => mock.mock.calls.length)).toEqual([0, 0, 0]);
        expect([element.currentTime, video.currentTime, video.muted]).toEqual([0, 0, false]);
    });

    it("コンテナの中の動画も準備する", async () =>
    {
        await execute({ "isContainerEnabled": true, "children": [video] } as unknown as DisplayObjectContainer);
        expect(element.play).toHaveBeenCalledTimes(1);
    });

    it("再生中の動画は止めて先頭へ戻し、その変化をイベントで知らせる", async () =>
    {
        video.paused = false;
        video.currentTime = element.currentTime = 2;
        await execute(video as Video);

        expect(element.play).not.toHaveBeenCalled();
        expect(video.pause).toHaveBeenCalledTimes(1);
        expect(video.seek).toHaveBeenCalledWith(0);
    });

    it("再生できなくても、消音は元に戻す", async () =>
    {
        element.play = () => Promise.reject(new Error("blocked"));
        await expect(execute(video as Video)).rejects.toThrow("blocked");
        expect(video.muted).toBe(false);
    });

    it("src の無い動画は待たない", async () =>
    {
        video.$videoElement = null;
        video.loaded = false;
        await execute(video as Video);
        expect(video.seek).not.toHaveBeenCalled();
    });

    it("先頭へ移り終わるまで待つ", async () =>
    {
        const target = new EventTarget();
        element.seeking = true;
        element.addEventListener = target.addEventListener.bind(target);
        element.removeEventListener = target.removeEventListener.bind(target);

        let done = false;
        const promise = execute(video as Video).then(() => { done = true });
        await new Promise((resolve) => { setTimeout(resolve, 60) });
        expect(done).toBe(false);

        target.dispatchEvent(new globalThis.Event("seeked"));
        await promise;
        expect(done).toBe(true);
    });

    it.each([[3, 3], [Infinity, 10]])("%d 回目で描ける動画は、%d 回で待つのをやめる", async (at, expected) =>
    {
        drawableAt = at;
        await execute(video as Video);
        expect(draws).toBe(expected);
    });

    it("移動中に動画が読み直されても、待ち続けない", async () =>
    {
        const target = new EventTarget();
        element.seeking = true;
        element.addEventListener = target.addEventListener.bind(target);
        element.removeEventListener = target.removeEventListener.bind(target);

        const promise = execute(video as Video);
        await new Promise((resolve) => { setTimeout(resolve, 60) });
        target.dispatchEvent(new globalThis.Event("emptied"));
        await promise;
        expect(draws).toBe(1);
    });

    it("最後まで再生した動画は、終了の印を外す", async () =>
    {
        video.ended = true;
        await execute(video as Video);
        expect(video.ended).toBe(false);
    });
});
