import type { Video } from "../../Video";
import { $getPlayingVideos } from "../../MediaUtil";
import { VideoEvent } from "@next2d/events";
import { execute } from "./VideoPlayEventUseCase";
import { describe, expect, it, vi } from "vitest";

describe("VideoPlayEventService.js test", () =>
{
    it("execute test case1", () =>
    {
        let pauseState = "";
        let eventState = "";
        let state = "";
        const MockVideo = vi.fn(function(this: any) {
            this.pause = vi.fn(() => { pauseState = "pause" });
            this.loaded = true;
            this.willTrigger = vi.fn(() => true);
            this.dispatchEvent = vi.fn((event: VideoEvent) => { eventState = event.type });
        }) as any;

        const mockVideo = new MockVideo();
        expect(pauseState).toBe("");
        expect(eventState).toBe("");

        mockVideo.changed = false;
        expect(mockVideo.changed).toBe(false);

        const playingVideos = $getPlayingVideos();
        playingVideos.length = 0;
        expect(playingVideos.length).toBe(0);

        cancelAnimationFrame(execute(mockVideo));

        expect(playingVideos.length).toBe(1);
        expect(mockVideo.changed).toBe(true);
        expect(pauseState).toBe("");
        // 毎フレームの更新なので、イベントは届けない
        expect(eventState).toBe("");
    });

    it("毎フレーム、最新の予約 id を残す（pause で止められるように）", () =>
    {
        const callbacks: FrameRequestCallback[] = [];
        const spy = vi.spyOn(globalThis, "requestAnimationFrame")
            .mockImplementation((callback) => callbacks.push(callback));

        const element = { "currentTime": 0.5 };
        const video = {
            "loaded": true, "paused": false, "willTrigger": () => false, "$timerId": -1,
            "$videoElement": element, "currentTime": 0
        };
        execute(video as unknown as Video);
        expect(video.$timerId).toBe(1);
        expect(video.currentTime).toBe(0.5);

        // 再生位置も毎フレーム写す
        element.currentTime = 0.75;
        callbacks[0](0);
        expect(video.$timerId).toBe(2);
        expect(video.currentTime).toBe(0.75);

        spy.mockRestore();
        $getPlayingVideos().length = 0;
    });
});
