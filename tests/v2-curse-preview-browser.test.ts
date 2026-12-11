import { mkdir } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { createDefaultAccountProfile } from "../src/core/v2-lobby";
import { saveAccountProfile } from "../src/core/v2-account-storage";
import type { createStore } from "../src/core/v2-store";

type PreviewWindow = typeof window & { previewStore: ReturnType<typeof createStore> };

describe("cursed difficulty preview and direct challenge", () => {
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

  it.each([true])("previews all difficulties and starts hell only when role is owned (%s)", async owned => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
    const url = server.resolvedUrls!.local[0]!;
    const origin = new URL(url).origin;
    await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const profile = createDefaultAccountProfile();
    profile.selectedLobbyRoleId = "cursed-frail";
    profile.roleProgress["cursed-frail"].unlocked = owned;
    const stored: Record<string, string> = {};
    saveAccountProfile(profile, { getItem: key => stored[key] ?? null, setItem: (key, value) => { stored[key] = value; } });
    await context.addInitScript(values => {
      for (const [key, value] of Object.entries(values)) if (!localStorage.getItem(key)) localStorage.setItem(key, value);
    }, stored);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    try {
      await page.goto(url);
      for (const difficulty of [1, 2, 3, 4]) {
        const node = page.locator(`[data-curse-difficulty="${difficulty}"]`);
        await node.click();
        await expect.poll(() => node.getAttribute("aria-pressed")).toBe("true");
        const detail = page.locator(`.lobby-normal-tree-detail[data-detail-index="${difficulty - 1}"]`);
        expect(await detail.isVisible()).toBe(true);
        const statistics = page.locator('[data-role-stat="global-completed-runs"], [data-role-stat="global-played-runs"], [data-role-stat="phd-rate"]');
        expect(await statistics.count()).toBe(3);
        expect(await statistics.evaluateAll(nodes => nodes.map(node => node.getAttribute("data-stat-curse-difficulty")))).toEqual(Array(3).fill(String(difficulty)));
        expect(await page.locator(".lobby-start-button").isDisabled()).toBe(!owned);
      }
      if (!owned) expect(await page.locator(".lobby-start-button").textContent()).toContain("未解锁");
      await mkdir("work/curse-preview", { recursive: true });
      await page.screenshot({ path: `work/curse-preview/${owned ? "owned" : "locked"}-hell.png`, fullPage: true, animations: "disabled" });
      await page.reload();
      await expect.poll(() => page.locator('[data-curse-difficulty="4"]').getAttribute("aria-pressed")).toBe("true");
      if (owned) {
        await page.locator('[data-action="start-game"]').click();
        await expect.poll(() => page.evaluate(() => (window as PreviewWindow).previewStore.getState().phase)).toBe("playing");
        expect(await page.evaluate(() => (window as PreviewWindow).previewStore.getState().curseState?.difficulty)).toBe(4);
      } else {
        await page.evaluate(() => (window as PreviewWindow).previewStore.dispatch("start-game", { roleId: "cursed-frail" }));
        expect(await page.evaluate(() => (window as PreviewWindow).previewStore.getState().phase)).toBe("setup");
      }
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  }, 60_000);
});
