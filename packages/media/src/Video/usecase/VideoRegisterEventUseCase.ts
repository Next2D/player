import type { Video } from "../../Video";
import { execute as videoCanplaythroughEventUseCase } from "./VideoCanplaythroughEventUseCase";
import { execute as videoLoadedmetadataEventService } from "../service/VideoLoadedmetadataEventService";
import { execute as videoProgressEventService } from "../service/VideoProgressEventService";
import { execute as videoEndedEventService } from "../service/VideoEndedEventService";
import { execute as videoApplyChangesService } from "../service/VideoApplyChangesService";

/**
 * @description HTMLVideoElementにイベントを登録する
 *              Register events on HTMLVideoElement
 *
 * @param  {HTMLVideoElement} element
 * @param  {Video} video
 * @return {void}
 * @method
 * @protected
 */
export const execute = (element: HTMLVideoElement, video: Video): void =>
{
    element.addEventListener("loadedmetadata", (): void =>
    {
        videoLoadedmetadataEventService(element, video);
    }, { "once": true });

    element.addEventListener("progress", (event: ProgressEvent): void =>
    {
        videoProgressEventService(video, event);
    });

    element.addEventListener("canplaythrough", async (): Promise<void> =>
    {
        await videoCanplaythroughEventUseCase(video);
        element.volume = video.volume;
    }, { "once": true });

    // 止まっている間は毎フレームの更新が無いので、シークが終わったら、その位置の絵で描き直す
    // Nothing updates per frame while paused, so redraw with the new picture once seeking finishes
    element.addEventListener("seeked", (): void =>
    {
        videoApplyChangesService(video);
    });

    element.addEventListener("ended", (): void =>
    {
        videoEndedEventService(video);
    });
};