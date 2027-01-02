import type { EventDispatcher } from "./EventDispatcher";
import { Event } from "./Event";

/**
 * @description FocusEvent オブジェクトは、ユーザーが表示リストの1つのオブジェクトから
 *              別のオブジェクトにフォーカスを変更したときにオブジェクトによって送出されます。
 *              次の2種類のフォーカスイベントがあります。
 *
 *              An object dispatches a FocusEvent object when the user changes
 *              the focus from one object in the display list to another.
 *              There are two types of focus events:
 *
 * @class
 * @memberOf next2d.events
 * @extends  Event
 */
export class FocusEvent extends Event
{
    /**
     * @description フォーカスの切り替えの相手。focusin では失った側、focusout では受け取る側。相手が無ければ null
     *              The other side of the focus change: the one losing focus on focusin, the one receiving it
     *              on focusout, or null when there is none
     *
     * @type {EventDispatcher | null}
     * @default null
     * @readonly
     * @public
     */
    public readonly relatedTarget: EventDispatcher | null;

    /**
     * @param {string}  type
     * @param {boolean} [bubbles=true]
     * @param {EventDispatcher} [related_target=null]
     *
     * @constructor
     * @public
     */
    constructor (type: string, bubbles: boolean = true, related_target: EventDispatcher | null = null)
    {
        super(type, bubbles);
        this.relatedTarget = related_target;
    }

    /**
     * @description focusIn イベントオブジェクトの type プロパティ値を定義します。
     *              Defines the value of the type property of a focusIn event object.
     *
     * @return {string}
     * @const
     * @static
     */
    static get FOCUS_IN (): string
    {
        return "focusin";
    }

    /**
     * @description focusOut イベントオブジェクトの type プロパティ値を定義します。
     *              Defines the value of the type property of a focusOut event object.
     *
     * @return {string}
     * @const
     * @static
     */
    static get FOCUS_OUT (): string
    {
        return "focusout";
    }
}