import { execute } from "./DisplayObjectIsRasterScaleDriftedService";
import { describe, expect, it } from "vitest";

const node = (scaleX: number, scaleY: number): any => ({ scaleX, scaleY });

describe("DisplayObjectIsRasterScaleDriftedService.js test", () =>
{
    it("倍率が同じなら、差は無い", () =>
    {
        expect(execute(node(0.5, 2), 1000, 1000, 0.5, 2)).toBe(false);
    });

    it("計算の誤差くらいの差は、無いものとして扱う", () =>
    {
        expect(execute(node(1, 1), 1000, 1000, 1.0000001, 0.9999999)).toBe(false);
    });

    it("どちらかの軸で、見て分かる差があれば true", () =>
    {
        expect(execute(node(0.4951, 1), 1000, 10, 0.5049, 1)).toBe(true);
        expect(execute(node(1, 0.4951), 10, 1000, 1, 0.5049)).toBe(true);
    });

    it("倍率の差が同じでも、小さなものは大きさがほとんど変わらないので false", () =>
    {
        expect(execute(node(0.4951, 0.4951), 6, 6, 0.5049, 0.5049)).toBe(false);
    });
});
