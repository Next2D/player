import type { IAnimationToolData } from "../../interface/IAnimationToolData";
import type { IAnimationToolDataZlib } from "../../interface/IAnimationToolDataZlib";
import { $unzipWorker } from "../worker/UnzipWorker";

/**
 * @description 結果を待っている依頼。worker は 1 つを共有するので、番号で依頼と結果を結び付ける
 *              Requests waiting for a result. The worker is shared, so an id ties each result to its request
 *
 * @private
 * @constant
 * @type {Map}
 */
const pendings: Map<number, {
    "resolve": (data: IAnimationToolData) => void;
    "reject": (error: Error) => void;
}> = new Map();

/**
 * @private
 * @type {number}
 */
let requestId: number = 0;

$unzipWorker.onmessage = (event: MessageEvent): void =>
{
    const { id, data, error } = event.data;

    const pending = pendings.get(id);
    if (!pending) {
        return ;
    }
    pendings.delete(id);

    if (error) {
        pending.reject(new Error(error));
    } else {
        pending.resolve(data as IAnimationToolData);
    }
};

// worker 自体の失敗では、どの依頼の結果も届かないので、待っている全てを失敗にする
// When the worker itself fails no result will arrive, so every waiting request fails
$unzipWorker.onerror = (event: ErrorEvent): void =>
{
    const error = new Error(event.message);
    for (const pending of pendings.values()) {
        pending.reject(error);
    }
    pendings.clear();
};

/**
 * @description zlib圧縮されたJSONを、workerで解凍して返します。同時に何件でも依頼できます。
 *              Decompresses zlib-compressed JSON in the worker. Any number of requests can run at once.
 *
 * @param  {object} object
 * @return {Promise}
 * @method
 * @protected
 */
export const execute = (object: IAnimationToolDataZlib): Promise<IAnimationToolData> =>
{
    return new Promise((resolve, reject): void =>
    {
        const buffer = new Uint8Array(object.buffer);
        const id = ++requestId;
        pendings.set(id, { resolve, reject });
        $unzipWorker.postMessage({ id, buffer }, [buffer.buffer]);
    });
};
