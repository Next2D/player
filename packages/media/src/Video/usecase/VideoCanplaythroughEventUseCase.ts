import type { Video } from "../../Video";
import { Event } from "@next2d/events";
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

    if (video.autoPlay) {
        if (!$isAudioContext()) {
            video.muted = true;
            $pushMutedVideos(video);
        }
        await video.play();
    }

    videoApplyChangesService(video);

    if (video.willTrigger(Event.COMPLETE)) {
        video.dispatchEvent(new Event(Event.COMPLETE));
    }
};