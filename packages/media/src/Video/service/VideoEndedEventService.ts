import type { Video } from "../../Video";
import { VideoEvent } from "@next2d/events";

/**
 * @description ビデオが最終フレームに達したときの処理
 *              Processing when the video reaches the last frame
 *
 * @param  {Video} video
 * @return {void}
 * @method
 * @protected
 */
export const execute = (video: Video): void =>
{
    if (video.$videoElement) {
        video.currentTime = video.$videoElement.currentTime;
    }

    if (video.willTrigger(VideoEvent.ENDED)) {
        video.dispatchEvent(new VideoEvent(VideoEvent.ENDED));
    }

    if (video.loop) {
        video.currentTime = 0;

        // ENDED の処理の中で pause() されたときは、止めたままにする
        // Stay stopped when pause() was called while handling ENDED
        const element = video.$videoElement;
        if (element && !video.paused) {
            element.currentTime = 0;
            // 再生が始まる前に pause() されると拒否されるが、止めるのが正しいので何もしない
            // Rejected when paused before playback starts, which is the expected result
            element.play().catch((): void => { /* noop */ });
        }
        return ;
    }

    video.ended   = true;
    video.changed = false;
    video.pause();
};