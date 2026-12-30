import type { IAnimationToolDataZlib } from "../../interface/IAnimationToolDataZlib";
import { execute } from "./LoaderUnzipService";
import { $unzipWorker } from "../worker/UnzipWorker";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../worker/UnzipWorker", () => ({
    "$unzipWorker": { "postMessage": vi.fn(), "onmessage": null, "onerror": null }
}));

describe("LoaderUnzipService.js test", () =>
{
    const worker = $unzipWorker as any;
    const object = { "type": "zlib", "buffer": [1, 2, 3] } as unknown as IAnimationToolDataZlib;
    const ids = (): number[] => worker.postMessage.mock.calls.map((call: any[]) => call[0].id);

    beforeEach(() =>
    {
        worker.postMessage.mockClear();
    });

    it("同時に依頼しても、返る順番に関係なく、それぞれに自分の結果が届く", async () =>
    {
        const first  = execute(object);
        const second = execute(object);
        const [a, b] = ids();
        expect(a).not.toBe(b);
        expect(Array.from(worker.postMessage.mock.calls[0][0].buffer)).toEqual([1, 2, 3]);

        worker.onmessage({ "data": { "id": b, "data": "second" } });
        worker.onmessage({ "data": { "id": a, "data": "first" } });
        expect(await Promise.all([first, second])).toEqual(["first", "second"]);
    });

    it("解凍に失敗した依頼だけが失敗する", async () =>
    {
        const first  = execute(object);
        const second = execute(object);
        const [a, b] = ids();
        worker.onmessage({ "data": { "id": a, "error": "broken" } });
        worker.onmessage({ "data": { "id": b, "data": "second" } });
        await expect(first).rejects.toThrow("broken");
        expect(await second).toBe("second");
    });

    it("worker 自体が失敗したら、待っている全てが失敗する", async () =>
    {
        const results = Promise.allSettled([execute(object), execute(object)]);
        worker.onerror({ "message": "worker error" });
        expect((await results).map((result) => result.status)).toEqual(["rejected", "rejected"]);
    });
});
