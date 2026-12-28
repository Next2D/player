import type { Video } from "../../Video";
import type { Sound } from "../../Sound";
import { $getPlayingSounds, $getPlayingVideos } from "../../MediaUtil";
import { execute } from "./SoundMixerStopAllService";
import { describe, expect, it, vi } from "vitest";

describe("SoundMixerStopAllService.js test", () =>
{
    it("execute test case1", () =>
    {
        let soundState = "";
        const MockSound = vi.fn(function(this: any) {
            this.stop = vi.fn(() => { soundState = "stop" });
        }) as any;

        const playingSounds = $getPlayingSounds();
        playingSounds.push(new MockSound());

        let videoState = "";
        const MockVideo = vi.fn(function(this: any) {
            this.pause = vi.fn(() => { videoState = "pause" });
        }) as any;

        const playingVideos = $getPlayingVideos();
        playingVideos.push(new MockVideo());

        // before
        expect(soundState).toBe("");
        expect(videoState).toBe("");
        expect(playingSounds.length).toBe(1);
        expect(playingVideos.length).toBe(1);

        execute();

        // after
        expect(soundState).toBe("stop");
        expect(videoState).toBe("pause");
        expect(playingSounds.length).toBe(0);
        expect(playingVideos.length).toBe(0);
    });

    it("止めると一覧から外れるサウンドが複数あっても、全部止める", () =>
    {
        const playingSounds = $getPlayingSounds();
        const stopped: number[] = [];
        for (let idx = 0; idx < 4; ++idx) {
            const sound = {
                "stop": () =>
                {
                    stopped.push(idx);
                    const index = playingSounds.indexOf(sound);
                    if (index > -1) {
                        playingSounds.splice(index, 1);
                    }
                }
            } as unknown as Sound;
            playingSounds.push(sound);
        }

        execute();

        expect(stopped).toEqual([0, 1, 2, 3]);
    });

    it("動画も、止めると一覧から外れるものを全部止める。止めている間に始まったものは一覧に残す", () =>
    {
        const playingVideos = $getPlayingVideos();
        const later = {} as unknown as Video;
        const paused: number[] = [];
        for (let idx = 0; idx < 4; ++idx) {
            const video = {
                "pause": () =>
                {
                    paused.push(idx);
                    const index = playingVideos.indexOf(video);
                    if (index > -1) {
                        playingVideos.splice(index, 1);
                    }
                    if (idx === 1) {
                        playingVideos.push(later);
                    }
                }
            } as unknown as Video;
            playingVideos.push(video);
        }

        execute();

        expect(paused).toEqual([0, 1, 2, 3]);
        expect(playingVideos).toEqual([later]);
        playingVideos.length = 0;
    });
});
