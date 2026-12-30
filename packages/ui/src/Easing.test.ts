import { Easing } from "./Easing";
import { describe, expect, it } from "vitest";

describe("Easing.js test", () =>
{
    const names = Object.getOwnPropertyNames(Easing)
        .filter((name) => typeof (Easing as any)[name] === "function" && name !== "prototype");

    it("関数は 31 種類", () =>
    {
        expect(names.length).toBe(31);
    });

    it.each(names)("%s は、開始値から始まり終了値で終わる", (name) =>
    {
        const ease = (Easing as any)[name] as (t: number, b: number, c: number, d: number) => number;
        expect(ease(0, 10, 100, 2)).toBeCloseTo(10, 0);
        expect(ease(2, 10, 100, 2)).toBeCloseTo(110, 0);
    });

    it.each(names.filter((name) => name.startsWith("inOut")))("%s は、中間で半分になり、値が飛ばない", (name) =>
    {
        const ease = (Easing as any)[name] as (t: number, b: number, c: number, d: number) => number;
        expect(ease(1, 0, 1, 2)).toBeCloseTo(0.5, 3);
        for (let idx = 1; idx <= 1000; ++idx) {
            const step = ease(idx / 500, 0, 1, 2) - ease((idx - 1) / 500, 0, 1, 2);
            expect(Math.abs(step)).toBeLessThan(0.05);
        }
    });
});
