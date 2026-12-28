import {
    $MOVE_TO,
    $CURVE_TO,
    $LINE_TO,
    $CUBIC,
    $ARC,
    $FILL_STYLE,
    $STROKE_STYLE,
    $BEGIN_PATH,
    $GRADIENT_FILL,
    $GRADIENT_STROKE,
    $CLOSE_PATH,
    $BITMAP_FILL,
    $BITMAP_STROKE
} from "../GraphicsCommand";

/**
 * @description 向きの判定で、計算の丸めを見逃す幅
 *              Tolerance for rounding when comparing directions
 *
 * @type {number}
 * @const
 */
const EPSILON: number = 1e-6;

/**
 * @description 求めている途中の範囲
 *              The bounds being calculated
 *
 * @type {number}
 * @private
 */
let $xMin: number = 0;
let $yMin: number = 0;
let $xMax: number = 0;
let $yMax: number = 0;

/**
 * @description いま見ている線の、太さの半分とつなぎ目の設定
 *              Half the width and the join settings of the current line
 *
 * @private
 */
let $r: number = 0;
let $joints: string = "round";
let $miterLimit: number = 0;

/**
 * @description いま見ている経路の始点・現在の点・最初と最後の向き (長さ 1)・区間の数
 *              Start point, current point, first and last directions (unit length) and segment count of the current path
 *
 * @private
 */
let $hasPoint: boolean = false;
let $startX: number = 0;
let $startY: number = 0;
let $x: number = 0;
let $y: number = 0;
let $firstX: number = 0;
let $firstY: number = 0;
let $lastX: number = 0;
let $lastY: number = 0;
let $count: number = 0;

/**
 * @description 点を範囲に含める
 *              Includes a point in the bounds
 *
 * @param  {number} x
 * @param  {number} y
 * @return {void}
 * @method
 * @private
 */
const $add = (x: number, y: number): void =>
{
    if (x < $xMin) { $xMin = x }
    if (x > $xMax) { $xMax = x }
    if (y < $yMin) { $yMin = y }
    if (y > $yMax) { $yMax = y }
};

/**
 * @description 点の両側へ、進む向きと直角に太さの半分だけ離れた 2 点を含める
 *              Includes the two points half the width away from a point, at right angles to the direction
 *
 * @param  {number} x
 * @param  {number} y
 * @param  {number} dx
 * @param  {number} dy
 * @return {void}
 * @method
 * @private
 */
const $addSides = (x: number, y: number, dx: number, dy: number): void =>
{
    $add(x - dy * $r, y + dx * $r);
    $add(x + dy * $r, y - dx * $r);
};

/**
 * @description つなぎ目を含める。形は StrokeOutlineJoinService と同じ規則。
 *              bevel は線の両側の点だけで足りるので、何も足さない
 *              Includes a join, following the same rules as StrokeOutlineJoinService.
 *              A bevel adds nothing beyond the sides of the lines
 *
 * @param  {number} x
 * @param  {number} y
 * @param  {number} ax - 入る向き
 * @param  {number} ay
 * @param  {number} bx - 出る向き
 * @param  {number} by
 * @return {void}
 * @method
 * @private
 */
const $addJoin = (
    x: number, y: number,
    ax: number, ay: number,
    bx: number, by: number
): void => {

    if ($joints === "bevel") {
        return ;
    }

    const cross = ax * by - ay * bx;
    const dot   = ax * bx + ay * by;

    // 折れた角の外側の、入る線と出る線の端
    const side = cross < 0 ? $r : -$r;
    const px = -ay * side;
    const py =  ax * side;
    const qx = -by * side;
    const qy =  bx * side;

    if ($joints === "miter") {
        const scale = 1 / (1 + dot);
        if (dot > -1 && 2 * scale <= $miterLimit * $miterLimit) {
            $add(x + (px + qx) * scale, y + (py + qy) * scale);
        }
        return ;
    }

    // 折り返しでは円弧の向きが丸めで決まるので、どちらでも収まるようにする
    if (dot < EPSILON - 1) {
        $add(x - $r, y - $r);
        $add(x + $r, y + $r);
        return ;
    }

    // 円弧が上下左右の端を通るのは、2 つの端で符号が変わるときだけ
    const sumX = px + qx;
    const sumY = py + qy;
    if (py * qy < 0) {
        $add(x + (sumX < 0 ? -$r : $r), y);
    }
    if (px * qx < 0) {
        $add(x, y + (sumY < 0 ? -$r : $r));
    }
};

/**
 * @description 線の端を含める。dx, dy は線の外へ向かう向き
 *              Includes a line cap. dx and dy point away from the line
 *
 * @param  {string} caps
 * @param  {number} x
 * @param  {number} y
 * @param  {number} dx
 * @param  {number} dy
 * @return {void}
 * @method
 * @private
 */
const $addCap = (caps: string, x: number, y: number, dx: number, dy: number): void =>
{
    if (caps === "square") {
        $addSides(x + dx * $r, y + dy * $r, dx, dy);
    } else if (caps === "round") {
        if (dx) {
            $add(x + (dx < 0 ? -$r : $r), y);
        }
        if (dy) {
            $add(x, y + (dy < 0 ? -$r : $r));
        }
    }
};

/**
 * @description 区間を 1 つ加える。out は始点から出る向き、in は終点に入る向き (長さは問わない)
 *              Adds a segment. out is the direction leaving its start, in the one entering its end (any length)
 *
 * @param  {number} out_x
 * @param  {number} out_y
 * @param  {number} in_x
 * @param  {number} in_y
 * @param  {number} x
 * @param  {number} y
 * @return {void}
 * @method
 * @private
 */
const $addSegment = (
    out_x: number, out_y: number,
    in_x: number, in_y: number,
    x: number, y: number
): void => {

    const outLength = Math.sqrt(out_x * out_x + out_y * out_y);
    const inLength  = Math.sqrt(in_x * in_x + in_y * in_y);
    const ox = out_x / outLength;
    const oy = out_y / outLength;
    const ix = in_x / inLength;
    const iy = in_y / inLength;

    if ($count) {
        $addJoin($x, $y, $lastX, $lastY, ox, oy);
    } else {
        $firstX = ox;
        $firstY = oy;
    }

    $addSides($x, $y, ox, oy);
    $addSides(x, y, ix, iy);

    $x = x;
    $y = y;
    $lastX = ix;
    $lastY = iy;
    $count++;
};

/**
 * @description 3 次ベジェ曲線が上下左右へ最もふくらむ所を含める (2 次も 3 次に直して渡す)。
 *              そこでは進む向きが軸と平行なので、線はちょうど太さの半分だけ外へ出る
 *              Includes where a cubic Bezier curve bulges the most along one axis (quadratics are raised to cubics).
 *              The tangent is parallel to the other axis there, so the line extends by exactly half its width
 *
 * @param  {boolean} is_x
 * @param  {number} p0
 * @param  {number} p1
 * @param  {number} p2
 * @param  {number} p3
 * @return {void}
 * @method
 * @private
 */
const $addExtremes = (is_x: boolean, p0: number, p1: number, p2: number, p3: number): void =>
{
    // 傾きが 0 になる t: a * t^2 + b * t + c = 0
    const a = 3 * (p1 - p2) + p3 - p0;
    const b = 2 * (p0 - 2 * p1 + p2);
    const c = p1 - p0;

    let first  = NaN;
    let second = NaN;
    if (Math.abs(a) < EPSILON) {
        first = -c / b;
    } else {
        const root = Math.sqrt(b * b - 4 * a * c);
        first  = (-b + root) / (2 * a);
        second = (-b - root) / (2 * a);
    }

    for (let idx = 0; idx < 2; ++idx) {
        const t = idx ? second : first;
        if (!(t > 0 && t < 1)) {
            continue;
        }
        const s = 1 - t;
        const value = s * s * s * p0 + 3 * s * s * t * p1 + 3 * s * t * t * p2 + t * t * t * p3;
        if (is_x) {
            if (value - $r < $xMin) { $xMin = value - $r }
            if (value + $r > $xMax) { $xMax = value + $r }
        } else {
            if (value - $r < $yMin) { $yMin = value - $r }
            if (value + $r > $yMax) { $yMax = value + $r }
        }
    }
};

/**
 * @description 急に曲がる曲線を細かく調べる数。描画側が曲線を分ける細かさの上限と同じ
 *              Number of samples for tightly bending curves, the same as the finest split of the renderer
 *
 * @type {number}
 * @const
 */
const SAMPLE_COUNT: number = 64;

/**
 * @description 線の太さの半分より急に曲がる所では、ふくらみの頂点や両端でない所が最も外へ出ることがあるので、
 *              曲線に沿って線の両側の点を調べて含める。どこも緩やかだと分かる曲線では何もしない
 *              Where a curve bends more tightly than half the width, the outermost point can be neither an extreme
 *              nor an end, so both sides are sampled along the curve. Does nothing when every bend is known to be gentle
 *
 * @param  {number} x0
 * @param  {number} y0
 * @param  {number} x1
 * @param  {number} y1
 * @param  {number} x2
 * @param  {number} y2
 * @param  {number} x3
 * @param  {number} y3
 * @return {void}
 * @method
 * @private
 */
const $addTightBends = (
    x0: number, y0: number,
    x1: number, y1: number,
    x2: number, y2: number,
    x3: number, y3: number
): void => {

    const ax = x1 - x0;
    const ay = y1 - y0;
    const bx = x2 - x1;
    const by = y2 - y1;
    const cx = x3 - x2;
    const cy = y3 - y2;

    // 進む速さの下限 (両端を結ぶ向きの成分) と、向きの変わる速さの上限から、曲がりの半径の下限が分かる
    // 半径 >= (3 * speed)^2 / (6 * bend) が太さの半分以上なら緩やか
    const dx = x3 - x0;
    const dy = y3 - y0;
    const speed = Math.min(ax * dx + ay * dy, bx * dx + by * dy, cx * dx + cy * dy)
        / Math.sqrt(dx * dx + dy * dy);
    const bend = Math.sqrt(Math.max(
        (bx - ax) * (bx - ax) + (by - ay) * (by - ay),
        (cx - bx) * (cx - bx) + (cy - by) * (cy - by)
    ));
    if (speed > 0 && 1.5 * speed * speed >= bend * $r) {
        return ;
    }

    for (let idx = 1; idx < SAMPLE_COUNT; ++idx) {
        const t = idx / SAMPLE_COUNT;
        const s = 1 - t;
        const tx = s * s * ax + 2 * s * t * bx + t * t * cx;
        const ty = s * s * ay + 2 * s * t * by + t * t * cy;
        const length = Math.sqrt(tx * tx + ty * ty);
        if (length) {
            $addSides(
                s * s * s * x0 + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * x3,
                s * s * s * y0 + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * y3,
                tx / length, ty / length
            );
        }
    }
};

/**
 * @description 現在の点から 3 次ベジェ曲線を加える
 *              Adds a cubic Bezier curve from the current point
 *
 * @param  {number} x1
 * @param  {number} y1
 * @param  {number} x2
 * @param  {number} y2
 * @param  {number} x3
 * @param  {number} y3
 * @return {void}
 * @method
 * @private
 */
const $addCubic = (
    x1: number, y1: number,
    x2: number, y2: number,
    x3: number, y3: number
): void => {

    const x0 = $x;
    const y0 = $y;
    if (x0 === x3 && y0 === y3) {
        return ;
    }

    $addExtremes(true, x0, x1, x2, x3);
    $addExtremes(false, y0, y1, y2, y3);
    $addTightBends(x0, y0, x1, y1, x2, y2, x3, y3);

    // 制御点が端と重なるときは、次の点で向きを決める
    const outFirst = x1 !== x0 || y1 !== y0;
    const outNext  = x2 !== x0 || y2 !== y0;
    const inLast   = x2 !== x3 || y2 !== y3;
    const inPrev   = x1 !== x3 || y1 !== y3;
    $addSegment(
        (outFirst ? x1 : outNext ? x2 : x3) - x0,
        (outFirst ? y1 : outNext ? y2 : y3) - y0,
        x3 - (inLast ? x2 : inPrev ? x1 : x0),
        y3 - (inLast ? y2 : inPrev ? y1 : y0),
        x3, y3
    );
};

/**
 * @description 経路を終え、閉じていればつなぎ目を、開いていれば両端を含める
 *              Ends the path, including the join when it is closed or both caps when it is open
 *
 * @param  {string} caps
 * @return {void}
 * @method
 * @private
 */
const $endPath = (caps: string): void =>
{
    if ($count) {
        // 閉じているかの判定は StrokeOutlineGenerateUseCase と同じ
        if (Math.abs($startX - $x) < 0.0001 && Math.abs($startY - $y) < 0.0001) {
            $addJoin($startX, $startY, $lastX, $lastY, $firstX, $firstY);
        } else {
            $addCap(caps, $startX, $startY, -$firstX, -$firstY);
            $addCap(caps, $x, $y, $lastX, $lastY);
        }
    }
    $hasPoint = false;
    $count = 0;
};

/**
 * @description 新しい点から経路を始める
 *              Starts a path from a new point
 *
 * @param  {number} x
 * @param  {number} y
 * @return {void}
 * @method
 * @private
 */
const $startPath = (x: number, y: number): void =>
{
    $hasPoint = true;
    $startX = $x = x;
    $startY = $y = y;
    $count  = 0;
};

/**
 * @description 描画命令の一部を、1 本の線の経路としてたどる
 *              Follows part of the drawing commands as the path of one line
 *
 * @param  {any[]} commands
 * @param  {number} index
 * @param  {number} end
 * @param  {number} width
 * @param  {string} caps
 * @param  {string} joints
 * @param  {number} miter_limit
 * @return {void}
 * @method
 * @private
 */
const $addPath = (
    commands: any[],
    index: number,
    end: number,
    width: number,
    caps: string,
    joints: string,
    miter_limit: number
): void => {

    $r = Math.abs(width) / 2;
    if (!($r > 0)) {
        return ;
    }
    $joints     = joints;
    $miterLimit = miter_limit;
    $hasPoint   = false;
    $count      = 0;

    while (index < end) {
        switch (commands[index++]) {

            case $MOVE_TO:
                {
                    const x = commands[index++];
                    const y = commands[index++];
                    // 今の点と同じ所への移動では、経路は途切れない (描画側と同じ)
                    if (!$hasPoint || x !== $x || y !== $y) {
                        $endPath(caps);
                        $startPath(x, y);
                    }
                }
                break;

            case $LINE_TO:
                {
                    const x = commands[index++];
                    const y = commands[index++];
                    if (!$hasPoint) {
                        $startPath(x, y);
                    } else if (x !== $x || y !== $y) {
                        $addSegment(x - $x, y - $y, x - $x, y - $y, x, y);
                    }
                }
                break;

            case $CURVE_TO:
                {
                    const cx = commands[index++];
                    const cy = commands[index++];
                    const x  = commands[index++];
                    const y  = commands[index++];
                    if (!$hasPoint) {
                        $startPath(0, 0);
                    }
                    $addCubic(
                        $x + (cx - $x) * 2 / 3, $y + (cy - $y) * 2 / 3,
                        x + (cx - x) * 2 / 3, y + (cy - y) * 2 / 3,
                        x, y
                    );
                }
                break;

            case $CUBIC:
                if (!$hasPoint) {
                    $startPath(0, 0);
                }
                $addCubic(
                    commands[index], commands[index + 1],
                    commands[index + 2], commands[index + 3],
                    commands[index + 4], commands[index + 5]
                );
                index += 6;
                break;

            case $ARC:
                {
                    const x = commands[index++];
                    const y = commands[index++];
                    const radius = Math.abs(commands[index++]) + $r;
                    $add(x - radius, y - radius);
                    $add(x + radius, y + radius);
                    // 円は、直前の MOVE_TO で右端から始まり、右端で終わる
                    if ($hasPoint) {
                        $firstX = $lastX = 0;
                        $firstY = $lastY = 1;
                        $count++;
                    }
                }
                break;

            case $CLOSE_PATH:
                if ($hasPoint && ($x !== $startX || $y !== $startY)) {
                    $addSegment($startX - $x, $startY - $y, $startX - $x, $startY - $y, $startX, $startY);
                }
                break;

            default:
                break;

        }
    }

    $endPath(caps);
};

/**
 * @description 描画命令から、線が実際に塗られる範囲 (つなぎ目、端、曲線のふくらみを含む) を求めます。
 *              図形の xMin などはつなぎ目のはみ出しを含まず、その値を変えると Shape の width なども
 *              変わるので、描画に使う範囲だけをここで別に求めます。
 *              Calculates the area strokes actually paint, including joins, caps and the bulge of curves.
 *              xMin and the others leave out what joins add, and changing them would change the width of
 *              a Shape, so the area used for rendering is calculated separately here.
 *
 * @param  {any[] | null} recodes - 確定した描画命令
 * @param  {any[] | null} lines - 描きかけの線の経路
 * @param  {number} line_width - 描きかけの線のスタイル
 * @param  {string} caps
 * @param  {string} joints
 * @param  {number} miter_limit
 * @param  {Float64Array} out - xMin, yMin, xMax, yMax。線が無ければ xMin > xMax になる
 * @return {Float64Array}
 * @method
 * @protected
 */
export const execute = (
    recodes: any[] | null,
    lines: any[] | null,
    line_width: number,
    caps: string,
    joints: string,
    miter_limit: number,
    out: Float64Array
): Float64Array => {

    $xMin = $yMin = Number.MAX_VALUE;
    $xMax = $yMax = -Number.MAX_VALUE;

    if (recodes) {
        // 線のスタイルは経路の後ろにあるので、スタイルまで来てから経路をたどる
        let pathStart = 0;
        for (let idx = 0; idx < recodes.length;) {

            const type = recodes[idx++];
            switch (type) {

                case $BEGIN_PATH:
                    pathStart = idx;
                    break;

                case $MOVE_TO:
                case $LINE_TO:
                    idx += 2;
                    break;

                case $CURVE_TO:
                case $FILL_STYLE:
                case $BITMAP_FILL:
                    idx += 4;
                    break;

                case $CUBIC:
                case $GRADIENT_FILL:
                    idx += 6;
                    break;

                case $ARC:
                    idx += 3;
                    break;

                case $STROKE_STYLE:
                case $GRADIENT_STROKE:
                case $BITMAP_STROKE:
                    $addPath(
                        recodes, pathStart, idx - 1,
                        recodes[idx], recodes[idx + 1], recodes[idx + 2], recodes[idx + 3]
                    );
                    idx += type === $GRADIENT_STROKE ? 10 : 8;
                    break;

                default:
                    break;

            }
        }
    }

    if (lines) {
        $addPath(lines, 0, lines.length, line_width, caps, joints, miter_limit);
    }

    out[0] = $xMin;
    out[1] = $yMin;
    out[2] = $xMax;
    out[3] = $yMax;
    return out;
};
