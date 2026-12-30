import { Loader } from "../../Loader";
import { $headerStringToArray } from "../../DisplayObjectUtil";
import { execute as loaderLoadJsonUseCase } from "./LoaderLoadJsonUseCase";
import {
    ProgressEvent as Next2DProgressEvent,
    IOErrorEvent,
    HTTPStatusEvent
} from "@next2d/events";

/**
 * @description 外部JSONのローディング完了イベントの実行関数
 *              Execution function for external JSON loading completion event
 *
 * @param  {Loader} loader
 * @param  {ProgressEvent} event
 * @return {Promise}
 * @method
 * @public
 */
export const execute = async (loader: Loader, event: ProgressEvent): Promise<void> =>
{
    const target = event.target as XMLHttpRequest;
    if (!target) {
        return ;
    }

    const loaderInfo = loader.contentLoaderInfo;
    if (loaderInfo.willTrigger(Next2DProgressEvent.PROGRESS)) {
        loaderInfo.dispatchEvent(new Next2DProgressEvent(
            Next2DProgressEvent.PROGRESS, false,
            event.loaded, event.total
        ));
    }

    // http status event
    if (loaderInfo.willTrigger(HTTPStatusEvent.HTTP_STATUS)) {

        const responseHeaders = $headerStringToArray(
            target.getAllResponseHeaders()
        );

        loaderInfo.dispatchEvent(new HTTPStatusEvent(
            HTTPStatusEvent.HTTP_STATUS, false,
            target.status, target.responseURL,
            responseHeaders
        ));
    }

    if (199 < target.status && 400 > target.status) {
        // complete は、content を作り終えた LoaderBuildService が届ける
        // LoaderBuildService dispatches complete once content has been built
        await loaderLoadJsonUseCase(loader, target.response);
    } else {
        if (loaderInfo.willTrigger(IOErrorEvent.IO_ERROR)) {
            loaderInfo.dispatchEvent(new IOErrorEvent(
                IOErrorEvent.IO_ERROR, false, target.statusText
            ));
        }
    }
};