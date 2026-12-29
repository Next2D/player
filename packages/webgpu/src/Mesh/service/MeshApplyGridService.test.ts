import { describe, it, expect } from "vitest";
import { execute } from "./MeshApplyGridService";

/** 60x40 の図形を横 2 倍・縦 2 倍にし、(12, 12, 36, 16) で 9 分割したデータ */
const createGrid = (): Float32Array => new Float32Array([
    2, 0, 0, 2, 0, 0,
    1, 0, 0, 1, 0, 0,
    0, 0, 120, 80,
    12 / 60, 12 / 40, 12 / 120, 12 / 80,
    48 / 60, 28 / 40, 108 / 120, 68 / 80,
    0, 0, 0, 0
]);

const createMatrix = (): Float32Array => new Float32Array([2, 0, 0, 0, 2, 0, 0, 0, 1]);

/** 頂点を動かした後、シェーダーと同じく行列を掛けて、描く位置を求める */
const project = (buffer: Float32Array, matrix: Float32Array): number[][] =>
{
    const points = [];
    for (let idx = 0; idx < buffer.length; idx += 4) {
        points.push([
            matrix[0] * buffer[idx] + matrix[3] * buffer[idx + 1] + matrix[6],
            matrix[1] * buffer[idx] + matrix[4] * buffer[idx + 1] + matrix[7]
        ]);
    }
    return points;
};

const expectPoints = (actual: number[][], expected: number[][]): void =>
{
    expect(actual.length).toBe(expected.length);
    actual.forEach((point, idx) => {
        expect(point[0]).toBeCloseTo(expected[idx][0], 3);
        expect(point[1]).toBeCloseTo(expected[idx][1], 3);
    });
};

describe("MeshApplyGridService", () =>
{
    const vertices = [
        0, 0, 0, 0,
        8, 4, 0.5, 0,
        30, 20, 1, 1,
        52, 36, 0.5, 0.5,
        60, 40, 0.5, 0.5
    ];

    it("四隅は等倍のまま、間だけを引き伸ばす", () =>
    {
        const buffer = new Float32Array(vertices);
        execute(buffer, 5, createGrid(), createMatrix());

        expectPoints(project(buffer, createMatrix()), [[0, 0], [8, 4], [60, 40], [112, 76], [120, 80]]);
        expect([buffer[2], buffer[3], buffer[10], buffer[11]]).toEqual([0, 0, 1, 1]);
    });

    it("描く位置のずれが、行列の移動と二重にかからない", () =>
    {
        const grid = createGrid();
        grid.set([10, 20, 100, 200], 24);
        const matrix = createMatrix();
        matrix[6] = 110;
        matrix[7] = 220;
        const buffer = new Float32Array(vertices);
        execute(buffer, 5, grid, matrix);

        expectPoints(project(buffer, matrix), [[110, 220], [118, 224], [170, 260], [222, 296], [230, 300]]);
    });

    it("pattern には、動かした後の位置と動かす前の位置を書く", () =>
    {
        const buffer = new Float32Array(vertices);
        const pattern = new Float32Array(buffer.length);
        execute(buffer, 5, createGrid(), createMatrix(), pattern);

        for (let idx = 0; idx < buffer.length; idx += 4) {
            expect([...pattern.slice(idx, idx + 4)]).toEqual([
                buffer[idx], buffer[idx + 1], vertices[idx], vertices[idx + 1]
            ]);
        }
    });

    it("pattern に同じ配列を渡しても、同じ結果になる", () =>
    {
        const buffer = new Float32Array(vertices);
        const pattern = new Float32Array(buffer.length);
        execute(buffer, 5, createGrid(), createMatrix(), pattern);

        const same = new Float32Array(vertices);
        execute(same, 5, createGrid(), createMatrix(), same);
        expect([...same]).toEqual([...pattern]);
    });

    it("つぶれた行列では何もしない", () =>
    {
        const buffer = new Float32Array(vertices);
        execute(buffer, 5, createGrid(), new Float32Array(9));
        expect([...buffer]).toEqual([...new Float32Array(vertices)]);
    });

    it("vertex_count より後ろは書き換えない", () =>
    {
        const buffer = new Float32Array(vertices);
        execute(buffer, 2, createGrid(), createMatrix());
        expect([...buffer.slice(8)]).toEqual([...new Float32Array(vertices).slice(8)]);
    });
});
