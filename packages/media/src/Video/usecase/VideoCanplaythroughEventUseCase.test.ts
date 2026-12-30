import type { Video } from "../../Video";
import { Event } from "@next2d/events";
import { execute } from "./VideoCanplaythroughEventUseCase";
import { describe, expect, it, vi } from "vitest";

describe("VideoCanplaythroughEventService.js test", () =>
{
    it("execute test case1", async () =>
    {
        let playState = "stop";
        let eventState = "";
        const MockVideo = vi.fn(function(this: any) {
            this.autoPlay = true;
            this.play = vi.fn(async () => { playState = "play" });
            this.willTrigger = vi.fn(() => true);
            this.dispatchEvent = vi.fn(() => { eventState = Event.COMPLETE });
        }) as any;

        const mockVideo = new MockVideo();

        // before
        expect(playState).toBe("stop");
        expect(eventState).toBe("");

        mockVideo.changed = false;
        expect(mockVideo.changed).toBe(false);

        await execute(mockVideo);

        // after
        expect(playState).toBe("play");
        expect(eventState).toBe(Event.COMPLETE);
        expect(mockVideo.changed).toBe(true);
    });

    it("execute test case2", async () =>
    {
        let eventState = "";
        const MockVideo = vi.fn(function(this: any) {
            this.autoPlay = false;
            this.willTrigger = vi.fn(() => true);
            this.dispatchEvent = vi.fn(() => { eventState = Event.COMPLETE });
        }) as any;

        const mockVideo = new MockVideo();

        // before
        mockVideo.changed = false;
        expect(eventState).toBe("");
        expect(mockVideo.changed).toBe(false);

        await execute(mockVideo);

        // after
        expect(eventState).toBe(Event.COMPLETE);
        expect(mockVideo.changed).toBe(true);
    });

    it("自動再生は、読み込み済みの印を付けてから始める", async () =>
    {
        let loaded = false;
        const video = {
            "autoPlay": true,
            "loaded": false,
            "play": async () => { loaded = video.loaded },
            "willTrigger": () => false
        };

        await execute(video as unknown as Video);

        expect(loaded).toBe(true);
    });

    it("先に play() されていたら、もう一度再生せずに、毎フレームの更新を始める", async () =>
    {
        const request = vi.spyOn(globalThis, "requestAnimationFrame").mockReturnValue(5);
        const video = {
            "autoPlay": true, "loaded": false, "paused": false, "$timerId": -1,
            "$videoElement": { "paused": false, "currentTime": 0.5 },
            "play": vi.fn(async () => {}), "willTrigger": () => false, "currentTime": 0
        };

        await execute(video as unknown as Video);

        expect(video.play).not.toHaveBeenCalled();
        expect(request).toHaveBeenCalledTimes(1);
        expect(video.currentTime).toBe(0.5);
        request.mockRestore();
    });

    it("自動再生が拒否されても、COMPLETE を届ける", async () =>
    {
        const dispatchEvent = vi.fn();
        await execute({
            "autoPlay": true, "paused": true,
            "play": () => Promise.reject(new Error("blocked")),
            "willTrigger": () => true, dispatchEvent
        } as unknown as Video);

        expect(dispatchEvent).toHaveBeenCalledTimes(1);
    });

    it("自動再生を待つ間に動画が替わったら、前の動画の COMPLETE は届けない", async () =>
    {
        const dispatchEvent = vi.fn();
        const video = {
            "autoPlay": true, "paused": true, "$videoElement": { "paused": true },
            "play": () => {
                video.$videoElement = { "paused": true };
                return Promise.reject(new Error("blocked"));
            },
            "willTrigger": () => true, dispatchEvent
        };
        await execute(video as unknown as Video);

        expect(dispatchEvent).not.toHaveBeenCalled();
    });
});
