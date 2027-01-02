import type { Video } from "../../Video";
import { VideoEvent } from "@next2d/events";
import { execute } from "./VideoEndedEventService";
import { describe, expect, it, vi } from "vitest";

describe("VideoEndedEventService.js test", () =>
{
    it("execute test case1", () =>
    {
        let eventType = "";
        let pauseState = "";
        const MockVideo = vi.fn(function(this: any) {
            this.willTrigger = vi.fn(() => true);
            this.dispatchEvent = vi.fn((event: VideoEvent) => { eventType = event.type });
            this.loop = true;
            this.pause = vi.fn(() => { pauseState = "pause" });
            this.currentTime = 100;
        }) as any;

        expect(eventType).toBe("");
        expect(pauseState).toBe("");

        const mockVideo = new MockVideo();
        expect(mockVideo.currentTime).toBe(100);

        execute(mockVideo);

        expect(eventType).toBe(VideoEvent.ENDED);
        expect(pauseState).toBe("");
        expect(mockVideo.currentTime).toBe(0);
    });

    it("execute test case2", () =>
    {
        let eventType = "";
        let pauseState = "";
        const MockVideo = vi.fn(function(this: any) {
            this.willTrigger = vi.fn(() => true);
            this.dispatchEvent = vi.fn((event: VideoEvent) => { eventType = event.type });
            this.loop = false;
            this.pause = vi.fn(() => { pauseState = "pause" });
            this.currentTime = 100;
        }) as any;

        expect(eventType).toBe("");
        expect(pauseState).toBe("");

        const mockVideo = new MockVideo();
        expect(mockVideo.currentTime).toBe(100);

        execute(mockVideo);

        expect(eventType).toBe(VideoEvent.ENDED);
        expect(pauseState).toBe("pause");
        expect(mockVideo.currentTime).toBe(100);
    });

    it.each([
        ["再生中なら、動画を先頭に戻して再生を続ける", false, 1, 0],
        ["ENDED の処理で pause されていれば、止めたままにする", true, 0, 100]
    ])("loop のとき、%s", (_name, paused, plays, time) =>
    {
        const element = { "currentTime": 100, "play": vi.fn(() => Promise.reject(new Error("AbortError"))) };
        const video = {
            "willTrigger": () => true,
            "dispatchEvent": () => { video.paused = paused },
            "loop": true,
            "paused": false,
            "pause": vi.fn(),
            "currentTime": 100,
            "$videoElement": element
        };

        execute(video as unknown as Video);

        expect(element.play).toHaveBeenCalledTimes(plays);
        expect(element.currentTime).toBe(time);
        expect(video.currentTime).toBe(0);
        expect(video.pause).not.toHaveBeenCalled();
    });

    it.each([
        ["拒否されて動画が止まっていれば、止まった状態に戻す", true, false, false, 1],
        ["すでに再生し直されていれば、そのまま続ける", false, false, false, 0],
        ["利用者が止めていれば、何もしない", true, true, false, 0],
        ["動画が替わっていれば、何もしない", true, false, true, 0]
    ])("loop の再生し直しが、%s", async (_name, elementPaused, paused, replaced, count) =>
    {
        const element = { "currentTime": 100, "paused": elementPaused, "play": () => Promise.reject(new Error("blocked")) };
        const video = {
            "willTrigger": () => false, "loop": true, "paused": false, "pause": vi.fn(),
            "currentTime": 100, "$videoElement": element as any
        };
        execute(video as unknown as Video);
        video.paused = paused;
        if (replaced) {
            video.$videoElement = {};
        }
        await Promise.resolve();
        await Promise.resolve();
        expect(video.pause).toHaveBeenCalledTimes(count);
    });
});
