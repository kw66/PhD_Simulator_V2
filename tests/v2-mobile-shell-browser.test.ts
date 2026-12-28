import { startGameFromLobby } from "./helpers/v2-start-game";
import { DATA_EPOCH } from "../src/core/v2-data-epoch";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright";
import { createServer, type ViteDevServer } from "vite";

describe("mobile navigation and readable status", () => {
  let server: ViteDevServer;
  let browser: Browser;
  beforeAll(async () => {
    server = await createServer({ configFile: false, cacheDir: "node_modules/.vite-mobile-shell", logLevel: "error",
      server: { host: "127.0.0.1", port: 0, hmr: false, watch: null } });
    await server.listen(); browser = await chromium.launch();
  }, 30_000);
  afterAll(async () => { await browser?.close(); await server?.close(); });

  it("keeps project links and total/today counts in the masthead when the side panel changes", async () => {
    const page = await browser.newPage();
    const url = server.resolvedUrls!.local[0]!;
    let reads = 0;
    await page.route("**/*", route => {
      const request = route.request();
      const target = new URL(request.url());
      if (target.origin === new URL(url).origin) return route.continue();
      if (!target.pathname.endsWith("/get_phd_simulator_v2_activity_stats")) return route.abort();
      reads++;
      return route.fulfill({ json: {
        version: 2, epoch: DATA_EPOCH, day: request.postDataJSON().p_day, roles: {},
        views: 12908489, todayViews: 13786, visitors: 9874823, todayVisitors: 8234, games: 34195643, todayGames: 43887,
      } });
    });
    try {
      await page.goto(url);
      const header = page.locator(".lobby-masthead-main");
      await expect.poll(() => header.locator('[data-community-stat="games"]').textContent()).toBe("34195643");
      for (const width of [320, 390, 821, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.locator('[data-ui-role-rail-view="messages"]').click();
        expect(await header.locator('a[href="https://kw66.github.io/games/xhs/#v2"]').count()).toBe(1);
        expect(await page.locator('.lobby-message-rail-view [data-community-stat], .lobby-message-rail-view .lobby-xiaohongshu-button').count()).toBe(0);
        expect(await header.evaluate(el => {
          const bounds = el.getBoundingClientRect();
          const items = Array.from(el.querySelectorAll<HTMLElement>("a, .lobby-metric"));
          return items.every(item => {
            const box = item.getBoundingClientRect();
            return box.width > 0 && box.left >= bounds.left - 1 && box.right <= bounds.right + 1
              && box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1 && item.scrollWidth <= item.clientWidth + 1;
          });
        })).toBe(true);
        await page.locator('[data-ui-role-rail-view="achievements"]').click();
        expect(await header.locator('[data-community-today="games"]').textContent()).toBe("43887");
        await page.locator('[data-ui-role-rail-view="announcements"]').click();
        expect(await page.locator('[data-community-stat="games"]').textContent()).toBe("34195643");
      }
      expect(reads).toBe(1);
    } finally { await page.close(); }
  }, 30_000);

  it.each([320, 390, 1440])("keeps the chosen card and the full rewinder description visible at %spx", async width => {
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true });
    const url = server.resolvedUrls!.local[0]!;
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
    try {
      await page.goto(url);
      const strip = page.locator(".lobby-role-list");
      const card = strip.locator('[data-role-id="rewinder"]');
      await card.tap();
      const inView = () => strip.evaluate(el => {
        const bounds = el.getBoundingClientRect();
        const active = el.querySelector('.lobby-role-card.is-selected[data-role-id="rewinder"]')?.getBoundingClientRect();
        return Boolean(active && active.left >= bounds.left - 1 && active.right <= bounds.right + 1);
      });
      await expect.poll(inView).toBe(true);
      await page.locator("[data-ui-role-history-page]").tap();
      await expect.poll(inView).toBe(true);
      const pager = page.locator(".lobby-role-rail .pager-arrow");
      expect(await pager.evaluateAll(arrows => arrows[0].getBoundingClientRect().top === arrows[1].getBoundingClientRect().top)).toBe(true);
      await page.locator("[data-rewinder-special]").tap();
      const rule = page.locator(".rewinder-preview-card .lobby-normal-tree-detail:visible p").last();
      expect(await rule.textContent()).toContain("8月归档");
      const limit = page.locator(width > 820 ? ".lobby-detail-stage" : ".lobby-profile-main");
      const bounds = await limit.boundingBox();
      const line = await rule.boundingBox();
      expect(line!.y + line!.height).toBeLessThanOrEqual(bounds!.y + bounds!.height + 1);
    } finally { await page.close(); }
  });

  it.each([320, 390, 430])("keeps %spx status compact, pending events reachable, and touch tooltips dismissible", async width => {
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true });
    const url = server.resolvedUrls!.local[0]!;
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
    try {
      await page.goto(url);
      expect(await page.locator('[data-ui-role-rail-view="announcements"]').getAttribute('aria-selected')).toBe('true');
      const announcements = page.locator("[data-announcement-content]");
      expect(await announcements.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      await page.locator('[data-ui-role-rail-view="achievements"]').tap();
      await page.locator('.lobby-profile-achievement').first().tap();
      expect(await page.locator('#relationship-tooltip').isVisible()).toBe(true);
      const bounds = await page.locator('#relationship-tooltip').boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
      await page.locator('.lobby-profile-achievement').first().tap();
      expect(await page.locator('#relationship-tooltip').isVisible()).toBe(false);
      await startGameFromLobby(page, true);
      const metrics = await page.evaluate(() => {
        const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        return { documentWidth: document.documentElement.scrollWidth, statusHeight: rect('.play-left-rail').height,
          pendingTop: rect('.play-right-rail').top, centerTop: rect('.play-center-column').top,
          tabs: [...document.querySelectorAll('.center-tab-btn')].map(button => ({ height: button.getBoundingClientRect().height, width: button.getBoundingClientRect().width })) };
      });
      expect(metrics.documentWidth).toBeLessThanOrEqual(width);
      expect(metrics.statusHeight).toBeLessThan(200);
      expect(metrics.pendingTop).toBeLessThan(metrics.centerTop);
      expect(metrics.tabs.every(button => button.height >= 44 && button.width >= 44)).toBe(true);
      const opening = page.locator('.event-content-header[data-event-campus="autumn"]');
      await opening.waitFor();
      expect((await opening.boundingBox())!.height).toBeLessThan(46);
      expect(await opening.evaluate(el => getComputedStyle(el, "::before").backgroundImage)).toContain("campus-seasons");
      const chart = page.locator(".event-san-chart-toggle");
      await chart.tap();
      expect(await chart.getAttribute("aria-expanded")).toBe("true");
      await chart.tap();
      await page.locator('[data-event-choice-id="before-grad-school-reroll-name"]').tap();
      await page.locator("[data-event-advance]").tap();
      expect(await opening.count()).toBe(0);
      expect(await page.locator(".event-scene-tab").count()).toBe(2);
      await page.locator('[data-ui-play-tab="settings"]').tap();
      await page.locator('[data-ui-open-run-saves]:visible').tap();
      await page.locator('[data-ui-play-tab="events"]').tap();
      expect(await page.locator('.run-saves').count()).toBe(0);
      expect(await page.locator('[data-tab-panel="events"]').isVisible()).toBe(true);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  }, 30_000);
});
