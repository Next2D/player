import { execute } from "./DisplayObjectContainerRemovedToStageService";
import { Shape } from "../../Shape";
import { MovieClip } from "../../MovieClip";
import { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { TextField } from "@next2d/text";
import { Sound, Video } from "@next2d/media";
import { $stageAssignedMap } from "../../DisplayObjectUtil";
import { describe, expect, it, vi } from "vitest";

describe("DisplayObjectContainerRemovedToStageService.js test", () =>
{
    it("execute test case1 assign stage", () =>
    {
        const container = new DisplayObjectContainer();

        const shape = container.addChild(new Shape());
        $stageAssignedMap.add(shape.instanceId);

        const textField = container.addChild(new TextField());
        $stageAssignedMap.add(textField.instanceId);

        const video = container.addChild(new Video(100, 300));
        $stageAssignedMap.add(video.instanceId);

        expect(container.children.length).toBe(3);

        shape.$addedToStage = true;
        textField.$addedToStage = true;
        video.$addedToStage = true;
        expect(shape.$addedToStage).toBe(true);
        expect(textField.$addedToStage).toBe(true);
        expect(video.$addedToStage).toBe(true);

        execute(container);

        expect(shape.$addedToStage).toBe(false);
        expect(textField.$addedToStage).toBe(false);
        expect(video.$addedToStage).toBe(false);

        $stageAssignedMap.delete(shape.instanceId);
        $stageAssignedMap.delete(textField.instanceId);
        $stageAssignedMap.delete(video.instanceId);
    });

    it("画面から外れた MovieClip の音は、孫も含めてループを終わらせる", () =>
    {
        const createMovieClip = (): [MovieClip, Sound] =>
        {
            const movieClip = new MovieClip();
            const sound = new Sound();
            sound.$endLoop = vi.fn();
            movieClip.$sounds = new Map([[1, [sound]]]);
            return [movieClip, sound];
        };
        const [parent, parentSound] = createMovieClip();
        const [child, childSound] = createMovieClip();
        parent.addChild(new DisplayObjectContainer()).addChild(child);

        execute(parent);
        expect(parentSound.$endLoop).toHaveBeenCalledOnce();
        expect(childSound.$endLoop).toHaveBeenCalledOnce();
    });
});
