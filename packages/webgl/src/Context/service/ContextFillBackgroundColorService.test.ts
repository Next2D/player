import { execute } from "./ContextFillBackgroundColorService";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() =>
{
    const calls: unknown[][] = [];
    return {
        calls,
        "gl": {
            "COLOR": 0x1800,
            "COLOR_BUFFER_BIT": 0x4000,
            "STENCIL_BUFFER_BIT": 0x0400,
            "clearBufferfv": undefined as unknown,
            "clear": (mask: number): void => { calls.push(["clear", mask]) },
            "clearColor": (...rgba: number[]): void => { calls.push(["clearColor", ...rgba]) }
        }
    };
});

vi.mock("../../WebGLUtil.ts", async (importOriginal) =>
{
    const mod = await importOriginal<typeof import("../../WebGLUtil.ts")>();
    return { ...mod, "$gl": mocks.gl };
});

describe("ContextFillBackgroundColorService.js method test", () =>
{
    beforeEach(() =>
    {
        mocks.calls.length = 0;
    });

    it("test case - clears the color with clearBufferfv and the stencil with clear", () =>
    {
        mocks.gl.clearBufferfv = (buffer: number, index: number, values: Float32Array): void =>
        {
            mocks.calls.push(["clearBufferfv", buffer, index, ...values]);
        };
        execute(1, 0.5, 0.25, 0.75);
        expect(mocks.calls).toEqual([
            ["clearBufferfv", 0x1800, 0, 1, 0.5, 0.25, 0.75],
            ["clear", 0x0400]
        ]);
    });

    it("test case - a runtime without clearBufferfv uses clearColor and clear", () =>
    {
        mocks.gl.clearBufferfv = undefined;
        execute(1, 0.5, 0.25, 0.75);
        expect(mocks.calls).toEqual([
            ["clearColor", 1, 0.5, 0.25, 0.75],
            ["clear", 0x4400],
            ["clearColor", 0, 0, 0, 0]
        ]);
    });
});
