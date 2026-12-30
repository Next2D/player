import { test, expect } from "@playwright/test";
import { waitForRender } from "./helpers/wait-for-render";
import { readPixel } from "./helpers/read-pixel";

type Point = [number, number, number[]];

const RED    = [255, 0, 0];
const GREEN  = [0, 255, 0];
const BLUE   = [0, 0, 255];
const YELLOW = [255, 255, 0];
const GRAY   = [128, 128, 128];
const HALF   = [127, 127, 127];

// タイルは 100x100 で、左上=赤、右上=緑、左下=青、右下=黄。灰色の上の hardlight は、タイルの色がそのまま出る
const PLACES: Record<string, Point[]> = {
    "left": [[25, 95, GREEN], [25, 145, YELLOW], [75, 95, GRAY], [75, 145, GRAY], [25, 55, GRAY]],
    "top": [[125, 25, BLUE], [175, 25, YELLOW], [125, 75, GRAY], [175, 75, GRAY], [85, 25, GRAY]],
    "corner": [[25, 25, YELLOW], [75, 25, GRAY], [25, 75, GRAY]],
    "rightBottom": [[275, 215, RED], [235, 215, GRAY], [275, 175, GRAY]],
    "rotate90": [[125, 75, RED], [125, 125, GREEN], [75, 75, BLUE], [75, 125, YELLOW], [175, 75, GRAY], [175, 125, GRAY]],
    "rotate45": [[150, 85, RED], [185, 121, GREEN], [115, 121, BLUE], [150, 156, YELLOW], [210, 70, GRAY], [90, 170, GRAY]],
    "flip": [[125, 75, RED], [75, 75, GREEN], [125, 125, BLUE], [75, 125, YELLOW], [175, 75, GRAY], [175, 125, GRAY]],
    "scale": [[50, 100, GREEN], [50, 200, YELLOW], [120, 100, GRAY], [50, 30, GRAY]]
};
const HALF_POINTS: Point[] = [[125, 95, [128, 0, 0]], [175, 95, HALF], [125, 145, HALF], [175, 145, HALF], [75, 95, HALF]];
const COLOR_POINTS: Point[] = [[125, 95, [60, 64, 0]], [175, 145, [60, 64, 0]], [80, 95, [255, 255, 255]]];
const ALPHA_POINTS: Point[] = [[125, 95, [128, 128, 128]], [175, 145, [128, 128, 128]], [80, 95, [255, 255, 255]]];
const halve = (points: Point[]): Point[] => points.map(([x, y, color]) =>
    [x, y, color === GRAY ? color : color.map((value) => value / 2)]);

const SCENES: [string, Point[]][] = [];
for (const kind of ["shape", "bitmap", "filter", "container", "cached", "cab", "cabShape"]) {
    for (const place of Object.keys(PLACES)) {
        SCENES.push([`${kind}-${place}-hardlight`, PLACES[place]]);
    }
    if (kind === "bitmap") {
        continue;
    }
    SCENES.push(
        [`${kind}-color-multiply`, COLOR_POINTS],
        [`${kind}-color-normal`, COLOR_POINTS],
        [`${kind}-alpha-multiply`, ALPHA_POINTS],
        [`${kind}-alpha-normal`, ALPHA_POINTS],
        [`${kind}-half-multiply`, HALF_POINTS]
    );
}
// キャッシュの倍率で拡大する cacheAsBitmap。合成方法によらず同じ位置に出る
for (const blend of ["normal", "hardlight"]) {
    SCENES.push([`cab2-scale-${blend}`, PLACES.scale]);
}
// 消去の直後の描画
const ERASED: Point[] = [[125, 95, RED], [175, 95, GREEN], [125, 145, BLUE], [175, 145, YELLOW], [75, 95, GRAY]];
for (const kind of ["shape", "filter", "bevel", "matrix", "container", "cached", "cab"]) {
    for (const blend of ["normal", "hardlight"]) {
        SCENES.push(
            [`${kind}-erased-${blend}`, ERASED],
            [`${kind}-erased90-${blend}`, PLACES.rotate90],
            [`${kind}-erasedScale-${blend}`, PLACES.scale]
        );
    }
}
// cacheAsBitmap の後から、自身の位置・回転・大きさを変える
for (const kind of ["cab", "cabShape", "cabInFilter"]) {
    for (const blend of kind === "cabInFilter" ? ["normal"] : ["normal", "hardlight"]) {
        SCENES.push([`${kind}-moved-${blend}`, ERASED]);
        for (const place of ["Rotate90", "Rotate45", "Flip", "Scale"]) {
            SCENES.push([`${kind}-moved${place}-${blend}`, PLACES[place[0].toLowerCase() + place.slice(1)]]);
        }
    }
}
const OFFSET: Point[] = [[50, 100, RED], [150, 100, GREEN], [50, 200, BLUE], [150, 200, YELLOW], [250, 100, GRAY], [50, 30, GRAY]];
for (const kind of ["cab2Offset", "cab2OffsetShape"]) {
    for (const blend of ["normal", "hardlight"]) {
        SCENES.push([`${kind}-offset-${blend}`, OFFSET]);
    }
}
// 倍率をかけると画面に入る cacheAsBitmap。大きさは 200x200 (cabHalfShape は 50x50)
const EDGES: Record<string, Point[]> = {
    "edgeLeft": [[25, 70, GREEN], [25, 170, YELLOW], [75, 70, GRAY], [25, 10, GRAY]],
    "edgeTop": [[100, 25, BLUE], [200, 25, YELLOW], [100, 75, GRAY], [25, 25, GRAY]],
    "edgeCorner": [[25, 25, YELLOW], [75, 25, GRAY], [25, 75, GRAY]]
};
for (const kind of ["cab2Shape", "cab2ShapeFilter", "cab2Text", "cab2TextFilter"]) {
    for (const place of Object.keys(EDGES)) {
        const points = kind.startsWith("cab2Text")
            ? EDGES[place].map(([x, y, color]): Point => [x, y, color === GRAY ? GRAY : RED])
            : EDGES[place];
        for (const blend of ["normal", "hardlight"]) {
            SCENES.push([`${kind}-${place}-${blend}`, points]);
        }
    }
}
for (const blend of ["normal", "hardlight"]) {
    SCENES.push([`cabHalfShape-edgeShrink-${blend}`, [[32, 32, RED], [57, 32, GREEN], [32, 57, BLUE], [57, 57, YELLOW], [80, 45, GRAY]]]);
}
// 通常の合成。色変換の有無で描き方が変わる
for (const kind of ["filter", "cached"]) {
    for (const place of ["left", "top", "corner", "rightBottom"]) {
        SCENES.push(
            [`${kind}-${place}-normal`, PLACES[place]],
            [`${kind}-${place}-ct`, halve(PLACES[place])]
        );
    }
}

test.describe("背景を読むブレンドとキャッシュ済みフィルターの位置と色", () => {
    for (const [scene, points] of SCENES) {
        test(scene, async ({ page }) => {
            await page.goto(`/e2e/pages/blendmode/position.html?scene=${scene}`);
            await waitForRender(page);

            const wrong: string[] = [];
            for (const [x, y, expected] of points) {
                const actual = await readPixel(page, x, y, 300);
                if (expected.some((value, index) => Math.abs(value - actual[index]) > 3)) {
                    wrong.push(`(${x},${y}) 期待 ${expected} 実際 ${actual}`);
                }
            }
            expect(wrong).toEqual([]);
        });
    }
});
