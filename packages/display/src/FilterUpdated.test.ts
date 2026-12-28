import type { DisplayObject } from "./DisplayObject";
import { Shape } from "./Shape";
import { BlurFilter } from "@next2d/filters";
import { renderQueue } from "@next2d/render-queue";
import { $getFilterUpdated, $prepareFilterBuffers, $pushFilterBuffers } from "./DisplayObjectUtil";
import { beforeEach, describe, expect, it } from "vitest";

const send = (owner: DisplayObject): boolean =>
{
    const filters = owner.filters!;
    $prepareFilterBuffers(filters, new Float32Array(4), owner);
    const updated = $getFilterUpdated();
    $pushFilterBuffers(filters, owner);
    return updated;
};

describe("フィルターの更新の判定", () =>
{
    beforeEach(() => { renderQueue.offset = 0 });

    it("初回と値を変えたときだけ更新になる", () =>
    {
        const shape  = new Shape();
        const filter = new BlurFilter(4, 4);
        shape.filters = [filter];
        expect([send(shape), send(shape)]).toEqual([true, false]);
        filter.blurX = 8;
        expect([send(shape), send(shape)]).toEqual([true, false]);
    });

    it("共有しているフィルターの変更は、すべての表示物に伝わる", () =>
    {
        const filter = new BlurFilter(4, 4);
        const shapes = [new Shape(), new Shape()];
        shapes.forEach((shape) => { shape.filters = [filter] });
        expect(shapes.map(send)).toEqual([true, true]);
        expect(shapes.map(send)).toEqual([false, false]);
        filter.blurX = 8;
        expect(shapes.map(send)).toEqual([true, true]);
    });

    it("使用済みのフィルターへの付け替え、追加、削除は更新になる", () =>
    {
        const a = new BlurFilter(4, 4);
        const b = new BlurFilter(8, 8);
        const other = new Shape();
        other.filters = [a, b];
        send(other);

        const shape = new Shape();
        for (const filters of [[a], [b], [b, a], [b]]) {
            shape.filters = filters;
            expect([send(shape), send(shape)]).toEqual([true, false]);
        }
    });
});
