import { mkdir, readFile } from "node:fs/promises";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import manifest from "../src/app/v2-official-replay-manifest.json";
import type { ReplayRecording } from "../src/core/v2-local-replay";

describe("replay guide and aggregate play counts", () => {
  let server: ViteDevServer;
  let browser: Browser;
  beforeAll(async () => {
    server = await createServer({ configFile: false, logLevel: "error", define: { __LOCAL_PLAYGROUND__: false }, optimizeDeps: { entries: ["index.html"] },
      server: { host: "127.0.0.1", port: 0, hmr: false, watch: null }, plugins: [{ name: "mock-production-replay-stats", transform(code, id) {
        if (id.replaceAll("\\", "/").endsWith("/src/app/v2-official-replay-stats.ts")) return code
          .replace("options.enabled ?? import.meta.env.PROD", "options.enabled ?? true")
          .replace("options.writeEnabled ?? isRemoteWriteEnabled()", "options.writeEnabled ?? true");
      } }],
    });
    await server.listen();
    browser = await chromium.launch({ args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"] });
    await mkdir("artifacts/replay-guide", { recursive: true });
  }, 30_000);
  afterAll(async () => { await browser?.close(); await server?.close(); });

  it.each([390, 1440])("opens the AI cup from the lobby, plays and returns at %i px", async width => {
    const page = await browser.newPage({ viewport: { width, height: 920 } });
    await page.route("**/*.supabase.co/**", route => route.fulfill({ json: {} }));
    try {
      await page.goto(server.resolvedUrls!.local[0]!, { waitUntil: "domcontentloaded" });
      const link = page.locator(".lobby-cup-link");
      await link.waitFor();
      await page.screenshot({ path: `artifacts/replay-guide/lobby-cup-${width}.png` });
      const url = await link.evaluate((a: HTMLAnchorElement) => a.href);
      await page.goto(url, { waitUntil: "domcontentloaded" });
      const play = page.locator('[data-replay-open="official-normal-astra-phd-60"]');
      await play.waitFor();
      expect(await page.locator(".replay-cup").textContent()).toContain("33.03");
      expect(await page.locator(".replay-cup a[href='./ai-grad.html']").count()).toBe(1);
      expect(await page.locator(".replay-cup a[href$='ai-grad-challenge.zip']").count()).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: `artifacts/replay-guide/cup-${width}.png`, fullPage: true });
      await play.click();
      await page.locator("[data-replay-library]").click();
      await play.waitFor();
      expect(await page.locator(".replay-source-tabs [aria-current]").textContent()).toBe("AI 读研大赛");
      await page.locator(".replay-source-tabs a").first().click();
      await page.locator("[data-replay-role]").first().waitFor();
    } finally { await page.close(); }
  }, 60_000);

  it.each(manifest)("plays $id through enrollment and returns to its role", async ({ id, roleId }) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 1000 } });
    await page.route("**/*.supabase.co/**", route => route.fulfill({ json: {} }));
    try {
      await page.goto(`${server.resolvedUrls!.local[0]}?replay=${id}`);
      await page.locator('[data-replay-play][aria-label="暂停"]').waitFor();
      await page.locator('[data-replay-speed]').selectOption('8');
      await page.waitForFunction(() => Number(document.querySelector<HTMLInputElement>('[data-replay-seek]')?.value) > 7);
      expect(await page.locator('[data-replay-play]').getAttribute('aria-label')).toBe('暂停');
      expect(await page.locator('.replay-viewer').textContent()).not.toContain('找不到操作按钮');
      await page.locator('[data-replay-library]').click();
      await page.locator('[data-replay-role][aria-pressed="true"]').waitFor();
      expect(await page.locator('[data-replay-role][aria-pressed="true"]').getAttribute("data-replay-role")).toBe(roleId);
      expect(await page.locator(`[data-replay-card="${id}"]`).count()).toBe(1);
    } finally { await page.close(); }
  }, 30_000);

  it.each([
    ["official-finite-life-extreme-phd-10", "buy-shop-item", '[data-shop-item-id="monitor"]'],
    ["official-debt-hell-phd-7", "repay-debt", '[data-delta="2"]'],
  ])("previews %s's first %s before executing it", async (id, action, selector) => {
    const entry = manifest.find(item => item.id === id)!;
    const data: ReplayRecording = JSON.parse(await readFile(`public/official-replays/${entry.file}`, "utf8"));
    const index = data.replay.commands.findIndex(cmd => cmd.kind === 'action' && cmd.actionId === action);
    expect(index).toBeGreaterThan(0);
    const page = await browser.newPage({ viewport: { width: 390, height: 1000 } });
    await page.route("**/*.supabase.co/**", route => route.fulfill({ json: {} }));
    try {
      await page.goto(`${server.resolvedUrls!.local[0]}?replay=${id}`);
      await page.locator('[data-replay-play][aria-label="暂停"]').click();
      // Input updates the label immediately. Wait for the new slider rendered
      // from the resolved replay state before requesting the next click cue.
      await page.locator('[data-replay-seek]').evaluate((slider: HTMLInputElement, step) => {
        slider.value = String(step);
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        slider.dispatchEvent(new Event('change', { bubbles: true }));
      }, index);
      await page.locator(`[data-replay-seek][value="${index}"]`).waitFor();
      await page.locator('[data-replay-speed]').selectOption('0.5');
      await page.locator('[data-replay-single-step]').click();
      const cue = page.locator(`.replay-click-target[data-action="${action}"]${selector}`);
      await cue.waitFor({ timeout: 8000 });
      if (action === 'repay-debt') expect(await cue.textContent()).toContain('-2金');
      await page.waitForFunction(i => Number(document.querySelector<HTMLInputElement>('[data-replay-seek]')?.value) === i + 1, index);
    } finally { await page.close(); }
  }, 30_000);

  it("shows a curse count and sends its canonical counter key only once", async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 1000 } });
    const id = "official-finite-life-hell-phd-11", statsId = "official-special-finite-life-phd-0";
    const writes: unknown[] = [];
    await page.route("**/*.supabase.co/**", route => {
      const isRead = route.request().url().includes('/get_');
      if (!isRead) writes.push(route.request().postDataJSON());
      return route.fulfill({ json: isRead ? { [statsId]: 8 } : 9 });
    });
    try {
      await page.goto(`${server.resolvedUrls!.local[0]}?replay=official`);
      await page.locator('[data-replay-role="special-finite-life"]').click();
      await page.locator(`[data-replay-plays="${id}"]`).getByText("播放 8", { exact: true }).waitFor();
      await page.locator(`[data-replay-open="${id}"]`).click();
      await page.locator('[data-replay-seek]').waitFor();
      await expect.poll(() => writes.length).toBe(1);
      expect(writes).toEqual([{ p_replay_id: statsId }]);
      await page.locator('[data-replay-library]').click();
      await page.locator(`[data-replay-plays="${id}"]`).getByText("播放 9", { exact: true }).waitFor();
      await page.locator(`[data-replay-open="${id}"]`).click();
      await page.locator('[data-replay-seek]').waitFor();
      await page.locator('[data-replay-library]').click();
      expect(writes).toEqual([{ p_replay_id: statsId }]);
    } finally { await page.close(); }
  }, 30_000);

  it.each([390, 1440])("shows compact routes and counts only successful official opens at %s px", async width => {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    const id = "official-normal-phd-10";
    const requests: { name: string; body: unknown }[] = [];
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*.supabase.co/**", route => {
      const name = new URL(route.request().url()).pathname.split("/").at(-1)!;
      requests.push({ name, body: route.request().postDataJSON() });
      return route.fulfill({ json: name.startsWith("get_") ? { [id]: 12 } : 13 });
    });
    try {
      await page.goto(`${server.resolvedUrls!.local[0]}?replay=official`, { waitUntil: "domcontentloaded" });
      await page.locator(`[data-replay-plays="${id}"]`).getByText("播放 12", { exact: true }).waitFor();
      expect(await page.locator("h1").textContent()).toBe("录像与攻略");
      expect(await page.locator('[data-replay-route="phd-20"]').count()).toBe(0);
      expect(await page.locator('.replay-source-tabs a').allTextContents()).toEqual(["官方录像攻略", "AI 读研大赛", "本地录像"]);
      expect(await page.locator('[data-replay-role]').allTextContents()).toEqual(["大多数", "天才迟暮", "体弱多病", "有限人生", "寒门负重"]);
      for (const role of new Set(manifest.map(entry => entry.roleId))) {
        await page.locator(`[data-replay-role="${role}"]`).click();
        const entries = manifest.filter(entry => entry.roleId === role);
        const titles = await page.locator('.replay-card-strategy').allTextContents();
        expect(titles).toEqual(entries.map(entry => entry.strategy));
        expect(new Set(titles).size).toBe(role === 'normal' ? 4 : 2);
        if (role === 'normal') expect(titles.some(title => title.includes('高分') && title.includes('Astra'))).toBe(true);
        else expect(titles).toEqual(expect.arrayContaining([expect.stringContaining("地狱"), expect.stringContaining("极限")]));
        for (const entry of entries) {
          const card = page.locator(`[data-replay-card="${entry.id}"]`);
          expect(await card.locator('.replay-card-status').textContent()).toBe(entry.degree === "phd" ? "博士毕业" : "硕士毕业");
          expect(await card.locator('[data-replay-build]').textContent()).toBe(role === 'normal' ? `${entry.metrics.talentPoints}天赋点` : '无天赋点');
          expect(await card.locator('.replay-card-note').textContent()).toContain(entry.note);
          expect(await card.locator('[data-replay-open]').getAttribute('aria-label')).toContain(entry.strategy);
          expect(await card.locator('[data-replay-export]').getAttribute('aria-label')).toContain(entry.strategy);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
        await page.screenshot({ path: `artifacts/replay-guide/${role === 'normal' ? 'official' : role}-${width}.png`, fullPage: true });
      }
      await page.locator('[data-replay-role="normal"]').click();
      expect(requests).toHaveLength(1);
      await page.locator(`[data-replay-open="${id}"]`).click();
      await page.locator("[data-replay-seek]").waitFor();
      await page.locator('[data-replay-play][aria-label="暂停"]').waitFor();
      await page.waitForFunction(() => Number(document.querySelector<HTMLInputElement>("[data-replay-seek]")?.value) > 1);
      await expect.poll(() => requests.filter(r => r.name.startsWith("record_")).length).toBe(1);
      expect(requests.at(-1)?.body).toEqual({ p_replay_id: id });
      await page.locator("[data-replay-library]").click();
      await page.locator(`[data-replay-plays="${id}"]`).getByText("播放 13", { exact: true }).waitFor();
      await page.locator(`[data-replay-open="${id}"]`).click();
      await page.locator("[data-replay-seek]").waitFor();
      await page.locator("[data-replay-library]").click();
      expect(requests.filter(r => r.name.startsWith("record_"))).toHaveLength(1);
      await page.locator('.replay-source-tabs a[href*="library"]').click();
      await page.locator("[data-replay-import]").waitFor();
      expect(await page.locator('.replay-source-tabs [aria-current="page"]').textContent()).toBe("本地录像");
      expect(requests).toHaveLength(2);
      await page.screenshot({ path: `artifacts/replay-guide/player-${width}.png`, fullPage: true });
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  }, 40_000);
});
