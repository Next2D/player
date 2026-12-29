import type { Shape } from "../../Shape";
import type { ShapeBatch } from "../../ShapeBatch";
import type { Video } from "@next2d/media";
import type { TextField } from "@next2d/text";
import type { DisplayObject } from "../../DisplayObject";
import type { DisplayObjectContainer } from "../../DisplayObjectContainer";
import { Matrix } from "@next2d/geom";
import { execute as displayObjectGetRawMatrixUseCase } from "../../DisplayObject/usecase/DisplayObjectGetRawMatrixUseCase";
import { execute as shapeCalcBoundsMatrixUseCase } from "../../Shape/usecase/ShapeCalcBoundsMatrixUseCase";
import { execute as shapeCalcLayerBoundsUseCase } from "../../Shape/usecase/ShapeCalcLayerBoundsUseCase";
import { execute as shapeBatchCalcBoundsMatrixUseCase } from "../../ShapeBatch/usecase/ShapeBatchCalcBoundsMatrixUseCase";
import { execute as shapeBatchHasBoundsService } from "../../ShapeBatch/service/ShapeBatchHasBoundsService";
import { execute as videoCalcLayerBoundsUseCase } from "../../Video/usecase/VideoCalcLayerBoundsUseCase";
import { execute as textFieldCalcLayerBoundsUseCase } from "../../TextField/usecase/TextFieldCalcLayerBoundsUseCase";
import {
    $getBoundsArray,
    $poolBoundsArray
} from "../../DisplayObjectUtil";

/**
 * @description フィルターの無い Shape の範囲の受け取り先。受け取った直後に 4 値を読む
 *              Receives the bounds of a Shape without filters. All four values are read right away
 *
 * @type {Float32Array}
 * @private
 */
const $shapeBounds: Float32Array = new Float32Array(4);

/**
 * @description DisplayObjectContainerのレイヤー境界を取得します。
 *              子孫のフィルター適用後のboundsを考慮した境界を返却します。
 *              Get the layer bounds of DisplayObjectContainer.
 *              Returns bounds considering filter-expanded bounds of descendants.
 *
 * @param  {DisplayObjectContainer} display_object_container
 * @param  {Float32Array | null} matrix
 * @param  {boolean} [use_own_matrix=true] false なら、自身の変換を含めない / false leaves out its own transform
 * @return {Float32Array}
 * @method
 * @public
 */
export const execute = <P extends DisplayObjectContainer> (
    display_object_container: P,
    matrix: Float32Array | null = null,
    use_own_matrix: boolean = true
): Float32Array => {

    const children = display_object_container.children;
    if (!children.length) {
        return $getBoundsArray(0, 0, 0, 0);
    }

    const rawMatrix = use_own_matrix
        ? displayObjectGetRawMatrixUseCase(display_object_container)
        : null;
    const tMatrix = rawMatrix
        ? matrix
            ? Matrix.multiply(matrix, rawMatrix)
            : rawMatrix
        : matrix;

    const no = Number.MAX_VALUE;
    let xMin = no;
    let xMax = -no;
    let yMin = no;
    let yMax = -no;

    for (let idx = 0; idx < children.length; idx++) {

        const child = children[idx] as DisplayObject;
        if (!child || !child.visible) {
            continue;
        }

        // フィルターが無ければ、広がる分が無いので描画用の範囲と同じ
        // Without filters nothing is added, so this equals the render bounds
        if (child.isShape && !child.filters) {
            shapeCalcBoundsMatrixUseCase(child as Shape, tMatrix, true, $shapeBounds);
            xMin = Math.min(xMin, $shapeBounds[0]);
            yMin = Math.min(yMin, $shapeBounds[1]);
            xMax = Math.max(xMax, $shapeBounds[2]);
            yMax = Math.max(yMax, $shapeBounds[3]);
            continue;
        }

        let bounds: Float32Array | null = null;
        switch (true) {

            case child.isContainerEnabled:
                bounds = execute(child as DisplayObjectContainer, tMatrix);
                break;

            case child.isShape:
                bounds = shapeCalcLayerBoundsUseCase(child as Shape, tMatrix);
                break;

            case child.isText:
                bounds = textFieldCalcLayerBoundsUseCase(child as TextField, tMatrix);
                break;

            case child.isVideo:
                bounds = videoCalcLayerBoundsUseCase(child as Video, tMatrix);
                break;

            case child.isShapeBatch:
                if (shapeBatchHasBoundsService(child as ShapeBatch)) {
                    bounds = shapeBatchCalcBoundsMatrixUseCase(child as ShapeBatch, tMatrix, true, true);
                }
                break;

        }

        if (!bounds) {
            continue;
        }

        xMin = Math.min(xMin, bounds[0]);
        yMin = Math.min(yMin, bounds[1]);
        xMax = Math.max(xMax, bounds[2]);
        yMax = Math.max(yMax, bounds[3]);

        $poolBoundsArray(bounds);
    }

    return $getBoundsArray(xMin, yMin, xMax, yMax);
};
