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

  it.each([{ width: 1440, height: 1000 }, { width: 390, height: 844 }])("previews every difficulty and starts extreme at $width px", async viewport => {
    const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
    const url = server.resolvedUrls!.local[0]!;
    const origin = new URL(url).origin;
    await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const profile = createDefaultAccountProfile();
    profile.selectedLobbyRoleId = "cursed-frail";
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
