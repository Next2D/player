import { describe, expect, it, vi } from "vitest";
import { Graphics } from "../../Graphics";
import { ShapeBatch } from "../../ShapeBatch";
import { execute } from "./ShapeBatchHitTestUseCase";

describe("ShapeBatchHitTestUseCase.js test", () =>
{
    const identity = new Float32Array([1, 0, 0, 1, 0, 0]);

    // 描画命令の再生だけを受け、isPointInPath は常に当たりを返す
    // Accepts the replayed commands; isPointInPath always reports a hit
    const makeContext = () => {
        const context = {
            "beginPath": vi.fn(),
            "closePath": vi.fn(),
            "moveTo": vi.fn(),
            "lineTo": vi.fn(),
            "quadraticCurveTo": vi.fn(),
            "bezierCurveTo": vi.fn(),
            "arc": vi.fn(),
            "setTransform": vi.fn(),
            "isPointInPath": vi.fn(() => true)
        };
        return context;
    };

    const makeBatch = (): ShapeBatch => {
        const batch = new ShapeBatch();
        const graphics = new Graphics();
        graphics.beginFill(0xff0000).drawRect(0, 0, 10, 10).endFill();
        const source = batch.addSource(graphics, 4);
        batch.addInstance(source);
        const second = batch.addInstance(source);
        batch.setMatrix(second, 2, 0, 0, 2, 100, 0);
        return batch;
    };

    it("misses outside every image without replaying commands", () =>
    {
        const batch = makeBatch();
        const context = makeContext();
        const hit = execute(batch, context as unknown as CanvasRenderingContext2D, identity, { "x": 50, "y": 5, "pointer": "", "hit": null } as any);
        expect(hit).toBe(false);
        expect(context.isPointInPath).not.toHaveBeenCalled();
    });

    it("tests the image under the point with its own matrix", () =>
    {
        const batch = makeBatch();
        batch.x = 10;
        const context = makeContext();
        const hit = execute(batch, context as unknown as CanvasRenderingContext2D, identity, { "x": 125, "y": 15, "pointer": "", "hit": null } as any);
        expect(hit).toBe(true);
        expect(context.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 110, 0);
    });

    it("ignores hidden images", () =>
    {
        const batch = makeBatch();
        batch.setVisible(1, false);
        const context = makeContext();
        const hit = execute(batch, context as unknown as CanvasRenderingContext2D, identity, { "x": 105, "y": 5, "pointer": "", "hit": null } as any);
        expect(hit).toBe(false);
    });
});
