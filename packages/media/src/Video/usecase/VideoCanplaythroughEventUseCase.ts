import type { Video } from "../../Video";
import { Event } from "@next2d/events";
import { execute as videoPlayEventUseCase } from "./VideoPlayEventUseCase";
import { execute as videoApplyChangesService } from "../service/VideoApplyChangesService";
import {
    $isAudioContext,
    $pushMutedVideos
} from "../../MediaUtil";

/**
 * @description 再生可能処理
 *              Playable processing
 *
 * @param  {Video} video
 * @return {Promise}
 * @method
 * @protected
 */
export const execute = async (video: Video): Promise<void> =>
{
    // play() は読み込み済みのときだけ、毎フレームの更新と再生中の一覧への登録を始める。先に印を付ける
    // play() starts the per-frame update and the playing list entry only for a loaded video, so mark it first
    video.loaded = true;

    if (video.$videoElement && !video.paused && !video.$videoElement.paused) {
        // 読み込みが終わる前に play() されていたら、ここで毎フレームの更新を始める
        // When play() was called before loading finished, start the per-frame update here
        cancelAnimationFrame(video.$timerId);
        videoPlayEventUseCase(video);
    } else if (video.autoPlay) {
        if (!$isAudioContext()) {
            video.muted = true;
            $pushMutedVideos(video);
        }

        // 自動再生が拒否されても、読み込みは終わっているので COMPLETE まで進める
        // Loading has finished even if autoplay is refused, so carry on to COMPLETE
        const element = video.$videoElement;
        await video.play().catch((): void => { /* noop */ });

        // 待つ間に src が替わったら、新しい動画の読み込みに任せる
        // When src was replaced while waiting, leave the rest to the new video
        if (element !== video.$videoElement) {
            return ;
        }
    }

    videoApplyChangesService(video);

    if (video.willTrigger(Event.COMPLETE)) {
        video.dispatchEvent(new Event(Event.COMPLETE));
    }
};