import { describe, expect, it } from "vitest";
import { saveAccountProfile, loadAccountProfile } from "../src/core/v2-account-storage";
import { getExtremeRewards } from "../src/core/v2-extreme-rewards";
import { createDefaultAccountProfile } from "../src/core/v2-lobby";
import { captureReplayRecording, parseReplayRecording, serializeReplayRecording, verifyReplayRecording } from "../src/core/v2-local-replay";
import { createMemoryRunSaveAdapter, createRunSaveRepository, validateRunSaveRecord } from "../src/core/v2-run-saves";
import { createStore } from "../src/core/v2-store";

function completedAccount() {
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
  const account = createDefaultAccountProfile();
  const role = "special-finite-life";
  const key = role + ":curse-extreme-phd";
  account.roleProgress[role].unlockedAchievementIds.push(key);
  account.achievementUnlockedAt[key] = "2026-12-20T12:00:00.000Z";
  account.achievementRewardedIds = [key];
  saveAccountProfile(account, storage);
  return storage;
}

describe("extreme completion bonuses across accounts, saves and recordings", () => {
  it("applies old completions once and freezes the selected bonus in the recording", async () => {
    const storage = completedAccount();
    const saves = createRunSaveRepository({ storage: null, adapter: createMemoryRunSaveAdapter() });
    const store = createStore({ storage, saves });
    await store.ready();
    expect(getExtremeRewards(store.getLobbyState(), "normal").map(r => r.id)).toEqual(["finite"]);
    expect(getExtremeRewards(store.getLobbyState(), "cursed-debt")).toEqual([]);
    store.dispatch("start-game", { roleId: "normal", extremeRewards: ["debt"] });
    expect(store.getState().extremeRewards).toEqual(["finite"]);
    expect(store.setExtremeRewardsDisabled(true)).toBe(false);
    const saved = structuredClone(saves.get("normal")!);
    expect(validateRunSaveRecord(saved)).toBe(true);
    saved.latest.state.extremeRewards = ["debt"];
    expect(validateRunSaveRecord(saved)).toBe(false);
    const run = store.getLocalReplayCapture()!;
    const recording = captureReplayRecording(run.replay, run.state);
    const parsed = parseReplayRecording(serializeReplayRecording(recording));
    const final = await verifyReplayRecording(parsed);
    expect(final.extremeRewards).toEqual(["finite"]);
    expect(final.player).toEqual(run.state.player);
    const command = parsed.replay.commands[0]!;
    if (command.kind !== "action") throw new Error("Missing start");
    command.payload.extremeRewards = ["finite", "finite"];
    expect(() => serializeReplayRecording(parsed)).toThrow();
    command.payload.extremeRewards = ["finite"];
    command.ruleset = "20261220-r75";
    expect(() => serializeReplayRecording(parsed)).toThrow();
  });

  it("remembers the switch without erasing achievements or accepting a caller's extra reward", async () => {
    const storage = completedAccount();
    const store = createStore({ storage });
    await store.ready();
    expect(store.setExtremeRewardsDisabled(true)).toBe(true);
    const profile = loadAccountProfile(storage).account;
    expect(profile.extremeRewardsDisabled).toBe(true);
    expect(getExtremeRewards(profile, "normal")).toHaveLength(1);
    const restored = createStore({ storage });
    await restored.ready();
    restored.dispatch("start-game", { roleId: "normal", extremeRewards: ["finite"] });
    expect(restored.getState().extremeRewards).toBeUndefined();
  });
});
