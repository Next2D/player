import type { PipelineManager } from "../../Shader/PipelineManager";
import type { INativeStencilFillPass } from "../../NativeStencilFill";
import {
    $nativeStencilFill,
    $detectNativeStencilFill
} from "../../NativeStencilFill";

/**
 * @description ステンシル書き込みとフィル描画を2パスで実行する
 *              Executes two-pass stencil write and fill rendering
 * @param {GPURenderPassEncoder} render_pass_encoder レンダーパスエンコーダ / Render pass encoder
 * @param {PipelineManager} pipeline_manager パイプラインマネージャ / Pipeline manager
 * @param {GPUBuffer} vertex_buffer 頂点バッファ / Vertex buffer
 * @param {number} vertex_count 頂点数 / Vertex count
 * @param {GPUBindGroup} bind_group バインドグループ / Bind group
 * @param {number} uniform_offset ユニフォームオフセット / Uniform offset
 * @param {string} target 描画先 ("atlas" または "main") / Render target ("atlas" or "main")
 * @return {void}
 */
export const execute = (
    render_pass_encoder: GPURenderPassEncoder,
    pipeline_manager: PipelineManager,
    vertex_buffer: GPUBuffer,
    vertex_count: number,
    bind_group: GPUBindGroup,
    uniform_offset: number,
    target: "atlas" | "main"
): void => {
    // === Pass 1: ステンシル書き込み（両面を1回で処理） ===
    const stencilWritePipeline = pipeline_manager.getPipeline(target === "main" ? "stencil_write_main" : "stencil_write_atlas");

    // 実行環境が持つ場合は、2 回の描画を 1 回の呼び出しで行う (結果は下の手順と同じ)
    if ($nativeStencilFill === 0) {
        $detectNativeStencilFill(render_pass_encoder);
    }
    if ($nativeStencilFill === 1 && stencilWritePipeline) {
        const nativeFillPipeline = pipeline_manager.getPipeline(target === "main" ? "stencil_fill_main" : "stencil_fill_atlas");
        if (nativeFillPipeline) {
            (render_pass_encoder as unknown as INativeStencilFillPass).__next2dStencilFill(
                stencilWritePipeline, nativeFillPipeline,
                vertex_buffer, bind_group, uniform_offset, vertex_count
            );
            return;
        }
    }

    if (stencilWritePipeline) {
        render_pass_encoder.setPipeline(stencilWritePipeline);
        render_pass_encoder.setStencilReference(0);
        render_pass_encoder.setVertexBuffer(0, vertex_buffer);
        render_pass_encoder.setBindGroup(0, bind_group, [uniform_offset]);
        render_pass_encoder.draw(vertex_count, 1, 0, 0);
    }

    // === Pass 2: ステンシルフィル（色描画） ===
    const fillPipeline = pipeline_manager.getPipeline(target === "main" ? "stencil_fill_main" : "stencil_fill_atlas");
    if (fillPipeline) {
        render_pass_encoder.setPipeline(fillPipeline);
        render_pass_encoder.setStencilReference(0);
        render_pass_encoder.setBindGroup(0, bind_group, [uniform_offset]);
        render_pass_encoder.draw(vertex_count, 1, 0, 0);
    }
};
