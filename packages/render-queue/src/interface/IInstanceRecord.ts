/**
 * @description 使い回すインスタンスのデータと、描くときに必要な設定
 *              Instance data to reuse, with the settings needed to draw it
 */
export interface IInstanceRecord {
    "data": Float32Array;
    "count": number;
    "blendMode": string;
    "atlasIndex": number;
    "viewportWidth": number;
    "viewportHeight": number;
}
