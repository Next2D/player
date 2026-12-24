import type { IPlayerHitObject } from "../../interface/IPlayerHitObject";
import type { DisplayObjectContainer } from "../../DisplayObjectContainer";
import type { DisplayObject } from "../../DisplayObject";
import type { Shape } from "../../Shape";
import type { ShapeBatch } from "../../ShapeBatch";
import type { Sprite } from "../../Sprite";
import type { InteractiveObject } from "../../InteractiveObject";
import type { TextField } from "@next2d/text";
import type { Video } from "@next2d/media";
import { Matrix } from "@next2d/geom";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { execute as shapeHitTestUseCase } from "../../Shape/usecase/ShapeHitTestUseCase";
import { execute as shapeBatchHitTestUseCase } from "../../ShapeBatch/usecase/ShapeBatchHitTestUseCase";
import { execute as textFieldHitTestUseCase } from "../../TextField/usecase/TextFieldHitTestUseCase";
import { execute as videoHitTestUseCase } from "../../Video/usecase/VideoHitTestUseCase";
import {
    $getArray,
    $poolArray,
    $getMap,
    $poolMap,
    $getFloat32Array6,
    $poolFloat32Array6
} from "../../DisplayObjectUtil";

/**
 * @description コンテナ内のヒット判定
 *              Hit judgment in the container
 *
 * @param  {DisplayObjectContainer} display_object_container
 * @param  {CanvasRenderingContext2D} hit_context
 * @param  {Float32Array} matrix
 * @param  {IPlayerHitObject} hit_object
 * @param  {boolean} [mouse_children=true]
 * @return {boolean}
 * @method
 * @protected
 */
export const execute = <P extends DisplayObjectContainer, D extends DisplayObject>(
    display_object_container: P,
    hit_context: CanvasRenderingContext2D,
    matrix: Float32Array,
    hit_object: IPlayerHitObject,
    mouse_children: boolean = true
): boolean => {

    const children = display_object_container.children as D[];
    if (!children.length) {
        return false;
    }

    let rawMatrix = displayObjectGetRawMatrixUseCase(display_object_container);

    // cacheAsBitmap倍率をrawMatrixに適用（Shapeと同じ方式）
    const cacheMatrix = display_object_container.cacheAsBitmap;
    let scaledMatrix: Float32Array | null = null;
    if (cacheMatrix) {
        const cm = cacheMatrix.rawData;
        const csx = Math.sqrt(cm[0] * cm[0] + cm[1] * cm[1]);
        const csy = Math.sqrt(cm[2] * cm[2] + cm[3] * cm[3]);
        if (rawMatrix) {
            scaledMatrix = $getFloat32Array6(
                rawMatrix[0] * csx, rawMatrix[1] * csx,
                rawMatrix[2] * csy, rawMatrix[3] * csy,
                rawMatrix[4], rawMatrix[5]
            );
        } else {
            scaledMatrix = $getFloat32Array6(csx, 0, 0, csy, 0, 0);
        }
        rawMatrix = scaledMatrix;
    }

    const tMatrix = rawMatrix
        ? Matrix.multiply(matrix, rawMatrix)
        : matrix;

    if (scaledMatrix) {
        $poolFloat32Array6(scaledMatrix);
    }

    // mask set
    const clips: D[]   = $getArray();
    const targets: D[] = $getArray();
    const clipIndexes: Map<number, number>  = $getMap();

    let clipDepth = 0;
    let clipIdx   = 0;
    for (let idx = 0; idx < children.length; ++idx) {

        const instance = children[idx];
        if (!instance) {
            continue;
        }

        if (instance.isMask) {
            continue;
        }

        if (instance.clipDepth) {
            clipIdx   = clips.length;
            clipDepth = instance.clipDepth;
            clips.push(instance);
            continue;
        }

        // fixed logic
        if (!instance.visible) {
            continue;
        }

        // clip end
        if (clipDepth && instance.placeId > clipDepth) {
            clipIdx   = 0;
            clipDepth = 0;
        }

        // clip check on
        if (clipIdx) {
            clipIndexes.set(instance.instanceId, clipIdx);
        }

        targets.push(instance);
    }

    const mouseChildren = display_object_container.mouseChildren && mouse_children;

    // fixed logic
    if (display_object_container.isSprite
        && (display_object_container as unknown as Sprite).hitArea
        && ((display_object_container as unknown as Sprite).hitArea as unknown as Sprite).isSprite
    ) {
        const hitTest = execute(
            (display_object_container as unknown as Sprite).hitArea as unknown as DisplayObjectContainer,
            hit_context, tMatrix, hit_object, mouseChildren
        );

        if (hitTest
            && mouseChildren
            && display_object_container.mouseEnabled
        ) {
            if ((display_object_container as unknown as Sprite).isTimelineEnabled
                ||
                    (display_object_container as unknown as Sprite).buttonMode
                    && (display_object_container as unknown as Sprite).useHandCursor

            ) {
                hit_object.pointer = "pointer";
            }

            if (!hit_object.hit) {
                hit_object.hit = display_object_container;
            }
        }

        return hitTest;
    }

    let hit = false;
    const maskDisplayObject = display_object_container.mask as D;
    if (maskDisplayObject) {
        let hitTest = false;
        switch (true) {

            case maskDisplayObject.isContainerEnabled:
                hitTest = execute(
                    maskDisplayObject as unknown as DisplayObjectContainer,
                    hit_context, tMatrix, hit_object, mouseChildren
                );
                break;

            case maskDisplayObject.isShape:
                hitTest = shapeHitTestUseCase(
                    maskDisplayObject as unknown as Shape,
                    hit_context, tMatrix, hit_object
                );
                break;

            case maskDisplayObject.isText:
                hitTest = textFieldHitTestUseCase(
                    maskDisplayObject as unknown as TextField,
                    hit_context, tMatrix, hit_object
                );
                break;

            case maskDisplayObject.isShapeBatch:
                hitTest = shapeBatchHitTestUseCase(
                    maskDisplayObject as unknown as ShapeBatch,
                    hit_context, tMatrix, hit_object
                );
                break;

            case maskDisplayObject.isVideo:
                hitTest = videoHitTestUseCase(
                    maskDisplayObject as unknown as Video,
                    hit_context, tMatrix, hit_object
                );
                break;

            default:
                break;

        }

        if (!hitTest) {
            return false;
        }
    }

    while (targets.length) {

        const instance = targets.pop();
        if (!instance) {
            continue;
        }

        if (instance.isMask) {
            continue;
        }

        // mask target
        if (clipIndexes.has(instance.instanceId)) {

            const index = clipIndexes.get(instance.instanceId) as number;
            if (!index) {
                continue;
            }

            const clip = clips[index];
            if (!clip) {
                continue;
            }

            let hitTest = false;
            switch (true) {

                case clip.isContainerEnabled:
                    hitTest = execute(
                        clip as unknown as DisplayObjectContainer,
                        hit_context, tMatrix, hit_object, mouseChildren
                    );
                    break;

                case clip.isShape:
                    hitTest = shapeHitTestUseCase(
                        clip as unknown as Shape,
                        hit_context, tMatrix, hit_object
                    );
                    break;

                case clip.isText:
                    hitTest = textFieldHitTestUseCase(
                        clip as unknown as TextField,
                        hit_context, tMatrix, hit_object
                    );
                    break;

                case clip.isShapeBatch:
                    hitTest = shapeBatchHitTestUseCase(
                        clip as unknown as ShapeBatch,
                        hit_context, tMatrix, hit_object
                    );
                    break;

                case clip.isVideo:
                    hitTest = videoHitTestUseCase(
                        clip as unknown as Video,
                        hit_context, tMatrix, hit_object
                    );
                    break;

                default:
                    break;

            }

            if (!hitTest) {
                continue;
            }
        }

        let hitTest = false;
        switch (true) {

            case instance.isContainerEnabled:
                hitTest = execute(
                    instance as unknown as DisplayObjectContainer,
                    hit_context, tMatrix, hit_object, mouseChildren
                );
                break;

            case instance.isShape:
                hitTest = shapeHitTestUseCase(
                    instance as unknown as Shape,
                    hit_context, tMatrix, hit_object
                );
                break;

            case instance.isText:
                hitTest = textFieldHitTestUseCase(
                    instance as unknown as TextField,
                    hit_context, tMatrix, hit_object
                );
                break;

            case instance.isShapeBatch:
                hitTest = shapeBatchHitTestUseCase(
                    instance as unknown as ShapeBatch,
                    hit_context, tMatrix, hit_object
                );
                break;

            case instance.isVideo:
                hitTest = videoHitTestUseCase(
                    instance as unknown as Video,
                    hit_context, tMatrix, hit_object
                );
                break;

            default:
                break;

        }

        if (!hitTest) {
            continue;
        }

        hit = true;
        if (!mouseChildren) {
            break;
        }

        if (!instance.isInteractive) {
            continue;
        }

        if (!(instance as unknown as InteractiveObject).mouseEnabled) {
            continue;
        }

        if (hit_object.pointer === "auto") {

            switch (true) {

                case instance.isText:
                    if ((instance as unknown as TextField).type === "input") {
                        hit_object.pointer = "text";
                    }
                    break;

                case instance.isSprite:
                    if ((instance as unknown as Sprite).isTimelineEnabled
                        ||
                            (instance as unknown as Sprite).buttonMode
                            && (instance as unknown as Sprite).useHandCursor

                    ) {
                        hit_object.pointer = "pointer";
                    }
                    break;

                default:
                    hit_object.pointer = "pointer";
                    break;

            }
        }

        if (!hit_object.hit) {
            hit_object.hit = instance;
        }

        break;
    }

    // pool
    $poolArray(clips);
    $poolArray(targets);
    $poolMap(clipIndexes);

    if (tMatrix !== matrix) {
        Matrix.release(tMatrix);
    }

    return hit;
};
