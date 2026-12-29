import type { IInstanceRecord } from "@next2d/render-queue";

/**
 * @description 入れ物の番号ごとに覚えた、インスタンスのデータ。使い回せないものは record が null
 *              Instance data kept for each container id. record is null when it cannot be reused
 */
interface IInstanceRecordEntry {
    "record": IInstanceRecord | null;
    "frame": number;
}

const $entries: Map<number, IInstanceRecordEntry> = new Map();
let $frame: number = 0;

/**
 * @description 覚えたものを返し、このフレームで使った印を付ける。まだ無ければ undefined を返す
 *              Returns the entry, marking it used in this frame, or undefined when there is none
 *
 * @param  {number} id
 * @return {IInstanceRecord | null | undefined}
 */
export const $getInstanceRecord = (id: number): IInstanceRecord | null | undefined =>
{
    const entry = $entries.get(id);
    if (!entry) {
        return undefined;
    }
    entry.frame = $frame;
    return entry.record;
};

/**
 * @param  {number} id
 * @param  {IInstanceRecord | null} record
 * @return {void}
 */
export const $setInstanceRecord = (id: number, record: IInstanceRecord | null): void =>
{
    $entries.set(id, { record, "frame": $frame });
};

/**
 * @description フレームを描き終えたときに呼び、そのフレームで使わなかったものを捨てる
 *              Called at the end of a frame to drop what was not used in it
 *
 * @return {void}
 */
export const $endInstanceRecordFrame = (): void =>
{
    for (const [id, entry] of $entries) {
        if (entry.frame !== $frame) {
            $entries.delete(id);
        }
    }
    ++$frame;
};

/**
 * @description すべて捨てる。アトラスの領域を作り直すときと、描画に失敗したときに呼ぶ
 *              Drops everything. Called when the atlas areas are rebuilt and when drawing failed
 *
 * @return {void}
 */
export const $clearInstanceRecords = (): void =>
{
    $entries.clear();
};
