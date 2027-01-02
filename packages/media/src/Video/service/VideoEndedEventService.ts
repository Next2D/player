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
            element.play().catch((): void =>
            {
                // 再生が始まる前に pause() されたときも拒否されるが、そのときは何もしない。
                // 動画が止まったままなら、もう一度 play() できるよう、止まった状態に戻す
                // Also rejected when paused before playback starts, which needs nothing more.
                // When the element stayed stopped, go back to the paused state so that play() works again
                if (!video.paused && video.$videoElement === element && element.paused) {
                    video.pause();
                }
            });
        }
        return ;
    }

    video.ended   = true;
    video.changed = false;
    video.pause();
};