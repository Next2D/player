import type { Node } from "@next2d/texture-packer";
import { $samples } from "./WebGPUUtil";

/**
 * @description アトラスへ書く絵を描くための、小さな作業面。
 *              描画パスの読み書きと MSAA の解決は、シザーに関わらず描画先の全面に及ぶ。
 *              アトラス (4096 四方) へ直接描くと、図形 1 つの描き直しで数百 MB を読み書きするので、
 *              ここに描いて解決し、描いた範囲だけをアトラスへコピーする。
 *              A small surface where the art of the atlas is drawn. Loading, storing and resolving a
 *              pass cover the whole target regardless of the scissor, so drawing straight into the
 *              4096-square atlas moves hundreds of megabytes for a single shape. The art is drawn and
 *              resolved here, then only the drawn regions are copied to the atlas.
 */
export interface IAtlasTile {
    "size": number;
    "color": GPUTexture;
    "stencil": GPUTexture;
    "resolved": GPUTexture;
    "colorView": GPUTextureView;
    "stencilView": GPUTextureView;
    "resolvedView": GPUTextureView;
}

/**
 * @description 作業面の中で、ノードに割り当てた位置
 *              The position given to a node in the tile
 */
export interface IAtlasSlot {
    "x": number;
    "y": number;
}

interface IAtlasCopy {
    "texture": GPUTexture;
    "slotX": number;
    "slotY": number;
    "x": number;
    "y": number;
    "w": number;
    "h": number;
}

/**
 * @description 作業面の一辺の最小値と、続けて描くために自動で広げる上限。
 *              これより大きいノードには、そのノードが入る大きさを使う
 *              The smallest side of a tile, and the limit when growing it to batch more nodes.
 *              A larger node gets a tile it fits in
 */
const $MIN_SIZE: number = 512;
const $MAX_BATCH_SIZE: number = 2048;

let $tiles: WeakMap<GPUDevice, Map<number, IAtlasTile>> = new WeakMap();
let $created: IAtlasTile[] = [];

const $slot: IAtlasSlot = { "x": 0, "y": 0 };
const $copies: IAtlasCopy[] = [];
let $copyCount: number = 0;

let $batchSize: number = $MIN_SIZE;
let $x: number = 0;
let $y: number = 0;
let $rowHeight: number = 0;
let $openSize: number = 0;

/** 直前のフレームからの、使った高さの割合の最大値と、入りきらずに分けたかどうか */
let $usedRatio: number = 0;
let $overflowed: boolean = false;

/**
 * @description 指定した大きさの作業面を返す (無ければ作る)
 *              Returns the tile of the given size, creating it when there is none
 *
 * @param  {GPUDevice} device
 * @param  {number} size
 * @return {IAtlasTile}
 */
const getTile = (device: GPUDevice, size: number): IAtlasTile =>
{
    let tiles = $tiles.get(device);
    if (!tiles) {
        tiles = new Map();
        $tiles.set(device, tiles);
    }

    const cache = tiles.get(size);
    if (cache) {
        return cache;
    }

    const color = device.createTexture({
        "size": { "width": size, "height": size },
        "format": "rgba8unorm",
        "sampleCount": $samples,
        "usage": GPUTextureUsage.RENDER_ATTACHMENT
    });
    const stencil = device.createTexture({
        "size": { "width": size, "height": size },
        "format": "stencil8",
        "sampleCount": $samples,
        "usage": GPUTextureUsage.RENDER_ATTACHMENT
    });
    const resolved = device.createTexture({
        "size": { "width": size, "height": size },
        "format": "rgba8unorm",
        "usage": GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC
    });

    const tile: IAtlasTile = {
        size,
        color,
        stencil,
        resolved,
        "colorView": color.createView(),
        "stencilView": stencil.createView(),
        "resolvedView": resolved.createView()
    };
    tiles.set(size, tile);
    $created.push(tile);
    return tile;
};

/**
 * @description ノードを描き始められる、空の作業面を選ぶ
 *              Chooses an empty tile in which the node can be drawn
 *
 * @param  {GPUDevice} device
 * @param  {Node} node
 * @param  {number} atlas_size - アトラスの一辺 / Side of the atlas
 * @return {IAtlasTile}
 */
export const $openAtlasTile = (device: GPUDevice, node: Node, atlas_size: number): IAtlasTile =>
{
    let size = $batchSize;
    while (size < node.w + 1 + (node.x & 1) || size < node.h + 1 + (node.y & 1)) {
        size *= 2;
    }
    $openSize = Math.min(size, atlas_size);
    $x = $y = $rowHeight = $copyCount = 0;
    return getTile(device, $openSize);
};

/**
 * @description 開いている作業面に、ノードの場所を割り当てて、アトラスへのコピーを予約する。
 *              右と下の 1px は、隣の絵がにじまないように消去する余白で、一緒にコピーする。
 *              入りきらなければ null を返す
 *              Gives the node a place in the open tile and schedules its copy to the atlas. The extra
 *              pixel to the right and below is the margin cleared against bleeding, copied together.
 *              Returns null when the node does not fit
 *
 * @param  {GPUTexture} texture - コピー先のアトラス / Destination atlas
 * @param  {number} atlas_width
 * @param  {number} atlas_height
 * @param  {Node} node
 * @return {IAtlasSlot | null}
 */
export const $placeAtlasNode = (
    texture: GPUTexture,
    atlas_width: number,
    atlas_height: number,
    node: Node
): IAtlasSlot | null => {

    const w = Math.min(node.w + 1, atlas_width  - node.x);
    const h = Math.min(node.h + 1, atlas_height - node.y);

    // 曲線の縁は 2x2 画素の組ごとに計算されるので、偶数・奇数をアトラスでの位置に揃える。
    // 揃えないと、作業面での並び方によって縁の濃さが変わる
    // Curve edges are evaluated per 2x2 pixel quad, so keep the parity of the position in the atlas.
    // Otherwise the edges would change with the arrangement in the tile
    let x = $x + (($x ^ node.x) & 1);
    let top = $y;
    let rowHeight = $rowHeight;
    if (x + w > $openSize) {
        x = node.x & 1;
        top += rowHeight;
        rowHeight = 0;
    }
    const y = top + ((top ^ node.y) & 1);

    if (x + w > $openSize || y + h > $openSize) {
        $overflowed = true;
        if ($batchSize < $MAX_BATCH_SIZE && Math.max(w, h) <= $MAX_BATCH_SIZE) {
            $batchSize *= 2;
        }
        return null;
    }

    $slot.x = x;
    $slot.y = y;

    $x = x + w;
    $y = top;
    $rowHeight = Math.max(rowHeight, y - top + h);
    $usedRatio = Math.max($usedRatio, ($y + $rowHeight) / $batchSize);

    let copy = $copies[$copyCount];
    if (!copy) {
        copy = $copies[$copyCount] = {
            texture,
            "slotX": 0,
            "slotY": 0,
            "x": 0,
            "y": 0,
            "w": 0,
            "h": 0
        };
    }
    $copyCount++;

    copy.texture = texture;
    copy.slotX = x;
    copy.slotY = y;
    copy.x = node.x;
    copy.y = node.y;
    copy.w = w;
    copy.h = h;

    return $slot;
};

/**
 * @description 描き終えた作業面から、予約した範囲をアトラスへコピーする。描画パスを閉じた後に呼ぶ
 *              Copies the scheduled regions from the finished tile to the atlas. Call after ending the pass
 *
 * @param  {GPUCommandEncoder} encoder
 * @param  {IAtlasTile} tile
 * @return {void}
 */
export const $flushAtlasTile = (encoder: GPUCommandEncoder, tile: IAtlasTile): void =>
{
    for (let idx = 0; idx < $copyCount; ++idx) {
        const copy = $copies[idx];
        if (copy.w <= 0 || copy.h <= 0) {
            continue;
        }
        encoder.copyTextureToTexture(
            { "texture": tile.resolved, "origin": { "x": copy.slotX, "y": copy.slotY } },
            { "texture": copy.texture, "origin": { "x": copy.x, "y": copy.y } },
            { "width": copy.w, "height": copy.h }
        );
    }
    $copyCount = 0;
};

/**
 * @description フレームの終わりに、次のフレームで使う作業面の大きさを決める。
 *              ほとんど使わなかったときだけ 1 段小さくする
 *              Decides the tile size for the next frame at the end of a frame.
 *              It shrinks by one step only when little of the tile was used
 *
 * @return {void}
 */
export const $endAtlasTileFrame = (): void =>
{
    if ($usedRatio && !$overflowed && $usedRatio <= 0.125 && $batchSize > $MIN_SIZE) {
        $batchSize /= 2;
    }
    $usedRatio  = 0;
    $overflowed = false;
};

/**
 * @description 作業面をすべて破棄する
 *              Destroys all the tiles
 *
 * @return {void}
 */
export const $resetAtlasTiles = (): void =>
{
    for (const tile of $created) {
        tile.color.destroy();
        tile.stencil.destroy();
        tile.resolved.destroy();
    }
    $created = [];
    $tiles   = new WeakMap();
    $copies.length = 0;
    $copyCount  = 0;
    $batchSize  = $MIN_SIZE;
    $usedRatio  = 0;
    $overflowed = false;
};
