import { beforeEach, describe, expect, it } from "vitest";
import { renderQueue } from "./RenderQueue";
import {
    $appendInstances,
    $beginInstanceRecording,
    $breakInstanceRecording,
    $canRestartInstanceRecording,
    $cancelInstanceRecording,
    $endInstanceRecording,
    $isInstanceRecording
} from "./InstanceRecorder";

describe("InstanceRecorder.js test", () =>
{
    beforeEach(() =>
    {
        renderQueue.offset = 0;
        $cancelInstanceRecording();
    });

    it("始めてから追加した分だけを返す", () =>
    {
        renderQueue.push2(1, 2);
        $beginInstanceRecording();
        expect($isInstanceRecording()).toBe(true);
        renderQueue.push2(3, 4);
        expect(Array.from($endInstanceRecording()!)).toEqual([3, 4]);
        expect($isInstanceRecording()).toBe(false);
    });

    it("何も追加しなければ、空のデータを返す", () =>
    {
        $beginInstanceRecording();
        expect($endInstanceRecording()).toHaveLength(0);
    });

    it("途中で描き出されたら null を返し、始め直すこともできない", () =>
    {
        $beginInstanceRecording();
        $breakInstanceRecording();
        expect($canRestartInstanceRecording()).toBe(false);
        renderQueue.push2(3, 4);
        expect($endInstanceRecording()).toBeNull();
    });

    it("まだ何も追加していないときだけ、始め直せる", () =>
    {
        expect($canRestartInstanceRecording()).toBe(false);
        $beginInstanceRecording();
        expect($canRestartInstanceRecording()).toBe(true);
        renderQueue.push1(1);
        expect($canRestartInstanceRecording()).toBe(false);
    });

    it("やめたあとは、データを返さない", () =>
    {
        $beginInstanceRecording();
        $cancelInstanceRecording();
        expect($endInstanceRecording()).toBeNull();
    });

    it("データを足りない配列にも追加でき、返したデータは後の変更の影響を受けない", () =>
    {
        $beginInstanceRecording();
        renderQueue.push2(5, 6);
        const data = $endInstanceRecording()!;
        renderQueue.offset = 0;
        renderQueue.push2(0, 0);
        const large = new Float32Array(renderQueue.buffer.length + 10).fill(7);
        $appendInstances(large);
        $appendInstances(data);
        expect(renderQueue.offset).toBe(large.length + 4);
        expect(Array.from(renderQueue.buffer.subarray(large.length, large.length + 4))).toEqual([7, 7, 5, 6]);
    });
});
