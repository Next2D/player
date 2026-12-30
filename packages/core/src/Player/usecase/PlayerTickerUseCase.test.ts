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

    it("経過時間が 1 コマの長さとちょうど同じなら処理し、足りなければ処理しない", () =>
    {
        $player.fps = 16;

        execute(15.9);
        expect(stage.$ticker).not.toHaveBeenCalled();

        execute(16);
        expect(stage.$ticker).toHaveBeenCalledTimes(1);
        expect($player.startTime).toBe(16);
    });
});
