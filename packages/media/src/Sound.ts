import type { ISoundCharacter } from "./interface/ISoundCharacter";
import type { ISoundOptions } from "./interface/ISoundOptions";
import type { URLRequest } from "@next2d/net";
import { SoundMixer } from "./SoundMixer";
import { StreamSound } from "./Sound/StreamSound";
import { execute as soundEndedEventService } from "./Sound/service/SoundEndedEventService";
import { execute as soundLoadUseCase } from "./Sound/usecase/SoundLoadUseCase";
import { execute as soundBuildFromCharacterUseCase } from "./Sound/usecase/SoundBuildFromCharacterUseCase";
import { EventDispatcher } from "@next2d/events";
import {
    $clamp,
    $getAudioContext,
    $getPlayingSounds
} from "./MediaUtil";

/**
 * @description Sound クラスを使用すると、アプリケーション内のサウンドを処理することができます。
 *              Sound クラスを使用すると、Sound オブジェクトの作成や、外部 MP3 ファイルのオブジェクトへのロードと再生ができます。
 *              The Sound class lets you work with sound in an application.
 *              The Sound class lets you create a Sound object,
 *              load and play an external MP3 file into that object.
 *
 * @class
 * @memberOf next2d.media
 * @extends  EventDispatcher
 */
export class Sound extends EventDispatcher
{
    private readonly _$stream: StreamSound | null;

    /**
     * @type {AudioBufferSourceNode}
     * @default null
     * @private
     */
    private _$source: AudioBufferSourceNode | null;

    /**
     * @type {GainNode}
     * @default null
     * @private
     */
    private _$gainNode: GainNode | null;

    /**
     * @type {boolean}
     * @default true
     * @private
     */
    private _$stopFlag: boolean;

    /**
     * @type {number}
     * @default 0
     * @private
     */
    private _$currentCount: number;

    /**
     * @type {boolean}
     * @default false
     * @private
     */
    private _$loopEnded: boolean;

    /**
     * @type {number}
     * @default 1
     * @private
     */
    private _$volume: number;

    /**
     * @description AudioBuffer
     *              AudioBuffer
     *
     * @type {AudioBuffer}
     * @default null
     * @public
     */
    public audioBuffer: AudioBuffer | null;

    /**
     * @description ループ回数の設定
     *              Loop count setting.
     *
     * @type {string}
     * @default 0
     * @public
     */
    public loopCount: number;

    /**
     * @constructor
     * @public
     */
    constructor (options: ISoundOptions = {})
    {
        super();

        this._$stream = options.mode === "stream" ? new StreamSound(this) : null;

        this.loopCount   = 0;
        this.audioBuffer = null;

        // private
        this._$volume       = 1;
        this._$currentCount = 0;
        this._$loopEnded    = false;
        this._$stopFlag     = true;
        this._$source       = null;
        this._$gainNode     = null;
    }

    /** The backend is selected at construction; existing callers default to buffer. */
    get mode (): "buffer" | "stream"
    {
        return this._$stream ? "stream" : "buffer";
    }

    /**
     * @description ボリュームです。範囲は 0（無音）～ 1（フルボリューム）です。
     *              The volume, ranging from 0 (silent) to 1 (full volume).
     *
     * @member {number}
     * @default 1
     * @public
     */
    get volume (): number
    {
        return this._$volume;
    }
    set volume (volume: number)
    {
        this._$volume = $clamp(Math.min(
            SoundMixer.volume,
            volume
        ), 0, 1, 1);

        if (this._$gainNode) {
            this._$gainNode.gain.value = this._$volume;
        }
        this._$stream?.setVolume(this._$volume);
    }

    /**
     * @description サウンドがループするかどうかを示します。
     *              Indicates whether the sound loops.
     *
     * @member {boolean}
     * @readonly
     * @public
     */
    get canLoop (): boolean
    {
        if (this._$stream) {
            return this._$stream.canLoop;
        }
        return !this._$stopFlag && !this._$loopEnded && !!this.audioBuffer
            && this.loopCount >= this._$currentCount;
    }

    /**
     * @description Sound クラスを複製します。
     *              Duplicate the Sound class.
     *
     * @return {Sound}
     * @method
     * @public
     */
    clone (): Sound
    {
        if (this._$stream) {
            const sound = new Sound({ "mode": "stream" });
            sound.volume = this._$volume;
            sound.loopCount = this.loopCount;
            this._$stream.cloneTo(sound._$stream!);
            return sound;
        }
        const sound = new Sound();
        sound.volume      = this._$volume;
        sound.loopCount   = this.loopCount;
        sound.audioBuffer = this.audioBuffer;
        return sound;
    }

    /**
     * @description 指定した URL から外部 MP3 ファイルのロードを開始します。
     *              Initiates loading of an external MP3 file from the specified URL.
     *
     * @param  {URLRequest} request
     * @return {Promise}
     * @method
     * @public
     */
    async load (request: URLRequest): Promise<void>
    {
        if (this._$stream) {
            await this._$stream.load(request);
            return;
        }
        await soundLoadUseCase(this, request);
    }

    /**
     * @description サウンドを再生します。
     *              Play a sound.
     *
     * @param   {number} [start_time=0]
     * @return  {void}
     * @method
     * @public
     */
    play (start_time: number = 0): void
    {
        if (this._$stream) {
            this._$stream.play(start_time);
            return;
        }
        this._$loopEnded = false;

        // 再生中なら終了
        if (!this._$stopFlag) {
            return ;
        }

        if (!this.audioBuffer) {
            return ;
        }

        // 初期化
        this.stop();

        const audioContext = $getAudioContext();
        this._$gainNode = audioContext.createGain();
        this._$gainNode.connect(audioContext.destination);
        this._$gainNode.gain.value = Math.min(SoundMixer.volume, this._$volume);

        this._$startSource(start_time);
        this._$stopFlag = false;

        $getPlayingSounds().push(this);
    }

    /**
     * @description 再生中の状態と音量を保ったまま、先頭から鳴らし直します（ループ用）。
     *              Restart from the beginning while keeping the playing state and volume (for looping).
     *
     * @return {void}
     * @method
     * @protected
     */
    $replay (): void
    {
        if (!this.canLoop) {
            return ;
        }

        if (this._$source) {
            this._$source.disconnect();
        }
        this._$startSource(0);
    }

    /**
     * @description いま鳴っている分で終わりにし、繰り返さないようにします（画面から外れた MovieClip 用）。
     *              Let the current playback finish without repeating (for MovieClips removed from the stage).
     *
     * @return {void}
     * @method
     * @protected
     */
    $endLoop (): void
    {
        this._$loopEnded = true;
    }

    /**
     * @description 音源を 1 回分作って鳴らし、再生回数を数えます。
     *              Create and start a source for one playback, and count it.
     *
     * @param  {number} start_time
     * @return {void}
     * @method
     * @private
     */
    private _$startSource (start_time: number): void
    {
        const source = $getAudioContext().createBufferSource();
        source.addEventListener("ended", (): void =>
        {
            // 止めた再生の ended は後から届く。いま鳴っている音を終わらせない
            // ended of a stopped playback arrives later, and must not affect the current one
            if (this._$source === source) {
                soundEndedEventService(this);
            }
        });

        source.buffer = this.audioBuffer;
        source.connect(this._$gainNode as GainNode);
        source.start(start_time);

        this._$source = source;
        this._$currentCount++;
    }

    /**
     * @description チャンネルで再生しているサウンドを停止します。
     *              Stops the sound playing in the channel.
     *
     * @return {void}
     * @method
     * @public
     */
    stop (): void
    {
        if (this._$stream) {
            this._$stream.stop();
            return;
        }
        if (this._$stopFlag) {
            return ;
        }

        this._$stopFlag = true;
        this._$currentCount = 0;

        if (this._$source) {
            this._$source.disconnect();
            this._$source = null;
        }

        if (this._$gainNode) {
            this._$gainNode.gain.value = 0;
            this._$gainNode.disconnect();
            this._$gainNode = null;
        }

        const playingSounds = $getPlayingSounds();
        const index = playingSounds.indexOf(this);
        if (index > -1) {
            playingSounds.splice(index, 1);
        }
    }

    /** Release held resources. Call load() again before reusing this Sound. */
    dispose (): void
    {
        if (this._$stream) {
            this._$stream.dispose();
        } else {
            this.stop();
        }
        this.audioBuffer = null;
    }

    /**
     * @description Character DataからSoundを作成
     *              Create Sound from Character Data
     *
     * @param  {Character} character
     * @return {Promise}
     * @method
     * @protected
     */
    async $build (character: ISoundCharacter): Promise<void>
    {
        if (this._$stream) {
            throw new TypeError("Character audio data requires buffer mode.");
        }
        await soundBuildFromCharacterUseCase(this, character);
    }
}
