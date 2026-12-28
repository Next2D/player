/**
 * @description 経路。x, y, 曲線の制御点かどうか、の 3 要素の繰り返し
 *              A path: repeated triples of x, y and whether the point is a curve control point
 */
export type IPath = Array<number | boolean>;
