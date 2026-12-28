import type { IPath } from "../../interface/IPath";
import { strokeOutlineGenerateUseCase, strokeOutlinePixelScaleService } from "@next2d/render-queue";
import { $context } from "../../WebGPUUtil";

/**
 * @description 線の外周を、塗りと同じ形の経路にして返却
 *              Returns the outlines of the strokes as paths in the format of the fill
 *
 * @param  {IPath[]} vertices - パス頂点配列 / Array of path vertices
 * @param  {number} thickness - 線の太さ（フル値、内部で/2される） / Full line thickness (halved internally)
 * @return {IPath[]} 塗りフォーマットのパス配列 / Array of fill-format paths
 * @method
 * @protected
 */
export const execute = (vertices: IPath[], thickness: number): IPath[] =>
{
    const halfThickness = thickness / 2;
    const pixelScale    = strokeOutlinePixelScaleService($context.$matrix);

    const fillVertices: IPath[] = [];
    for (let idx = 0; idx < vertices.length; ++idx) {
        const outlines = strokeOutlineGenerateUseCase(
            vertices[idx], halfThickness, pixelScale,
            $context.joints, $context.caps, $context.miterLimit
        );
        for (let i = 0; i < outlines.length; ++i) {
            fillVertices.push(outlines[i]);
        }
    }

    return fillVertices;
};
