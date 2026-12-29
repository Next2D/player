/**
 * @description ビットマップ塗り用頂点シェーダー（ワールド座標出力付き）
 *              Bitmap fill vertex shader with world position output
 *
 * @type {string}
 * @constant
 */
export const BitmapFillVertex = /* wgsl */`
override yFlipSign: f32 = 1.0;

struct VertexInput {
    @location(0) position: vec2<f32>,
    @location(1) bezier: vec2<f32>,
}

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) bezier: vec2<f32>,
    @location(1) color: vec4<f32>,
    @location(2) worldPos: vec2<f32>,
}

struct BitmapUniforms {
    bitmapMatrix: mat3x3<f32>,
    width: f32,
    height: f32,
    repeat: f32,
    hasPatternPosition: f32,
    color: vec4<f32>,
    contextMatrix0: vec4<f32>,
    contextMatrix1: vec4<f32>,
    contextMatrix2: vec4<f32>,
}

@group(0) @binding(0) var<uniform> bitmap: BitmapUniforms;

@vertex
fn main(input: VertexInput) -> VertexOutput {
    var output: VertexOutput;
    let matrix = mat3x3<f32>(bitmap.contextMatrix0.xyz, bitmap.contextMatrix1.xyz, bitmap.contextMatrix2.xyz);
    let transformedPos = matrix * vec3<f32>(input.position, 1.0);
    let clipX = transformedPos.x * 2.0 - 1.0;
    let clipY = (transformedPos.y * 2.0 - 1.0) * yFlipSign;
    output.position = vec4<f32>(clipX, clipY, 0.0, 1.0);
    let hasPatternPosition = bitmap.hasPatternPosition > 0.5;
    output.bezier = select(input.bezier, vec2<f32>(0.5, 0.5), hasPatternPosition);
    output.color = bitmap.color;
    output.worldPos = select(input.position, input.bezier, hasPatternPosition);
    return output;
}
`;
