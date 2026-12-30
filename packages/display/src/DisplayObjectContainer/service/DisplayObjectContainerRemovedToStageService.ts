import type { DisplayObject } from "../../DisplayObject";
import type { DisplayObjectContainer } from "../../DisplayObjectContainer";
import type { MovieClip } from "../../MovieClip";
import { execute as displayObjectDispatchRemovedToStageEventService } from "../../DisplayObject/service/DisplayObjectDispatchRemovedToStageEventService";

/**
 * @description ステージに追加された DisplayObjectContainer の子要素のREMOVED_FROM_STAGEイベントを発行
 *              Issue REMOVED_FROM_STAGE events for child elements of DisplayObjectContainer added to the stage
 *
 * @param  {DisplayObjectContainer} display_object_container
 * @return {void}
 * @method
 * @protected
 */
export const execute = <C extends DisplayObjectContainer, D extends DisplayObject>(
    display_object_container: C
): void => {

    // 画面から外れた後まで、フレームの音が繰り返し鳴り続けないようにする
    // Keep frame sounds from repeating after the MovieClip has left the stage
    if (display_object_container.isTimelineEnabled) {
        const sounds = (display_object_container as unknown as MovieClip).$sounds;
        if (sounds) {
            for (const frameSounds of sounds.values()) {
                for (let idx = 0; idx < frameSounds.length; ++idx) {
                    frameSounds[idx].$endLoop();
                }
            }
        }
    }

    const children = display_object_container.children as D[];
    for (let idx = 0; idx < children.length; ++idx) {

        const child = children[idx];
        if (!child) {
            continue;
        }

        displayObjectDispatchRemovedToStageEventService(child);

        if (!child.isContainerEnabled) {
            continue;
        }

        execute(child as unknown as DisplayObjectContainer);
    }
};