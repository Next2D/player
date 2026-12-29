import type { Shape } from "../../Shape";
import type { ShapeBatch } from "../../ShapeBatch";
import type { Video } from "@next2d/media";
import type { TextField } from "@next2d/text";
import type { DisplayObject } from "../../DisplayObject";
import type { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { Matrix } from "@next2d/geom";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { execute as shapeCalcBoundsMatrixUseCase } from "../../Shape/usecase/ShapeCalcBoundsMatrixUseCase";
import { execute as shapeBatchCalcBoundsMatrixUseCase } from "../../ShapeBatch/usecase/ShapeBatchCalcBoundsMatrixUseCase";
import { execute as shapeBatchHasBoundsService } from "../../ShapeBatch/service/ShapeBatchHasBoundsService";
import { execute as videoCalcBoundsMatrixUseCase } from "../../Video/usecase/VideoCalcBoundsMatrixUseCase";
import { execute as textFieldCalcBoundsMatrixUseCase } from "../../TextField/usecase/TextFieldCalcBoundsMatrixUseCase";
import {
    $getBoundsArray,
    $poolBoundsArray,
    $getFloat32Array6,
    $poolFloat32Array6
} from "../../DisplayObjectUtil";

/**
 * @description Shape の範囲の受け取り先。受け取った直後に 4 値を読むので、入れ子で呼ばれても混ざらない
 *              Receives the bounds of a Shape. All four values are read right away, so nested calls never mix them
 *
 * @type {Float32Array}
 * @private
 */
const $shapeBounds: Float32Array = new Float32Array(4);

/**
 * @description DisplayObjectContainerのバウンディングボックスを計算
 *              Calculate the bounding box of the DisplayObjectContainer
 *
 * @param  {DisplayObjectContainer} display_object_container
 * @param  {Float32Array | null} [matrix=null]
 * @param  {boolean} [is_render=false] true なら、線のはみ出しを含む描画用の範囲を使う
 *                                     / true uses the render bounds, including what strokes add outside
 * @return {Float32Array}
 * @method
 * @protected
 */
export const execute = <C extends DisplayObjectContainer>(
    display_object_container: C,
    matrix: Float32Array | null = null,
    is_render: boolean = false
): Float32Array => {

    const children = display_object_container.children;
    if (!children.length) {
        return $getBoundsArray(0, 0, 0, 0);
    }

    let rawMatrix = displayObjectGetRawMatrixUseCase(display_object_container);

    // cacheAsBitmap倍率をrawMatrixに適用（ShapeCalcBoundsMatrixUseCaseと同様）
    const cacheMatrix = display_object_container.cacheAsBitmap;
    let scaledMatrix: Float32Array | null = null;
    if (cacheMatrix) {
        const m = cacheMatrix.rawData;
        const csx = Math.sqrt(m[0] * m[0] + m[1] * m[1]);
        const csy = Math.sqrt(m[2] * m[2] + m[3] * m[3]);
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

    // 親の行列と掛け合わせた行列は、この呼び出しの中でだけ使う (最後にプールへ返す)
    const multiplied: Float32Array | null = rawMatrix && matrix
        ? Matrix.multiply(matrix, rawMatrix)
        : null;

    const tMatrix = multiplied || rawMatrix || matrix;

    const no = Number.MAX_VALUE;
    let xMin = no;
    let xMax = -no;
    let yMin = no;
    let yMax = -no;
    for (let idx = 0; idx < children.length; idx++) {

        const child = children[idx] as DisplayObject;
        if (!child.visible) {
            continue;
        }

        if (child.isShape) {
            shapeCalcBoundsMatrixUseCase(child as Shape, tMatrix, is_render, $shapeBounds);
            xMin = Math.min(xMin, $shapeBounds[0]);
            yMin = Math.min(yMin, $shapeBounds[1]);
            xMax = Math.max(xMax, $shapeBounds[2]);
            yMax = Math.max(yMax, $shapeBounds[3]);
            continue;
        }

        let bounds: Float32Array;
        if (child.isContainerEnabled) {
            bounds = execute(child as DisplayObjectContainer, tMatrix, is_render);
        } else if (child.isText) {
            bounds = textFieldCalcBoundsMatrixUseCase(child as TextField, tMatrix);
        } else if (child.isVideo) {
            bounds = videoCalcBoundsMatrixUseCase(child as Video, tMatrix);
        } else if (child.isShapeBatch) {
            if (!shapeBatchHasBoundsService(child as ShapeBatch)) {
                continue;
            }
            bounds = shapeBatchCalcBoundsMatrixUseCase(child as ShapeBatch, tMatrix, true, is_render);
        } else {
            continue;
        }

        xMin = Math.min(xMin, bounds[0]);
        yMin = Math.min(yMin, bounds[1]);
        xMax = Math.max(xMax, bounds[2]);
        yMax = Math.max(yMax, bounds[3]);

        $poolBoundsArray(bounds);
    }

    if (multiplied) {
        Matrix.release(multiplied);
    }

    if (scaledMatrix) {
        $poolFloat32Array6(scaledMatrix);
    }

    return $getBoundsArray(xMin, yMin, xMax, yMax);
};