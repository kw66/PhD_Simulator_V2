import { startGameFromLobby, tapAdmissionChoices } from "./helpers/v2-start-game";
import { DATA_EPOCH } from "../src/core/v2-data-epoch";
import { getRoleDefinition } from "../src/core/v2-progression";
import { getRoleProfileSummary } from "../src/core/v2-role-lobby-meta";
import type { createStore } from "../src/core/v2-store";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright";
import { createServer, type ViteDevServer } from "vite";

describe("mobile navigation and readable status", () => {
  let server: ViteDevServer;
  let browser: Browser;
  beforeAll(async () => {
    server = await createServer({ configFile: false, cacheDir: "node_modules/.vite-mobile-shell", logLevel: "error",
      server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
      plugins: [{
        name: "mobile-shell-test-store",
        transform(code, id) {
          if (id.replaceAll("\\", "/").endsWith("/src/app/v2-bootstrap.ts")) {
            return code.replace("const store = createStore();", "const store = createStore(); globalThis.mobileShellStore = store;");
          }
        },
      }] });
    await server.listen(); browser = await chromium.launch();
  }, 30_000);
  afterAll(async () => { await browser?.close(); await server?.close(); });

  it("does not confirm an advisor when the previous choice is double-clicked on a short screen", async () => {
    const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    const url = server.resolvedUrls!.local[0]!;
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
    try {
      await page.goto(url);
      await startGameFromLobby(page, true);
      await page.locator('[data-event-choice-id="before-grad-school-open-advisor-info"]:visible').dblclick();
      const confirm = page.locator('[data-event-choice-id="before-grad-school-confirm"]:visible');
      const finish = page.locator('[data-event-choice-id="before-grad-school-finish"]:visible');
      expect(await confirm.isVisible()).toBe(true);
      expect(await finish.isVisible()).toBe(false);
      await confirm.tap({ position: { x: 20, y: 20 } });
      expect(await finish.isVisible()).toBe(true);
    } finally { await page.close(); }
  }, 30_000);

  it("collapses an empty next-action rail on mobile and keeps the grid still while inspecting a read", async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const url = server.resolvedUrls!.local[0]!;
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
    try {
      await page.goto(url);
      // Use a September with only Teachers' Day blocking the next month. A
      // random lab event can otherwise keep the month button disabled.
      await page.locator('[data-action="start-game"]').waitFor();
      await page.evaluate(() => {
        const { mobileShellStore } = window as typeof window & { mobileShellStore: ReturnType<typeof createStore> };
        mobileShellStore.getState().randomState = { seed: 1700000000, cursor: 0 };
      });
      await startGameFromLobby(page, true);
      await tapAdmissionChoices(page);
      await page.locator('[data-ui-play-tab="workstation"]').tap();
      const buttons = page.locator(".workstation-main-action-btn, .center-tab-btn-next");
      const coordinates = () => buttons.evaluateAll(elements => elements.map(element => {
        const bounds = element.getBoundingClientRect();
        return [bounds.left, bounds.top + window.scrollY];
      }));
      const slot = page.locator("#new-effect-section-single");
      const month = page.locator("#new-effect-section-next-month");
      const read = page.locator(".workstation-main-action-btn.is-read");
      // Let the tab slide into place before measuring its action grid.
      await page.locator('[data-tab-panel="workstation"]').evaluate(async element => {
        await Promise.allSettled(element.getAnimations().map(animation => animation.finished));
      });
      expect(await slot.isVisible()).toBe(false);
      expect(await month.isVisible()).toBe(true);
      const collapsed = (await month.boundingBox())!;
      expect(collapsed.width).toBeGreaterThan(350);
      expect(collapsed.height).toBeLessThanOrEqual(30);
      const source = page.locator("#new-effect-section-source");
      const monthChip = month.locator(".effect-chip:visible").first();
      await monthChip.tap();
      expect(await source.isVisible()).toBe(true);
      await monthChip.tap();
      expect(await source.isVisible()).toBe(false);
      expect(await slot.isVisible()).toBe(false);
      await read.tap();
      expect(await slot.isVisible()).toBe(true);
      expect((await slot.boundingBox())!.y).toBe((await month.boundingBox())!.y);
      const initial = await coordinates();
      const chip = slot.locator(".effect-chip:visible").first();
      expect(await chip.textContent()).toBe("idea +1分");
      await chip.tap();
      expect(await source.textContent()).toContain("看论文 · 第 1 次 · idea +1分");
      expect(await coordinates()).toEqual(initial);
      await page.keyboard.press("Escape");
      expect(await source.isVisible()).toBe(false);
      await chip.tap();
      await page.locator(".effect-source-dismiss").tap();
      expect(await source.isVisible()).toBe(false);
      expect(await coordinates()).toEqual(initial);

      // The next available idea action consumes the last pending read.
      await page.locator(".paper-empty-create-btn").first().tap();
      await page.locator(".month-blocker-link").tap();
      for (const choice of ["continue", "message", "finish"]) {
        await page.locator(`[data-event-choice-id^="teachers-day-${choice}-"]:visible`).tap();
      }
      const nextMonth = page.locator(".center-tab-btn-next");
      expect(await nextMonth.isEnabled(), "Teachers' Day should be the last required event in this fixture").toBe(true);
      await nextMonth.tap();
      await page.locator('[data-ui-play-tab="workstation"]').tap();
      await page.locator(".workstation-paper-action-btn.is-idea").tap();
      expect(await slot.isVisible()).toBe(false);
      expect((await month.boundingBox())!.height).toBe(collapsed.height);
      expect((await month.boundingBox())!.width).toBe(collapsed.width);
    } finally { await page.close(); }
  }, 30_000);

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

  it.each([1080, 1600])("keeps the desktop profile and talent area aligned across all 18 roles at %spx", async width => {
    const page = await browser.newPage({ viewport: { width, height: 960 }, reducedMotion: "reduce" });
    const url = server.resolvedUrls!.local[0]!;
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
    try {
      await page.goto(url);
      await page.locator(".lobby-start-button:enabled").waitFor();
      await page.evaluate(() => document.fonts.ready);
      const measure = () => page.locator(".lobby-profile-main").evaluate(async root => {
        await root.querySelector<HTMLImageElement>(".lobby-profile-portrait")!.decode();
        const box = (selector: string) => root.querySelector(selector)!.getBoundingClientRect();
        const profile = box(".lobby-profile-top");
        const portrait = box(".lobby-portrait-card");
        const stats = box(".lobby-profile-stat-columns");
        const summary = root.querySelector<HTMLElement>(".lobby-profile-summary")!;
        const lineHeight = parseFloat(getComputedStyle(summary).lineHeight);
        const copy = [...root.querySelectorAll<HTMLElement>(".lobby-profile-summary, .lobby-unlock-goal")]
          .filter(el => el.textContent?.trim()).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
        const textFits = copy.length === (root.querySelector(".lobby-start-lock") ? 2 : 1) && copy.every((el, index) => {
          const rect = el.getBoundingClientRect();
          const above = index ? copy[index - 1].getBoundingClientRect().bottom
            : Math.max(box(".lobby-role-identity").bottom, box(".lobby-profile-action-group").bottom);
          return rect.height > 0 && el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1
            && rect.left >= portrait.right - 1 && rect.right <= profile.right + 1
            && rect.top >= above - 1 && rect.bottom <= stats.top + 1;
        });
        return { textFits, lines: Math.round(summary.scrollHeight / lineHeight), anchors: {
          height: Math.round(profile.height), divider: Math.round(profile.bottom),
          summary: Math.round(summary.getBoundingClientRect().top),
          portrait: [portrait.top, portrait.bottom].map(Math.round), stats: Math.round(stats.top),
          rows: [...root.querySelectorAll(".lobby-profile-stat-row")].map(row => Math.round(row.getBoundingClientRect().top)),
          experience: Math.round(box(".lobby-growth-exp-bar").top), talents: Math.round(box(".lobby-talent-tree-pages").top),
        } };
      });
      const normal = await measure();
      for (const count of [14, 4]) {
        if (count === 4) await page.locator('.lobby-role-rail .pager-arrow[data-delta="1"]').click();
        const cards = await page.locator(".lobby-role-card").all();
        expect(cards).toHaveLength(count);
        for (const card of cards) {
          const name = (await card.getAttribute("aria-label"))!;
          await card.click();
          expect(await card.getAttribute("aria-pressed"), name).toBe("true");
          const { textFits, lines, anchors } = await measure();
          expect(textFits, name).toBe(true);
          expect(lines, name).toBe(3);
          expect.soft(anchors, name).toEqual(normal.anchors);
        }
      }
    } finally { await page.close(); }
  }, 30_000);

  it.each([320, 390, 1440])("keeps the chosen card and the full special role descriptions visible at %spx", async width => {
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true });
    const url = server.resolvedUrls!.local[0]!;
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
    try {
      await page.goto(url);
      if (width <= 820) await page.locator('[data-ui-role-group="special"]').tap();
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
      if (width > 820) {
        expect(await pager.evaluateAll(arrows => arrows[0].getBoundingClientRect().top === arrows[1].getBoundingClientRect().top)).toBe(true);
      } else {
        expect(await pager.first().isVisible()).toBe(false);
        expect(await page.locator('[data-ui-role-group="special"]').getAttribute("aria-selected")).toBe("true");
      }
      await page.locator("[data-rewinder-special]").tap();
      const rule = page.locator(".rewinder-preview-card .lobby-normal-tree-detail:visible p").last();
      expect(await rule.textContent()).toContain("8月归档");
      const limit = page.locator(width > 820 ? ".lobby-detail-stage" : ".lobby-profile-main");
      const bounds = await limit.boundingBox();
      const line = await rule.boundingBox();
      expect(line!.y + line!.height).toBeLessThanOrEqual(bounds!.y + bounds!.height + 1);
      await strip.locator('[data-role-id="research-captain"]').tap();
      await page.locator('[data-tag-role-id="rich"]').tap();
      const effect = page.locator(".captain-tag-effects:visible p").last();
      expect(await effect.textContent()).toContain("非富可敌国成员");
      expect(await effect.evaluate(el => el.getBoundingClientRect().bottom
        <= el.closest(".lobby-talent-tree")!.getBoundingClientRect().bottom + 1)).toBe(true);
    } finally { await page.close(); }
  }, 30_000);

  it.each([[320, 568], [375, 667], [390, 844], [736, 414]])("keeps role groups aligned and paired actions below the introduction at %s×%s", async (width, height) => {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
    const url = server.resolvedUrls!.local[0]!;
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
    try {
      await page.goto(url);
      const tabs = page.locator('.lobby-role-tabs [role="tab"]');
      const cards = page.locator(".lobby-role-list .lobby-role-card");
      const upright = ["normal", "rich", "genius", "teacher-child", "social", "chosen"] as const;
      const groups = [
        ["upright", "正位", upright, 3],
        ["reversed", "逆位", upright.map(id => `${id}-reversed` as const), 3],
        ["special", "特殊", ["research-captain", "rewinder"], 2],
        ["cursed", "诅咒", ["special-finite-life", "special-fading-genius", "cursed-frail", "cursed-debt"], 2],
      ] as const;
      await tabs.first().waitFor();
      expect((await tabs.allTextContents()).map(text => text.replace(/\s+/g, ""))).toEqual(groups.map(([, label, ids]) => label + ids.length));
      if (width === 736) {
        expect(await page.evaluate(() => document.querySelector(".lobby-role-rail")!.getBoundingClientRect().right
          <= document.querySelector(".lobby-profile-art")!.getBoundingClientRect().left)).toBe(true);
      }
      for (const [group, label, ids, columns] of groups) {
        const tab = page.locator(`[data-ui-role-group="${group}"]`);
        if (group !== "upright") await tab.tap();
        expect(await tab.getAttribute("aria-selected")).toBe("true");
        expect(await cards.evaluateAll(nodes => nodes.map(node => node.dataset.roleId))).toEqual(ids);
        const rects = await cards.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
        for (const [index, rect] of rects.entries()) {
          expect(rect.left).toBeGreaterThanOrEqual(0);
          expect(rect.right).toBeLessThanOrEqual(width);
          expect(rect.height).toBeGreaterThanOrEqual(44);
          expect(rect.left).toBeCloseTo(rects[index % columns].left);
          expect(rect.top).toBeCloseTo(rects[index - index % columns].top);
          if (index % columns) expect(rect.left).toBeGreaterThanOrEqual(rects[index - 1].right);
          if (index >= columns) expect(rect.top).toBeGreaterThanOrEqual(rects[index - columns].bottom);
        }
        for (const id of ids) {
          const button = page.locator(`.lobby-role-card[data-role-id="${id}"]`);
          await button.tap();
          expect(await button.getAttribute("aria-pressed")).toBe("true");
          expect(await button.getAttribute("aria-label")).toContain(getRoleDefinition(id).name);
          expect(await page.locator(".lobby-profile-art-name").innerText()).toBe(getRoleDefinition(id).name);
          const summary = page.locator(".lobby-profile-summary");
          expect(await summary.innerText()).toBe(getRoleProfileSummary(id));
          expect(await summary.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth
            && [...document.querySelectorAll(".lobby-role-list, .lobby-profile-summary, .lobby-unlock-goal")].every(el =>
              el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)), `overflow for ${id}`).toBe(true);
          const playable = id === "normal" || group === "cursed";
          expect(await page.locator(".lobby-role-status").innerText()).toBe(`${playable ? "已选" : "预览"} · ${label}`);
          expect(await page.locator(".lobby-start-button").isEnabled()).toBe(playable);
          expect(await page.locator("#lobby-unlock-goal").isVisible()).toBe(!playable);
          if (playable) expect(await page.locator('[data-action="start-game"]').getAttribute("data-role-id")).toBe(id);
          // Short phones may scroll to see the buttons. Never put them ahead of the introduction.
          const actions = page.locator(".lobby-profile-action-group");
          if (width <= 375) await actions.scrollIntoViewIfNeeded();
          expect(await actions.evaluate(el => {
            const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
            const replay = box(".lobby-official-replays-button");
            const start = box(".lobby-start-button");
            const goal = document.querySelector("#lobby-unlock-goal")?.getBoundingClientRect();
            return el.getBoundingClientRect().top >= Math.max(box(".lobby-profile-summary").bottom, box(".lobby-portrait-card").bottom)
              && Math.abs(replay.top - start.top) <= 1 && replay.right <= start.left
              && [replay, start].every(rect => rect.height >= 44 && rect.top >= 0 && rect.bottom <= innerHeight
                && rect.left >= 0 && rect.right <= innerWidth)
              && (!goal || goal.top >= start.bottom);
          }), id).toBe(true);
        }
      }
    } finally { await page.close(); }
  }, 30_000);

  it.each([390, 1440])("opens a locked portrait without changing the selection and restores focus at %spx", async width => {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: width === 390 ? "reduce" : "no-preference" });
    const url = server.resolvedUrls!.local[0]!;
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
    try {
      await page.goto(url);
      if (width <= 820) {
        await page.locator('[data-ui-role-group="upright"]').press("ArrowRight");
        expect(await page.locator('.lobby-role-tabs [aria-selected="true"]:focus').getAttribute("data-ui-role-group")).toBe("reversed");
        expect(await page.locator('[data-action="start-game"]').getAttribute("data-role-id")).toBe("normal");
      }
      await page.locator('.lobby-role-card[data-role-id="normal-reversed"]').click();
      const portrait = page.locator(".lobby-profile-art > button.lobby-portrait-card");
      const dialog = page.locator("dialog.lobby-portrait-dialog[open]");
      const image = portrait.locator("img");
      const src = await image.getAttribute("src");
      expect(await portrait.getAttribute("data-portrait-tone")).toBe("reversed");
      await portrait.press("Enter");
      await dialog.waitFor();
      const art = dialog.locator('[data-portrait-tone="reversed"]');
      expect(await art.evaluate(el => getComputedStyle(el, "::after").animationName)).toBe(width === 390 ? "none" : "lobby-portrait-sheen-a");
      const enlarged = art.locator("img");
      await enlarged.evaluate((image: HTMLImageElement) => image.decode());
      expect(await enlarged.getAttribute("src")).toBe(src);
      expect((await enlarged.boundingBox())!.width).toBeGreaterThan((await image.boundingBox())!.width);
      expect(await dialog.locator(".lobby-portrait-frame").isVisible()).toBe(true);
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await expect.poll(() => portrait.evaluate(el => el === document.activeElement)).toBe(true);
      await portrait.click();
      await dialog.locator("[data-ui-close-portrait]").click();
      await dialog.waitFor({ state: "hidden" });
      expect(await page.locator(".lobby-role-card.is-selected").getAttribute("data-role-id")).toBe("normal-reversed");
      expect(await page.locator("#lobby-unlock-goal").innerText()).toContain("获得电动按摩椅");
      expect(await page.locator(".lobby-start-button").isDisabled()).toBe(true);
    } finally { await page.close(); }
  }, 30_000);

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
