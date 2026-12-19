import type { IEntriesObject } from "../../interface/IEntriesObject";
import type { Job } from "../../Job";
import { execute as jobUpdatePropertyService } from "./JobUpdatePropertyService";
import { JobEvent } from "@next2d/events";

/**
 * @description 繰り返しのアップデート処理関数
 *              Update process function
 *
 * @param  {Job} job
 * @param  {number} timestamp
 * @return {array}
 * @method
 * @private
 */
export const execute = (job: Job, timestamp: number): number =>
{
    if (job.stopFlag || !job.entries) {
        return -1;
    }

    // update current time
    // requestAnimationFrame の時刻はフレームの開始時刻なので、開始時に記録した performance.now() より
    // 前になることがある。マイナスの経過時間をイージングに渡すと値が大きく外れるため 0 で止める
    // The rAF timestamp is the frame start time and can be earlier than the performance.now()
    // recorded at boot. A negative elapsed time makes easing overshoot wildly, so clamp it at 0.
    job.currentTime = Math.max(0, (timestamp - job.startTime) / 1000);

    // update property
    jobUpdatePropertyService(
        job, job.target,
        job.from, job.to,
        job.entries as IEntriesObject[]
    );

    // update event
    if (job.hasEventListener(JobEvent.UPDATE)) {
        job.dispatchEvent(new JobEvent(JobEvent.UPDATE));
    }

    // complete logic
    if (job.currentTime >= job.duration) {

        // complete event
        if (job.hasEventListener(JobEvent.COMPLETE)) {
            job.dispatchEvent(new JobEvent(JobEvent.COMPLETE));
        }

        // next job
        if (job.nextJob) {
            job.nextJob.start();
        }

        return -1;
    }

    return requestAnimationFrame((timestamp: number): void =>
    {
        execute(job, timestamp);
    });
};