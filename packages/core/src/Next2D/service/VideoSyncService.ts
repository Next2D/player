import type { DisplayObject, DisplayObjectContainer } from "@next2d/display";
import type { Video } from "@next2d/media";

/**
 * @description 動画の絵を描けるようになるのを待つフレーム数の上限。透明な動画などでは、待っても描けたと判定できない
 *              Maximum number of frames to wait for a drawable picture. A fully transparent one never counts as drawn
 *
 * @type {number}
 * @private
 */
const $MAX_WAIT_FRAMES: number = 10;

/**
 * @description 動画の絵を実際に描けるまで待ちます。移動が終わった直後でも、最初の描画が空になるブラウザがあります。
 *              Waits until the picture can really be drawn. In some browsers the first draw stays empty
 *              even right after seeking has finished.
 *
 * @param  {HTMLVideoElement} element
 * @return {Promise<void>}
 * @method
 * @private
 */
const waitDrawable = async (element: HTMLVideoElement): Promise<void> =>
{
    const context = new OffscreenCanvas(8, 8).getContext("2d", { "willReadFrequently": true });
    if (!context) {
        return ;
    }

    for (let count = 0; count < $MAX_WAIT_FRAMES; ++count) {

        context.drawImage(element, 0, 0, 8, 8);
        const data = context.getImageData(0, 0, 8, 8).data;
        for (let idx = 3; idx < data.length; idx += 4) {
            if (data[idx]) {
                return ;
            }
        }

        await new Promise<void>((resolve): void =>
        {
            requestAnimationFrame((): void => resolve());
        });
    }
};

/**
 * @description 動画の先頭の絵を描けるようにします。止まっている動画では、利用者が再生したわけではないので、
 *              play や pause などのイベントを届けないよう、video 要素を直接動かします。
 *              Makes the first picture of the video drawable. For a paused video the element is driven directly,
 *              so that no play or pause events are dispatched for something the user did not ask for.
 *
 * @param  {Video} video
 * @return {Promise<void>}
 * @method
 * @private
 */
const videoPrepare = async (video: Video): Promise<void> =>
{
    const element = video.$videoElement;
    if (!element) {
        return ;
    }

    if (video.paused) {
        video.ended = false;
        const muted = video.muted;
        video.muted = true;
        try {
            await element.play();
            // 待つ間に利用者が再生を始めていたら、次の確認で止める
            // If the user started playback while waiting, it is stopped below
            if (video.paused) {
                element.pause();
            }
        } finally {
            video.muted = muted;
        }
    }

    if (!video.paused) {
        video.pause();
    }

    await new Promise<void>((resolve): void =>
    {
        const wait = (): void =>
        {
            if (video.loaded) {
                resolve();
            } else {
                requestAnimationFrame(wait);
            }
        };
        requestAnimationFrame(wait);
    });

    // 途中で止まっていた動画は位置が変わるので、イベントで知らせる
    // The position of a video stopped midway really changes, so tell it by the event
    if (video.currentTime) {
        video.seek(0);
    } else {
        element.currentTime = 0;
    }

    // 先頭へ移り終わるまでは描ける絵が無く、取り込んだ画像が空になる
    // There is no picture to draw until seeking finishes, which would leave the captured image empty
    if (element.seeking) {
        await new Promise<void>((resolve): void =>
        {
            const done = (): void =>
            {
                element.removeEventListener("seeked", done);
                element.removeEventListener("error", done);
                element.removeEventListener("emptied", done);
                resolve();
            };
            element.addEventListener("seeked", done);
            element.addEventListener("error", done);
            // 読み直されると移動は取りやめになり、seeked は届かない
            // Seeking is abandoned when the video is loaded again, and seeked never arrives
            element.addEventListener("emptied", done);
        });
    }

    await waitDrawable(element);
};

/**
 * @description DisplayObject の子要素に Video が含まれている場合、ロードが完了するまで待機します。
 *              If the child element of DisplayObject contains Video, wait until the loading is complete.
 *
 * @param  {DisplayObject} display_object
 * @return {Promise<void>}
 * @method
 * @protected
 */
export const execute = async <D extends DisplayObject> (display_object: D): Promise<void> =>
{
    switch (true) {

        case display_object.isVideo:
            await videoPrepare(display_object as unknown as Video);
            break;

        case display_object.isContainerEnabled:
            {
                const children = (display_object as unknown as DisplayObjectContainer).children;
                for (let idx = 0; idx < children.length; ++idx) {

                    const displayObject = children[idx];
                    if (!displayObject) {
                        continue;
                    }

                    if (!displayObject.isVideo
                        && !displayObject.isContainerEnabled
                    ) {
                        continue;
                    }

                    await execute(displayObject);
                }
            }
            break;

        default:
            break;

    }
};