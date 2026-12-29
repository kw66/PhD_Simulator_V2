import { startGameFromLobby } from "./helpers/v2-start-game";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import type { createStore } from "../src/core/v2-store";
import { createInitialState } from "../src/core/v2-engine";
import { renderRunSaves } from "../src/app/v2-render-run-saves";
import type { RunSaveSummary } from "../src/core/v2-run-saves";

type SaveWindow = Window & { saveStore: ReturnType<typeof createStore> };

describe("run save controls in the game", () => {
  let server: ViteDevServer;
  let browser: Browser;
  beforeAll(async () => {
    server = await createServer({ configFile: false, logLevel: "error", cacheDir: "node_modules/.vite-save-ui",
      server: { host: "127.0.0.1", port: 0, watch: null, hmr: false },
      plugins: [{ name: "save-ui-store", transform(code, id) {
        if (id.replaceAll("\\", "/").endsWith("/src/app/v2-bootstrap.ts")) {
          return code.replace("const store = createStore();", "const store = createStore(); window.saveStore = store;");
        }
      } }],
    });
    await server.listen();
    browser = await chromium.launch();
  }, 30_000);
  afterAll(async () => { await browser?.close(); await server?.close(); });

  it.each([360, 390, 1440])("fits compact save tiles in multiple columns at %ipx", async width => {
    const page = await browser.newPage({ viewport: { width, height: 960 } });
    const base = server.resolvedUrls!.local[0]!;
    const origin = new URL(base).origin;
    await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    try {
      await page.goto(base);
      await startGameFromLobby(page);
      for (const id of ["before-grad-school-open-advisor-info", "before-grad-school-confirm", "before-grad-school-finish"]) {
        await page.locator(`[data-event-choice-id="${id}"]:visible`).click();
      }
      await page.locator('[data-ui-play-tab="settings"]').click();
      const settings = page.locator(".settings-sections");
      expect(await settings.locator(":scope > button").count()).toBe(5);
      expect(await page.locator("[data-ui-open-debug-window]").textContent()).toContain("测试模式");
      const settingsLayout = await settings.evaluate(element => {
        const style = getComputedStyle(element);
        const buttons = [...element.querySelectorAll<HTMLElement>(":scope > button")];
        return { border: style.borderWidth, background: style.backgroundColor, shadow: style.boxShadow,
          columns: buttons.filter(button => Math.abs(button.getBoundingClientRect().top - buttons[0]!.getBoundingClientRect().top) < 1).length,
          clipped: buttons.some(button => button.scrollWidth > button.clientWidth) };
      });
      expect(settingsLayout).toEqual({ border: "0px", background: "rgba(0, 0, 0, 0)", shadow: "none", columns: width > 820 ? 5 : 2, clipped: false });
      await page.mouse.move(0, 0);
      await page.locator(".settings-panel").screenshot({ path: `artifacts/settings-polished-${width}.png` });
      const months: RunSaveSummary[] = Array.from({ length: 24 }, (_, index) => {
        const month = 24 - index;
        return { id: `month:${month}`, kind: "month", totalMonths: month, year: Math.floor((month - 1) / 12) + 1,
          month: ((month - 1) % 12) + 1, phase: "playing", playerName: "陆林涵", degree: "master",
          san: 7, sanCap: 20, researchScore: index * 4, savedAt: "2026-10-20T15:03:00.000Z" };
      });
      const html = renderRunSaves(createInitialState(), { isRunSavePanelOpen: true,
        runSaves: [{ ...months[0]!, id: "latest", kind: "latest", sameAsMonthId: "month:24" }, ...months] });
      await page.locator(".settings-panel").evaluate((element, markup) => { element.innerHTML = markup; }, html);
      const saves = page.locator(".run-saves");
      await saves.scrollIntoViewIfNeeded();
      expect(await page.locator(".run-save-card").count()).toBe(24);
      const layout = await page.locator(".run-saves-list").evaluate(element => {
        const cards = [...element.querySelectorAll<HTMLElement>(".run-save-card")];
        const firstTop = cards[0]!.getBoundingClientRect().top;
        return { columns: cards.filter(card => Math.abs(card.getBoundingClientRect().top - firstTop) < 1).length,
          overflow: element.scrollWidth > element.clientWidth,
          heights: cards.map(card => card.getBoundingClientRect().height),
          clipped: cards.some(card => card.scrollWidth > card.clientWidth) };
      });
      expect(layout.columns).toBeGreaterThanOrEqual(width < 720 ? 3 : 4);
      expect(layout.overflow).toBe(false);
      expect(layout.clipped).toBe(false);
      expect(Math.max(...layout.heights)).toBeLessThanOrEqual(94);
      await saves.screenshot({ path: `artifacts/run-saves-compact-${width}.png` });
    } finally { await page.close(); }
  }, 30_000);

  it.each([390, 1440])("pages personal ending history without changing row count or mixing roles at %ipx", async width => {
    const page = await browser.newPage({ viewport: { width, height: 960 } });
    const base = server.resolvedUrls!.local[0]!;
    const origin = new URL(base).origin;
    await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    try {
      await page.goto(base);
      await page.waitForFunction(() => (window as unknown as SaveWindow).saveStore?.isReady());
      await page.evaluate(() => {
        const store = (window as unknown as SaveWindow).saveStore;
        Object.assign(store.getLobbyState().roleProgress.normal.historyBest,
          { sanCap: 36, research: 15.4, social: 12.6, favor: 9.2, money: 60.5 });
      });
      const history = page.locator('[data-role-history-page]');
      const beforeHeight = await history.evaluate(element => element.getBoundingClientRect().height);
      await page.locator('[data-ui-role-history-page]').click();
      expect(await history.getAttribute('data-role-history-page')).toBe('1');
      expect(await history.locator('[data-role-history-stat]').count()).toBe(5);
      expect(await history.locator('strong').allTextContents()).toEqual(['36', '15.4', '12.6', '9.2', '60.5']);
      expect(await history.locator('[data-role-history-stat]').evaluateAll(rows => rows.every(row => row.scrollWidth <= row.clientWidth))).toBe(true);
      expect(Math.abs(await history.evaluate(element => element.getBoundingClientRect().height) - beforeHeight)).toBeLessThan(1);
      await page.screenshot({ path: `artifacts/personal-ending-history-${width}.png` });
      await page.evaluate(() => (window as unknown as SaveWindow).saveStore.dispatch('select-role', { roleId: 'rich' }));
      expect(await history.locator('strong').allTextContents()).toEqual(['0', '0', '0', '0', '0']);
      await page.locator('[data-ui-role-history-page]').click();
      expect(await history.getAttribute('data-role-history-page')).toBe('0');
      expect(await history.locator('[data-role-history-stat]').count()).toBe(5);
      expect(await history.textContent()).toContain('代表作（分）');
    } finally { await page.close(); }
  }, 30_000);

  it("fills each complete achievement page equally without clipping the last card", async () => {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const base = server.resolvedUrls!.local[0]!;
    const origin = new URL(base).origin;
    await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    try {
      await page.goto(base);
      await page.locator('[data-ui-role-rail-view="achievements"]').click();
      const list = page.locator('.lobby-profile-achievement-list');
      await list.waitFor();
      const next = page.locator('[data-action="change-role-achievement-page"][data-delta="1"]');
      while (true) {
        const isLast = await next.isDisabled();
        const layout = await list.evaluate(element => ({
          count: element.children.length,
          overflow: element.scrollHeight > element.clientHeight,
          bottomGap: element.getBoundingClientRect().bottom - element.lastElementChild!.getBoundingClientRect().bottom,
        }));
        expect(layout.overflow).toBe(false);
        expect(layout.count).toBeGreaterThan(0);
        expect(layout.count).toBeLessThanOrEqual(11);
        if (isLast) break;
        expect(layout.count).toBe(11);
        expect(layout.bottomGap).toBeGreaterThanOrEqual(0);
        expect(layout.bottomGap).toBeLessThan(10);
        await next.click();
      }
    } finally { await page.close(); }
  }, 30_000);

  it("keeps browsing separate from the selected role, its talents and its save across the mobile breakpoint", async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: "reduce" });
    const url = server.resolvedUrls!.local[0]!;
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
    const group = (id: string) => page.locator(`[data-ui-role-group="${id}"]`);
    const role = (id: string) => page.locator(`.lobby-role-card[data-role-id="${id}"]`);
    const start = page.locator('[data-action="start-game"]');
    const waitForStore = () => page.waitForFunction(() => (window as unknown as SaveWindow).saveStore?.isReady());
    try {
      await page.goto(url);
      await waitForStore();
      await page.locator('[data-talent-id="first-month-drive"]').click();
      await group("special").click();
      await page.locator("[data-ui-role-history-page]").click();
      expect(await group("special").getAttribute("aria-selected")).toBe("true");
      expect(await start.getAttribute("data-role-id")).toBe("normal");
      expect(await page.locator(".lobby-role-card.is-selected").count()).toBe(0);
      await start.click();
      const runId = await page.evaluate(async () => {
        const store = (window as unknown as SaveWindow).saveStore;
        await store.flushSaves();
        return store.getCurrentRunId();
      });
      expect(runId).toBeTruthy();

      await page.reload();
      await waitForStore();
      expect(await group("upright").getAttribute("aria-selected")).toBe("true");
      expect(await start.textContent()).toContain("继续游戏");
      await group("cursed").click();
      await role("cursed-debt").click();
      expect(await start.textContent()).toContain("开始游戏");
      await page.locator('[data-curse-difficulty="5"]').click();
      await group("reversed").click();
      await page.reload();
      await waitForStore();
      expect(await group("cursed").getAttribute("aria-selected")).toBe("true");
      expect(await page.locator('[data-curse-difficulty="5"]').getAttribute("aria-pressed")).toBe("true");
      await page.setViewportSize({ width: 821, height: 900 });
      const next = page.locator('[data-action="change-lobby-role-page"].pager-arrow[data-delta="1"]');
      await next.waitFor();
      expect(await next.isDisabled()).toBe(true);
      expect(await role("cursed-debt").getAttribute("aria-pressed")).toBe("true");
      expect(await page.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const profile = box(".lobby-profile-main");
        return profile.width > 0 && box(".lobby-role-rail").right <= profile.left + 1
          && profile.right <= box(".lobby-profile-achievement-rail").left + 1;
      })).toBe(true);
      await page.locator('[data-action="change-lobby-role-page"].pager-arrow[data-delta="-1"]').click();
      expect(await page.locator(".lobby-role-card").count()).toBe(14);
      expect(await page.locator(".lobby-role-row").filter({ has: role("normal") }).locator(".lobby-role-card").evaluateAll(cards =>
        cards.map(card => card.dataset.roleId))).toEqual(["normal", "normal-reversed"]);
      expect(await start.getAttribute("data-role-id")).toBe("cursed-debt");
      await page.setViewportSize({ width: 820, height: 900 });
      await group("cursed").waitFor();
      expect(await group("cursed").getAttribute("aria-selected")).toBe("true");
      await group("upright").click();
      await role("normal").click();
      await group("special").click();
      expect(await start.textContent()).toContain("继续游戏");
      await start.click();
      expect(await page.evaluate(() => {
        const store = (window as unknown as SaveWindow).saveStore;
        return { id: store.getCurrentRunId(), role: store.getState().selectedRoleId, phase: store.getState().phase,
          talent: store.getState().roleTalents?.levels["first-month-drive"],
          starts: store.getLobbyState().roleProgress.normal.startedRuns, debtSave: store.hasRoleSave("cursed-debt") };
      })).toEqual({ id: runId, role: "normal", phase: "playing", talent: 1, starts: 1, debtSave: false });
    } finally { await page.close(); }
  }, 30_000);

  it.each([false, true])("resumes at the admission event or the attributes on a short phone (talent allocated: %s)", async allocated => {
    const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    const base = server.resolvedUrls!.local[0]!;
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
    const start = page.locator('[data-action="start-game"]');
    const scrollY = () => page.evaluate(() => window.scrollY);
    const returnToLobby = async () => {
      await page.evaluate(() => (window as unknown as SaveWindow).saveStore.flushSaves());
      await page.reload();
      await page.waitForFunction(() => (window as unknown as SaveWindow).saveStore?.isReady());
      expect(await start.textContent()).toContain("继续游戏");
      await start.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
      expect(await scrollY()).toBeGreaterThan(0);
    };
    try {
      await page.goto(base);
      if (allocated) await page.locator('[data-talent-id="first-month-drive"]').tap();
      await startGameFromLobby(page, true);
      await returnToLobby();
      await startGameFromLobby(page, true);
      const opening = page.locator('[data-event-choice-id="before-grad-school-open-advisor-info"]:visible');
      await opening.waitFor();
      await expect.poll(() => opening.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
      expect(await scrollY()).toBeGreaterThan(0);
      for (const choice of ["open-advisor-info", "confirm", "finish"]) {
        await page.locator(`[data-event-choice-id="before-grad-school-${choice}"]:visible`).press("Enter");
      }
      const runId = await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getCurrentRunId());
      await returnToLobby();
      if (!allocated) {
        const before = await scrollY();
        await start.tap();
        await page.locator(".game-confirm-close[data-ui-close-talent-reminder]").tap();
        expect(await scrollY()).toBe(before);
      }
      await start.tap();
      const proceed = page.locator("[data-ui-start-without-talents]");
      expect(await proceed.isVisible()).toBe(!allocated);
      if (!allocated) await proceed.tap();
      await page.locator("#new-attr-panel").waitFor();
      expect(await scrollY()).toBe(0);
      expect(await page.locator("#new-attr-panel").evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getCurrentRunId())).toBe(runId);
    } finally { await page.close(); }
  }, 30_000);

  it("resumes after reload, rewinds through settings from the ending, then settles exactly once", async () => {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const base = server.resolvedUrls!.local[0]!;
    const origin = new URL(base).origin;
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    try {
      await page.goto(base);
      await startGameFromLobby(page);
      for (const id of ["before-grad-school-open-advisor-info", "before-grad-school-confirm", "before-grad-school-finish"]) {
        await page.locator(`[data-event-choice-id="${id}"]:visible`).click();
      }
      await page.waitForFunction(() => (window as unknown as SaveWindow).saveStore.getState().totalMonths === 1);
      const firstRun = await page.evaluate(async () => {
        const store = (window as unknown as SaveWindow).saveStore;
        await store.flushSaves();
        return { id: store.getCurrentRunId(), state: JSON.stringify(store.getState()) };
      });
      await page.reload();
      await page.waitForFunction(() => (window as unknown as SaveWindow).saveStore?.isReady());
      expect(await page.locator('[data-action="start-game"]').textContent()).toContain("继续游戏");
      await startGameFromLobby(page);
      expect(await page.evaluate(() => JSON.stringify((window as unknown as SaveWindow).saveStore.getState()))).toBe(firstRun.state);
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getLobbyState().roleProgress.normal.startedRuns)).toBe(1);

      await page.locator('[data-ui-play-tab="settings"]').click();
      await page.locator('[data-ui-open-run-saves]:visible').click();
      expect(await page.locator('.run-save-card').count()).toBe(2);
      expect(await page.locator('.run-saves').textContent()).toContain("回溯会删除");
      await page.screenshot({ path: "artifacts/run-saves-ui.png" });
      // The read-save view is ordinary settings content, not a modal tab lock.
      await page.locator('[data-ui-play-tab="research"]').click();
      expect(await page.locator('[data-tab-panel="research"]').isVisible()).toBe(true);
      await page.locator('[data-ui-play-tab="settings"]').click();
      expect(await page.locator('[data-ui-open-run-saves]:visible').getAttribute('aria-expanded')).toBe("false");
      await page.locator('[data-ui-open-run-saves]:visible').click();
      const pendingEvent = page.locator('[data-ui-open-event-id]:visible').first();
      expect(await pendingEvent.count()).toBe(1);
      await pendingEvent.click();
      expect(await page.locator('[data-tab-panel="events"]').isVisible()).toBe(true);
      await page.locator('[data-ui-play-tab="settings"]').click();
      await page.locator('[data-ui-open-run-saves]:visible').click();
      await page.locator('[data-ui-close-run-saves]:visible').click();
      await page.locator('[data-action="quit-game"]:visible').click();
      await page.locator('[data-ui-confirm-quit]').click();
      expect(await page.locator('[data-action="settle-and-return"]').textContent()).toContain("结算并返回");
      expect(await page.locator('[data-action="restart-game"]').count()).toBe(0);
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getLobbyState().roleProgress.normal.exp)).toBe(0);
      await page.locator('[data-ui-open-run-saves]:visible').click();
      expect(await page.locator('[data-tab-panel="settings"]').isVisible()).toBe(true);
      await page.locator('[data-ui-load-run-save="month:0"]').click();
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getState().totalMonths)).toBe(0);
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getRunSaves().map(save => save.id))).toEqual(["latest", "month:0"]);
      await page.evaluate(async () => { await (window as unknown as SaveWindow).saveStore.flushSaves(); });
      await page.reload();
      await startGameFromLobby(page);
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getCurrentRunId())).toBe(firstRun.id);
      // Replaying the exact saved opening reproduces the original first month.
      for (const id of ["before-grad-school-open-advisor-info", "before-grad-school-confirm", "before-grad-school-finish"]) {
        await page.locator(`[data-event-choice-id="${id}"]:visible`).click();
      }
      expect(await page.evaluate(() => JSON.stringify((window as unknown as SaveWindow).saveStore.getState()))).toBe(firstRun.state);
      await page.locator('[data-ui-play-tab="settings"]').click();
      await page.locator('[data-action="quit-game"]:visible').click();
      await page.locator('[data-ui-confirm-quit]').click();
      await page.locator('[data-action="settle-and-return"]').click();
      await page.evaluate(() => (window as unknown as SaveWindow).saveStore.whenIdle());
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getLobbyState().roleProgress.normal.exp)).toBe(5);
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getCurrentRunId())).toBeNull();
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.hasRoleSave("normal"))).toBe(false);
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getLobbyState().roleProgress.normal.startedRuns)).toBe(1);
      await startGameFromLobby(page);
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getCurrentRunId())).not.toBe(firstRun.id);
      expect(await page.evaluate(() => (window as unknown as SaveWindow).saveStore.getRunSaves().map(save => save.id))).toEqual(["latest", "month:0"]);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  }, 30_000);
});
