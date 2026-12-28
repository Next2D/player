import {
    $clipBounds,
    $clipLevels,
    $pushMaskState,
    $popMaskState,
    $resetMaskState,
    $isMaskDrawing,
    $setMaskDrawing
} from "./Mask";
import { beforeEach, describe, expect, it } from "vitest";

describe("Mask.js test", () =>
{
    beforeEach(() => { $resetMaskState() });

    it("レイヤーの中でマスクを使って消しても、外側のマスクの値が戻る", () =>
    {
        const outer = new Float32Array([1, 2, 3, 4]);
        $clipBounds.set(1, outer);
        $clipLevels.set(1, 3);

        $pushMaskState();
        expect($clipBounds.size).toBe(0);
        $clipBounds.set(1, new Float32Array(4));
        $clipLevels.set(1, 9);
        $clipBounds.clear();
        $popMaskState();

        expect($clipBounds.get(1)).toBe(outer);
        expect($clipLevels.get(1)).toBe(3);
    });

    it("$resetMaskState は、預けた値も含めてすべて消す", () =>
    {
        $clipBounds.set(1, new Float32Array(4));
        $pushMaskState();
        $setMaskDrawing(true);
        $resetMaskState();
        $popMaskState();
        expect($clipBounds.size).toBe(0);
        expect($isMaskDrawing()).toBe(false);
    });
});
