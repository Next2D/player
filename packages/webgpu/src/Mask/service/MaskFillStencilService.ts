import type { BufferManager } from "../../BufferManager";
import type { PipelineManager } from "../../Shader/PipelineManager";

/**
 * @description フルスクリーン矩形の頂点データ（4 floats/vertex: position + bezier）
 *              Full-screen rectangle vertex data (4 floats/vertex: position + bezier)
 *
 * @type {Float32Array}
 * @constant
 */
const $rectVertices = new Float32Array([
    // Triangle 1
    -1, -1, 0.5, 0.5,
    1, -1, 0.5, 0.5,
    -1, 1, 0.5, 0.5,
    // Triangle 2
    -1, 1, 0.5, 0.5,
    1, -1, 0.5, 0.5,
    1, 1, 0.5, 0.5
]);

/**
 * @description FillUniformsデータ: 恒等行列と白色（NDC座標なので変換不要）
 *              FillUniforms data: identity matrix + white color (no transform needed for NDC coordinates)
 *
 * @type {Float32Array}
 * @constant
 */
const $uniformData16 = new Float32Array([
    1, 1, 1, 1,    // color: white
    0.5, 0, 0, 0,  // matrix0: (0.5, 0, 0, pad) → identity-like for NDC passthrough
    0, 0.5, 0, 0,  // matrix1: (0, 0.5, 0, pad)
    0.5, 0.5, 1, 0 // matrix2: (0.5, 0.5, 1, pad)
]);

/**
 * @description 全画面の矩形を描いて、指定したパイプラインの範囲のステンシルビットを書き換える
 *              Draw a full-screen rectangle to rewrite the stencil bits covered by the pipeline
 *
 * @param  {GPUDevice} device - GPUデバイス / GPU device
 * @param  {GPURenderPassEncoder} render_pass_encoder - レンダーパスエンコーダ / Render pass encoder
 * @param  {BufferManager} buffer_manager - バッファマネージャ / Buffer manager
 * @param  {PipelineManager} pipeline_manager - パイプラインマネージャ / Pipeline manager
 * @param  {string} pipeline_name - パイプライン名 / Pipeline name
 * @param  {number} reference - ステンシルの参照値 / Stencil reference value
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    device: GPUDevice,
    render_pass_encoder: GPURenderPassEncoder,
    buffer_manager: BufferManager,
    pipeline_manager: PipelineManager,
    pipeline_name: string,
    reference: number
): void => {

    const pipeline = pipeline_manager.getPipeline(pipeline_name);
    const layout   = pipeline_manager.getBindGroupLayout("fill_dynamic");
    if (!pipeline || !layout) {
        return;
    }

    const vertexBuffer  = buffer_manager.acquireVertexBuffer($rectVertices.byteLength, $rectVertices);
    const uniformOffset = buffer_manager.dynamicUniform.allocate($uniformData16);
    const bindGroup = device.createBindGroup({
        "layout": layout,
        "entries": [{
            "binding": 0,
            "resource": {
                "buffer": buffer_manager.dynamicUniform.getBuffer(),
                "size": 256
            }
        }]
    });

    render_pass_encoder.setPipeline(pipeline);
    render_pass_encoder.setStencilReference(reference);
    render_pass_encoder.setVertexBuffer(0, vertexBuffer);
    render_pass_encoder.setBindGroup(0, bindGroup, [uniformOffset]);
    render_pass_encoder.draw(6, 1, 0, 0);
};
