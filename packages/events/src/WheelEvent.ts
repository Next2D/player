import { Event } from "./Event";
import { $getEvent } from "./EventUtil";

/**
 * @description ホイールイベントは、マウスホイールの回転を表します。
 *              A WheelEvent represents events that occur due to the user moving a mouse wheel or similar input device.
 *
 * @class
 * @memberOf next2d.events
 * @extends  Event
 */
export class WheelEvent extends Event
{
    /**
     * @param {string}  type
     * @param {boolean} [bubbles=true]
     *
     * @constructor
     * @public
     */
    constructor (type: string, bubbles: boolean = true)
    {
        super(type, bubbles);

        // 保存しておいても値が変わらないよう、作った時のブラウザのイベントを持つ
        // Keep the browser event of this moment so that a stored event does not change later
        const event = $getEvent();

        return new Proxy(this, {
            "get": (object: any, name: string) =>
            {
                if (name in object) {
                    return object[name];
                }

                if (!event) {
                    return undefined;
                }

                if (event.type === WheelEvent.WHEEL) {
                    return name in event ? (event as any)[name] : undefined;
                }
                return undefined;
            }
        });
    }

    /**
     * @description ポインティングデバイス（通常はマウス）のホイールボタンを回転させたときに発生します。
     *              Occurs when the wheel button of a pointing device (usually a mouse) is rotated.
     *
     * @return {string}
     * @const
     * @static
     */
    static get WHEEL (): string
    {
        return "wheel";
    }
}