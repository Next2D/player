import {
    $context,
    $getArray
} from "../../RendererUtil";

/**
 * @type {number}
 * @private
 */
const MOVE_TO: number = 0;

/**
 * @type {number}
 * @private
 */
const CURVE_TO: number = 1;

/**
 * @type {number}
 * @private
 */
const LINE_TO: number = 2;

/**
 * @type {number}
 * @private
 */
const CUBIC: number = 3;

/**
 * @type {number}
 * @private
 */
const ARC: number = 4;

/**
 * @type {number}
 * @private
 */
const FILL_STYLE: number = 5;

/**
 * @type {number}
 * @private
 */
const STROKE_STYLE: number = 6;

/**
 * @type {number}
 * @private
 */
const END_FILL: number = 7;

/**
 * @type {number}
 * @private
 */
const END_STROKE: number = 8;

/**
 * @type {number}
 * @private
 */
const BEGIN_PATH: number = 9;

/**
 * @type {number}
 * @private
 */
const GRADIENT_FILL: number = 10;

/**
 * @type {number}
 * @private
 */
const GRADIENT_STROKE: number = 11;

/**
 * @type {number}
 * @private
 */
const CLOSE_PATH: number = 12;

/**
 * @type {number}
 * @private
 */
const BITMAP_FILL: number = 13;

/**
 * @type {number}
 * @private
 */
const BITMAP_STROKE: number = 14;

/**
 * @description Shapeのグラフィックコマンドを実行します。
 *              Execute the graphic commands of Shape.
 *
 * @param  {Float32Array} commands
 * @param  {boolean} [is_clip=false]
 * @return {void}
 * @method
 * @protected
 */
export const execute = (
    commands: Float32Array,
    is_clip: boolean = false
): void => {

    // 実行環境が経路の実装を提供していれば (WebGL のみ)、経路の命令の並びをまとめて渡す
    let pathCommands: boolean = "pathCommands" in $context;

    let index = 0;
    while (commands.length > index) {

        if (pathCommands) {
            const code = commands[index];
            if (code === MOVE_TO || code === LINE_TO || code === CURVE_TO
                || code === CUBIC || code === ARC || code === CLOSE_PATH
            ) {
                const next = ($context as unknown as {
                    "pathCommands": (commands: Float32Array, index: number) => number
                }).pathCommands(commands, index);
                if (next > index) {
                    index = next;
                    continue;
                }
                // この図形では使えない: 以降は 1 つずつ処理する
                pathCommands = false;
            }
        }

        switch (commands[index++]) {

            case BEGIN_PATH:
                $context.beginPath();
                break;

            case MOVE_TO:
                $context.moveTo(commands[index++], commands[index++]);
                break;

            case LINE_TO:
                $context.lineTo(commands[index++], commands[index++]);
                break;

            case CURVE_TO:
                $context.quadraticCurveTo(
                    commands[index++], commands[index++],
                    commands[index++], commands[index++]
                );
                break;

            case FILL_STYLE:
                if (is_clip) {
                    index += 4;
                    break;
                }

                $context.fillStyle(
                    commands[index++] / 255, commands[index++] / 255,
                    commands[index++] / 255, commands[index++] / 255
                );
                break;

            case END_FILL:
                $context.fill();
                break;

            case STROKE_STYLE:
                if (is_clip) {
                    index += 8;
                    break;
                }

                $context.thickness  = commands[index++];
                $context.caps       = commands[index++];
                $context.joints     = commands[index++];
                $context.miterLimit = commands[index++];
                $context.strokeStyle(
                    commands[index++] / 255, commands[index++] / 255,
                    commands[index++] / 255, commands[index++] / 255
                );

                break;

            case END_STROKE:
                if (is_clip) {
                    break;
                }

                $context.stroke();
                break;

            case CLOSE_PATH:
                $context.closePath();
                break;

            case ARC:
                $context.arc(commands[index++], commands[index++], commands[index++]);
                break;

            case CUBIC:
                $context.bezierCurveTo(
                    commands[index++], commands[index++],
                    commands[index++], commands[index++],
                    commands[index++], commands[index++]
                );
                break;

            case GRADIENT_FILL:
                {
                    if (is_clip) {
                        index += 1;
                        const length = commands[index++];
                        index += length * 5;
                        index += 9;
                        $context.fill();
                        break;
                    }

                    const type = commands[index++];

                    const stops = $getArray();
                    const length = commands[index++];
                    for (let idx = 0; idx < length; ++idx) {
                        stops.push(
                            commands[index++], // ratio
                            commands[index++], // red
                            commands[index++], // green
                            commands[index++], // blue
                            commands[index++]  // alpha
                        );
                    }

                    const matrix = commands.subarray(index, index + 6);
                    index += 6;

                    const spread = commands[index++];
                    const interpolation = commands[index++];
                    const focal = commands[index++];

                    $context.gradientFill(
                        type, stops, matrix,
                        spread, interpolation, focal
                    );
                }
                break;

            case BITMAP_FILL:
                {
                    if (is_clip) {
                        index += 2;
                        const length = commands[index++];
                        index += length;
                        index += 8;
                        $context.fill();
                        break;
                    }

                    const width  = commands[index++];
                    const height = commands[index++];

                    const length = commands[index++];
                    const buffer = new Uint8Array(
                        commands.subarray(index, index + length)
                    );
                    index += length;

                    const matrix = commands.subarray(index, index + 6);
                    index += 6;

                    $context.bitmapFill(
                        buffer, matrix, width, height,
                        Boolean(commands[index++]),
                        Boolean(commands[index++])
                    );
                }
                break;

            case GRADIENT_STROKE:
                {
                    if (is_clip) {
                        // 線はマスクの形に含めない (END_STROKE と同じ)。長さは色の数で変わる
                        // Lines are not part of a mask, the same as END_STROKE. The length depends on the stops
                        index += 5; // thickness, caps, joints, miterLimit, type
                        const length = commands[index++];
                        index += length * 5;
                        index += 9; // matrix, spread, interpolation, focal
                        break;
                    }

                    $context.thickness  = commands[index++];
                    $context.caps       = commands[index++];
                    $context.joints     = commands[index++];
                    $context.miterLimit = commands[index++];

                    const type = commands[index++];

                    const stops = $getArray();
                    const length = commands[index++];
                    for (let idx = 0; idx < length; ++idx) {
                        stops.push(
                            commands[index++], // ratio
                            commands[index++], // red
                            commands[index++], // green
                            commands[index++], // blue
                            commands[index++]  // alpha
                        );
                    }

                    const matrix = commands.subarray(index, index + 6);
                    index += 6;

                    const spread = commands[index++];
                    const interpolation = commands[index++];
                    const focal = commands[index++];

                    $context.gradientStroke(
                        type, stops, matrix,
                        spread, interpolation, focal
                    );
                }
                break;

            case BITMAP_STROKE:
                {
                    if (is_clip) {
                        // 線はマスクの形に含めない (END_STROKE と同じ)
                        // Lines are not part of a mask, the same as END_STROKE
                        index += 6;
                        const length = commands[index++];
                        index += length;
                        index += 8;
                        break;
                    }

                    $context.thickness  = commands[index++];
                    $context.caps       = commands[index++];
                    $context.joints     = commands[index++];
                    $context.miterLimit = commands[index++];

                    const width  = commands[index++];
                    const height = commands[index++];

                    const length = commands[index++];
                    const buffer = new Uint8Array(
                        commands.subarray(index, index + length)
                    );
                    index += length;

                    const matrix = commands.subarray(index, index + 6);
                    index += 6;

                    $context.bitmapStroke(
                        buffer, matrix, width, height,
                        Boolean(commands[index++]),
                        Boolean(commands[index++])
                    );
                }
                break;

        }
    }
};