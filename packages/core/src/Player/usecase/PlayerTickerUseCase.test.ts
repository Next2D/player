import { execute } from "./PlayerTickerUseCase";
import { $player } from "../../Player";
import { stage } from "@next2d/display";
import { $cacheStore } from "@next2d/cache";
import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("../../Player", () => ({
    $player: {
        stopFlag: false,
        startTime: 0,
        fps: 16.666,
        timerId: -1
    }
}));

vi.mock("@next2d/display", () => ({
    stage: {
        changed: false,
        $ticker: vi.fn(),
        hasEventListener: vi.fn(() => false),
        dispatchEvent: vi.fn()
    }
}));

vi.mock("@next2d/cache", () => ({
    $cacheStore: {
        $removeIds: [],
        $removeCache: false,
        $overLimit: false,
        removeTimerScheduledCache: vi.fn(),
        evictOverLimit: vi.fn()
    }
}));

vi.mock("@next2d/events", () => ({
    Event: class MockEvent {
        static ENTER_FRAME = "enterFrame";
        constructor(public type: string) {}
    }
}));

vi.mock("../service/PlayerRenderingPostMessageService", () => ({
    execute: vi.fn()
}));

vi.mock("../service/PlayerRemoveCachePostMessageService", () => ({
    execute: vi.fn()
}));

vi.mock("../service/PlayerGamepadTickerService", () => ({
    execute: vi.fn()
}));

describe("PlayerTickerUseCase.js test", () =>
{
    beforeEach(() => {
        vi.clearAllMocks();
        $player.stopFlag = false;
        $player.startTime = 0;
        $player.fps = 16.666;
        $player.timerId = -1;
        stage.changed = false;
        $cacheStore.$removeIds = [];
        $cacheStore.$removeCache = false;
        $cacheStore.$overLimit = false;
        
        global.requestAnimationFrame = vi.fn((callback) => {
            return 1;
        }) as any;
    });

    it("execute test case1 - return early when stopped", async () =>
    {
        $player.stopFlag = true;

        execute(16.666);

        expect(stage.$ticker).not.toHaveBeenCalled();
    });

    it("execute test case2 - execute ticker when time elapsed", async () =>
    {
        $player.stopFlag = false;
        $player.startTime = 0;

        execute(20);

        expect(stage.$ticker).toHaveBeenCalled();
    });

    it("execute test case3 - skip ticker when time not elapsed", async () =>
    {
        $player.stopFlag = false;
        $player.startTime = 0;

        execute(5);

        expect(stage.$ticker).not.toHaveBeenCalled();
        expect(global.requestAnimationFrame).toHaveBeenCalled();
    });

    it("execute test case4 - dispatch enter frame event when has listener", async () =>
    {
        $player.stopFlag = false;
        $player.startTime = 0;
        vi.mocked(stage.hasEventListener).mockReturnValue(true);

        execute(20);

        expect(stage.dispatchEvent).toHaveBeenCalled();
    });

    it("execute test case5 - render when stage changed", async () =>
    {
        const { execute: playerRenderingPostMessageService } = await import("../service/PlayerRenderingPostMessageService");
        
        $player.stopFlag = false;
        $player.startTime = 0;
        stage.changed = true;

        execute(20);

        expect(playerRenderingPostMessageService).toHaveBeenCalled();
    });

    it("execute test case6 - remove cache when ids present", async () =>
    {
        const { execute: playerRemoveCachePostMessageService } = await import("../service/PlayerRemoveCachePostMessageService");
        
        $player.stopFlag = false;
        $cacheStore.$removeIds = [1, 2, 3];

        execute(20);

        expect(playerRemoveCachePostMessageService).toHaveBeenCalled();
    });

    it("execute test case7 - remove scheduled cache when flag set", async () =>
    {
        const { execute: playerRemoveCachePostMessageService } = await import("../service/PlayerRemoveCachePostMessageService");
        
        $player.stopFlag = false;
        $player.startTime = 0;
        $cacheStore.$removeCache = true;

        execute(20);

        expect($cacheStore.removeTimerScheduledCache).toHaveBeenCalled();
    });

    it("execute test case7-2 - evict caches over the limit after posting the render queue", async () =>
    {
        const { execute: playerRenderingPostMessageService } = await import("../service/PlayerRenderingPostMessageService");
        const { execute: playerRemoveCachePostMessageService } = await import("../service/PlayerRemoveCachePostMessageService");

        $player.stopFlag = false;
        $player.startTime = 0;
        stage.changed = true;
        $cacheStore.$overLimit = true;

        // 描画情報の生成より前には、削除も削除の通知も行われていないこと
        vi.mocked(playerRenderingPostMessageService).mockImplementation(() =>
        {
            expect($cacheStore.evictOverLimit).not.toHaveBeenCalled();
            expect(playerRemoveCachePostMessageService).not.toHaveBeenCalled();
        });
        vi.mocked($cacheStore.evictOverLimit).mockImplementation(() =>
        {
            $cacheStore.$removeIds.push(100);
        });

        execute(20);

        expect(playerRenderingPostMessageService).toHaveBeenCalled();
        expect($cacheStore.evictOverLimit).toHaveBeenCalled();
        expect(playerRemoveCachePostMessageService).toHaveBeenCalled();
    });

    it("execute test case7-3 - no eviction while the store is within the limit", () =>
    {
        $player.stopFlag = false;
        $player.startTime = 0;
        stage.changed = true;

        execute(20);

        expect($cacheStore.evictOverLimit).not.toHaveBeenCalled();
    });

    it("execute test case8 - request next frame", () =>
    {
        $player.stopFlag = false;

        execute(20);

        expect(global.requestAnimationFrame).toHaveBeenCalled();
    });

    it("execute test case9 - update start time", () =>
    {
        $player.stopFlag = false;
        $player.startTime = 0;
        $player.fps = 16.666;

        execute(30);

        expect($player.startTime).toBeGreaterThan(0);
    });

    it.each([
        ["1ms 単位に切り捨てた時刻 (iOS など)", 60, 16, Math.floor, 600],
        ["丸めていない時刻", 60, 16, (time: number) => time, 600],
        ["120Hz の画面で 30fps", 120, 33, Math.floor, 303]
    ])("%s でも、コマを飛ばさない", (_name, hz, fps, round, expected) =>
    {
        $player.startTime = 1000;
        $player.fps = fps;

        for (let idx = 1; idx <= hz * 10; ++idx) {
            execute(round(1000 + idx * 1000 / hz));
        }

        expect(Math.abs(vi.mocked(stage.$ticker).mock.calls.length - expected)).toBeLessThanOrEqual(1);
    });

    it("間隔が 18ms の次に 15ms になっても、コマを飛ばさない", () =>
    {
        $player.fps = 16;
        $player.startTime = 1000;

        // 余り 14ms + 18ms = 32ms で余りが 0 になり、次が 15ms
        execute(1030);
        execute(1048);
        execute(1063);
        execute(1080);
        expect(stage.$ticker).toHaveBeenCalledTimes(4);
    });

    it("60Hz の時刻が前後に 1ms ゆれても、コマを飛ばさない", () =>
    {
        $player.fps = 16;
        $player.startTime = 1000;

        const count = 6000;
        let seed = 1;
        for (let idx = 1; idx <= count; ++idx) {
            seed = seed * 16807 % 2147483647;
            execute(Math.floor(1000 + idx * 1000 / 60 + seed / 2147483647 * 2));
        }
        expect(stage.$ticker).toHaveBeenCalledTimes(count);
    });

    it.each([75, 90, 120, 144, 165, 240])("%iHz の画面でも、1 秒あたりの回数は増えない", (hz) =>
    {
        $player.fps = 16;
        $player.startTime = 1000;

        for (let idx = 1; idx <= hz * 20; ++idx) {
            execute(1000 + idx * 1000 / hz);
        }
        // 16ms ごとなので、20 秒で 1250 回
        const calls = vi.mocked(stage.$ticker).mock.calls.length;
        expect(calls).toBeGreaterThanOrEqual(1248);
        expect(calls).toBeLessThanOrEqual(1251);
    });

    it("少し早く届いたときは処理し、早すぎるときは処理しない", () =>
    {
        $player.fps = 16;

        execute(13.9);
        expect(stage.$ticker).not.toHaveBeenCalled();

        // 早かった分は、次の回で差し引く
        execute(15);
        expect(stage.$ticker).toHaveBeenCalledTimes(1);
        expect($player.startTime).toBe(16);

        execute(32);
        expect(stage.$ticker).toHaveBeenCalledTimes(2);
        expect($player.startTime).toBe(32);
    });

    it("60fps より遅い設定では、早めに処理しない", () =>
    {
        $player.fps = 50;
        $player.startTime = 1000;

        const times: number[] = [];
        for (const time of [1015, 1031, 1048, 1065, 1081, 1097, 1115, 1131, 1148, 1165, 1181, 1197, 1215]) {
            const count = vi.mocked(stage.$ticker).mock.calls.length;
            execute(time);
            if (vi.mocked(stage.$ticker).mock.calls.length > count) {
                times.push(time);
            }
        }
        expect(times).toEqual([1065, 1115, 1165, 1215]);
    });
});
