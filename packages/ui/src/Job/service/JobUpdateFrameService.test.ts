import { execute } from "./JobUpdateFrameService";
import { Job } from "../../Job";
import { describe, expect, it, vi } from "vitest";

describe("JobUpdateFrameService.js test", () =>
{
    it("execute test case1", () =>
    {
        const MockJob = vi.fn(function(this: any) {
            this.stopFlag = true;
        }) as any;

        const job = new MockJob();
        expect(execute(job, 0)).toBe(-1);
    });

    it("execute test case2", () =>
    {
        const MockJob = vi.fn(function(this: any) {
            this.stopFlag = false;
            this.entries = null;
        }) as any;

        const job = new MockJob();
        expect(execute(job, 0)).toBe(-1);
    });

    it("execute clamps a timestamp earlier than startTime to 0", () =>
    {
        // outQuint と同じ式。経過時間がマイナスだと値が大きく外れる
        const outQuint = (t: number, b: number, c: number, d: number): number =>
        {
            t /= d;
            return (--t * t * t * t * t + 1) * c + b;
        };

        const target = { "scaleY": 1 };
        const job = new Job(target, { "scaleY": 1 }, { "scaleY": 4 }, 0, 0.005, outQuint);
        job.entries = [{ "name": "scaleY", "value": 1 }];
        job.startTime = 1000;

        // フレームの開始時刻が startTime より 10ms 前
        const timerId = execute(job, 990);
        cancelAnimationFrame(timerId);

        expect(job.currentTime).toBe(0);
        expect(target.scaleY).toBe(1);
    });
});