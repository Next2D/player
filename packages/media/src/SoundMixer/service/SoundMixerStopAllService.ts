import type { Sound } from "../../Sound";
import type { Video } from "../../Video";
import { stopAll } from "../../Sound/StreamSoundRegistry";
import {
    $getPlayingSounds,
    $getPlayingVideos
} from "../../MediaUtil";

/**
 * @description 再生中のサウンドとビデオの全ての再生を停止
 *              Stops all playing sounds and videos.
 *
 * @return {void}
 * @method
 * @public
 */
export const execute = (): void =>
{
    // 止めたものは自分で一覧から外れる。一覧を直接回すと番号が詰まって飛ばすので、先に全部取り出しておく
    // Each item removes itself from the list when stopped, which would shift the rest and skip some of them,
    // so take everything out of the list first

    // sounds
    const playingSounds: Sound[] = $getPlayingSounds().splice(0);
    for (let idx: number = 0; idx < playingSounds.length; ++idx) {
        const sound = playingSounds[idx];
        if (!sound) {
            continue;
        }
        sound.stop();
    }

    // videos
    const playingVideos: Video[] = $getPlayingVideos().splice(0);
    for (let idx: number = 0; idx < playingVideos.length; ++idx) {
        const video: Video = playingVideos[idx];
        if (!video) {
            continue;
        }
        video.pause();
    }

    stopAll();
};
