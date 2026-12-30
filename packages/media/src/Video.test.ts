import { Video } from "./Video";
import { $getPlayingVideos } from "./MediaUtil";
import { VideoEvent } from "@next2d/events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Video.js 再生イベント test", () =>
{
    let callbacks: FrameRequestCallback[] = [];
    let types: string[] = [];
    let video: Video;
    let start: () => void;

    beforeEach(() =>
    {
        callbacks = [];
        types = [];
        vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((callback) => callbacks.push(callback));

        video = new Video(10, 10);
        video.loaded = true;
        video.$videoElement = {
            "currentTime": 0, "volume": 1, "pause": vi.fn(),
            "play": vi.fn(() => new Promise<void>((resolve) => { start = resolve }))
        } as unknown as HTMLVideoElement;

        for (const type of [VideoEvent.PLAY, VideoEvent.PLAYING, VideoEvent.PAUSE]) {
            video.addEventListener(type, () => { types.push(type) });
        }
    });

    afterEach(() =>
    {
        vi.restoreAllMocks();
        $getPlayingVideos().length = 0;
    });

    it("再生のたびに、PLAY と PLAYING を 1 回ずつ届ける", async () =>
    {
        const promise = video.play();
        expect(types).toEqual([VideoEvent.PLAY]);

        start();
        await promise;
        expect(types).toEqual([VideoEvent.PLAY, VideoEvent.PLAYING]);

        // 再生中のフレームの更新では届かない
        for (let idx = 0; idx < 5; ++idx) {
            callbacks[idx](0);
        }
        await video.play();
        expect(types).toEqual([VideoEvent.PLAY, VideoEvent.PLAYING]);

        video.pause();
        const replay = video.play();
        start();
        await replay;
        expect(types).toEqual([
            VideoEvent.PLAY, VideoEvent.PLAYING, VideoEvent.PAUSE,
            VideoEvent.PLAY, VideoEvent.PLAYING
        ]);
    });

    it("止めてすぐ再生し直しても、PLAYING は 1 回だけ届ける", async () =>
    {
        const first = video.play();
        const startFirst = start;
        video.pause();
        const second = video.play();
        startFirst();
        await first;
        start();
        await second;
        expect(types).toEqual([
            VideoEvent.PLAY, VideoEvent.PAUSE, VideoEvent.PLAY, VideoEvent.PLAYING
        ]);
        expect(callbacks.length).toBe(1);
    });

    it("始まる前に止めたときは、PLAYING を届けない", async () =>
    {
        const promise = video.play();
        video.pause();
        start();
        await promise;
        expect(types).toEqual([VideoEvent.PLAY, VideoEvent.PAUSE]);
    });

    it("拒否されたら止まった状態に戻り、もう一度 play() できる", async () =>
    {
        const element = video.$videoElement as any;
        element.play.mockImplementationOnce(() => Promise.reject(new Error("blocked")));
        await expect(video.play()).rejects.toThrow("blocked");
        expect(video.paused).toBe(true);
        expect(types).toEqual([VideoEvent.PLAY, VideoEvent.PAUSE]);

        const promise = video.play();
        start();
        await promise;
        expect(video.paused).toBe(false);
        expect(types.slice(2)).toEqual([VideoEvent.PLAY, VideoEvent.PLAYING]);
    });

    it("古い再生が拒否されても、後から始めた再生は止めない", async () =>
    {
        const element = video.$videoElement as any;
        let refuse!: (error: Error) => void;
        element.play.mockImplementationOnce(() => new Promise((_, reject) => { refuse = reject }));
        const first = video.play();
        video.pause();
        const second = video.play();
        refuse(new Error("aborted"));
        await expect(first).rejects.toThrow("aborted");
        start();
        await second;
        expect(video.paused).toBe(false);
    });
});
