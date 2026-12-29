import { mkdir } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { createDefaultAccountProfile } from "../src/core/v2-lobby";
import { saveAccountProfile } from "../src/core/v2-account-storage";
import type { createStore } from "../src/core/v2-store";
import { createInitialState } from "../src/core/v2-engine";
import { executeReplayCommand } from "../src/core/v2-run-replay";
import { captureAcademicYear } from "../src/core/v2-rewinder-academic-record";
import { renderSetupScreen } from "../src/app/v2-render-setup-screen";
import type { AccountProfile } from "../src/core/v2-types";

type PreviewWindow = typeof window & { previewStore: ReturnType<typeof createStore> };

function rewardedAccount() {
  const account = createDefaultAccountProfile();
  for (const role of ["special-finite-life", "special-fading-genius", "cursed-frail", "cursed-debt"] as const) {
    const key = role + ":curse-extreme-phd";
    account.roleProgress[role].unlockedAchievementIds.push(key);
    account.achievementUnlockedAt[key] = new Date().toISOString();
  }
  return account;
}

describe("cursed difficulty preview, direct challenge and extreme rewards", () => {
  let server: ViteDevServer;
  let browser: Browser;
  beforeAll(async () => {
    server = await createServer({ base: "/", mode: "test", logLevel: "error",
      cacheDir: "node_modules/.vite-curse-preview-test",
      server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
      plugins: [{ name: "observe-preview-store", transform(code, id) {
        if (id.replaceAll("\\", "/").endsWith("/src/app/v2-bootstrap.ts")) {
          return code.replace("const store = createStore();", "const store = createStore(); window.previewStore = store;");
        }
      } }],
    });
    await server.listen();
    browser = await chromium.launch();
  }, 30_000);
  afterAll(async () => { await browser?.close(); await server?.close(); });

  it("offers rewards only for eligible fresh starts", () => {
    const state = createInitialState();
    const profile = rewardedAccount();
    expect(renderSetupScreen(state, createDefaultAccountProfile())).not.toContain("data-ui-extreme-rewards");
    const resume = renderSetupScreen(state, profile, "announcements", 0, [0], 0, undefined, true);
    expect(resume).toContain("沿用存档");
    expect(resume).not.toContain("data-ui-extreme-rewards");
    profile.selectedLobbyRoleId = "cursed-frail";
    profile.roleProgress["cursed-frail"].unlocked = true;
    expect(renderSetupScreen(state, profile)).not.toContain("lobby-extreme-rewards");
    profile.selectedLobbyRoleId = "rewinder";
    profile.roleProgress.rewinder.unlocked = true;
    expect(renderSetupScreen(state, profile)).toContain("data-ui-extreme-rewards");
    const first = executeReplayCommand(state, { kind: "action", actionId: "start-game", payload: { roleId: "rewinder" } });
    first.month = first.totalMonths = 12;
    profile.rewinderAcademicArchive = { version: 1, years: { 1: captureAcademicYear(first) } };
    const later = renderSetupScreen(state, profile);
    expect(later).toContain("承接上学年");
    expect(later).not.toContain("data-ui-extreme-rewards");
  });

  async function setupPage(viewport: { width: number; height: number }, profile: AccountProfile) {
    const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
    const url = server.resolvedUrls!.local[0]!;
    const origin = new URL(url).origin;
    await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const stored: Record<string, string> = {};
    saveAccountProfile(profile, { getItem: key => stored[key] ?? null, setItem: (key, value) => { stored[key] = value; } });
    await context.addInitScript(values => {
      for (const [key, value] of Object.entries(values)) if (!localStorage.getItem(key)) localStorage.setItem(key, value);
    }, stored);
    return { context, url, page: await context.newPage() };
  }

  it.each([{ width: 1440, height: 1000 }, { width: 390, height: 844 }])("shows unlocked rewards and remembers the switch at $width px", async viewport => {
    const { context, url, page } = await setupPage(viewport, rewardedAccount());
    try {
      await page.goto(url);
      const toggle = page.getByRole("switch", { name: "极限奖励" });
      expect(await toggle.getAttribute("aria-checked")).toBe("true");
      const labels = page.locator("#lobby-extreme-unlocks span");
      expect(await labels.allTextContents()).toHaveLength(4);
      expect(await labels.evaluateAll(nodes => nodes.every(node => {
        const box = node.getBoundingClientRect();
        return box.width > 0 && box.left >= 0 && box.right <= window.innerWidth;
      }))).toBe(true);
      await page.waitForLoadState("networkidle");
      const boundary = viewport.width > 820 ? ".lobby-detail-stage" : ".lobby-profile-main";
      if (viewport.width > 820) {
        const position = () => page.locator(".lobby-profile-top").evaluate(el => {
          const { top, bottom } = el.getBoundingClientRect();
          return [top, bottom].map(Math.round);
        });
        const original = await position();
        await page.locator('.lobby-role-card[data-role-id="research-captain"]').click();
        expect(await toggle.count()).toBe(0);
        expect(await position()).toEqual(original);
        await page.locator('.lobby-role-card[data-role-id="normal"]').click();
        expect(await toggle.count()).toBe(1);
        expect(await position()).toEqual(original);
      }
      expect(await page.locator(".lobby-normal-tree-detail:visible p").evaluate((node, boundary) =>
        node.getBoundingClientRect().bottom <= node.closest(boundary)!.getBoundingClientRect().bottom + 1, boundary)).toBe(true);
      await mkdir("work/curse-preview", { recursive: true });
      await page.screenshot({ path: `work/curse-preview/${viewport.width}-rewards.png`, fullPage: true, animations: "disabled" });
      await toggle.click();
      expect(await toggle.getAttribute("aria-checked")).toBe("false");
      await page.reload();
      expect(await toggle.getAttribute("aria-checked")).toBe("false");
      expect(await labels.allTextContents()).toHaveLength(4);
      const enable = viewport.width > 820;
      if (enable) {
        await toggle.press("Space");
        expect(await toggle.getAttribute("aria-checked")).toBe("true");
      }
      await page.locator('[data-action="start-game"]').click();
      const skip = page.locator("[data-ui-start-without-talents]");
      if (await skip.isVisible()) await skip.click();
      await expect.poll(() => page.evaluate(() => (window as PreviewWindow).previewStore.getState().phase)).toBe("playing");
      expect(await page.evaluate(() => (window as PreviewWindow).previewStore.getState().extremeRewards ?? []))
        .toEqual(enable ? ["finite", "genius", "frail", "debt"] : []);
    } finally { await context.close(); }
  }, 60_000);

  it.each([{ width: 1440, height: 1000 }, { width: 390, height: 844 }])("previews every difficulty and starts extreme at $width px", async viewport => {
    const profile = createDefaultAccountProfile();
    profile.selectedLobbyRoleId = "cursed-frail";
    const { context, url, page } = await setupPage(viewport, profile);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    try {
      await page.goto(url);
      for (const difficulty of [1, 2, 3, 4, 5]) {
        const node = page.locator(`[data-curse-difficulty="${difficulty}"]`);
        await node.click();
        await expect.poll(() => node.getAttribute("aria-pressed")).toBe("true");
        const detail = page.locator(`.lobby-normal-tree-detail[data-detail-index="${difficulty - 1}"]`);
        expect(await detail.isVisible()).toBe(true);
        const statistics = page.locator('[data-role-stat="global-completed-runs"], [data-role-stat="global-played-runs"], [data-role-stat="phd-rate"]');
        expect(await statistics.count()).toBe(3);
        expect(await statistics.evaluateAll(nodes => nodes.map(node => node.getAttribute("data-stat-curse-difficulty")))).toEqual(Array(3).fill(String(difficulty)));
        expect(await page.locator(".lobby-start-button").isDisabled()).toBe(false);
      }
      const rings = await page.locator("[data-curse-difficulty] .lobby-talent-tree-node-ring").evaluateAll(nodes =>
        nodes.map(node => node.getBoundingClientRect().toJSON()));
      expect(rings).toHaveLength(5);
      for (const [i, ring] of rings.entries()) {
        expect(ring.width).toBeGreaterThan(0);
        expect(Math.abs(ring.y - rings[0].y)).toBeLessThan(3);
        if (i > 0) expect(ring.left).toBeGreaterThan(rings[i - 1].right);
      }
      await mkdir("work/curse-preview", { recursive: true });
      await page.screenshot({ path: `work/curse-preview/${viewport.width}-extreme.png`, fullPage: true, animations: "disabled" });
      await page.reload();
      await expect.poll(() => page.locator('[data-curse-difficulty="5"]').getAttribute("aria-pressed")).toBe("true");
      await page.locator('[data-action="start-game"]').click();
      await expect.poll(() => page.evaluate(() => (window as PreviewWindow).previewStore.getState().phase)).toBe("playing");
      expect(await page.evaluate(() => (window as PreviewWindow).previewStore.getState().curseState?.difficulty)).toBe(5);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  }, 60_000);
});
