import { describe, expect, it } from "vitest";
import { CURSED_ROLE_IDS, getMonthEndIllnessDelta, isCursedRole } from "../src/core/v2-curse-system";
import { createInitialState, dispatchAction } from "../src/core/v2-engine";
import { collectIllnessEventForMonth } from "../src/core/v2-event-scheduler";
import { EXTREME_REWARD_IDS, type ExtremeRewardId } from "../src/core/v2-extreme-rewards";
import { getRoleOptions } from "../src/core/v2-progression";
import { normalizeRoleTalentIllnessProbability } from "../src/core/v2-random-event-rules";
import { captureAcademicYear } from "../src/core/v2-rewinder-academic-record";
import { withGameplayRuleset } from "../src/core/v2-rule-context";
import type { DispatchPayload, RoleId } from "../src/core/v2-types";

function start(roleId: RoleId, extremeRewards?: ExtremeRewardId[], options: DispatchPayload = {}) {
  const initial = createInitialState();
  initial.randomState = { seed: 108, cursor: 0 };
  return dispatchAction(initial, "start-game", { roleId, extremeRewards, ...options });
}

describe("extreme rewards at enrollment", () => {
  it.each(getRoleOptions().map(role => role.id).filter(id => !isCursedRole(id)))(
    "adds fixed starting attributes exactly once for %s", role => {
      const base = start(role);
      const run = start(role, ["debt", "genius", "frail", "finite", "debt", "unknown"] as ExtremeRewardId[]);
      expect(run.extremeRewards).toEqual(EXTREME_REWARD_IDS);
      expect(run.player).toEqual({ ...base.player, san: base.player.san + 2,
        research: base.player.research + 1, money: base.player.money + 3 });
      expect(run.sanCap).toBe(base.sanCap + 2);
      expect(run.totalResearchScore).toBe(base.totalResearchScore);
    });

  it.each(CURSED_ROLE_IDS)("does not grant any rewards to %s", role => {
    expect(start(role, [...EXTREME_REWARD_IDS])).toStrictEqual(start(role));
  });

  it("leaves the original state shape for empty, invalid or pre-r76 rewards", () => {
    const base = start("normal");
    expect(base).not.toHaveProperty("extremeRewards");
    expect(start("normal", [])).toStrictEqual(base);
    expect(start("normal", ["unknown"] as unknown as ExtremeRewardId[])).toStrictEqual(base);
    withGameplayRuleset("20261220-r75", () => {
      expect(start("normal", [...EXTREME_REWARD_IDS])).toStrictEqual(start("normal"));
    });
  });

  it("keeps just the chosen reward on restart and clears it on reset", () => {
    const base = start("normal");
    const run = start("normal", ["debt"]);
    expect(run.player).toEqual({ ...base.player, money: base.player.money + 3 });
    const replay = dispatchAction(run, "restart-game");
    expect(replay.extremeRewards).toEqual(["debt"]);
    expect(replay.player).toEqual(run.player);
    expect(dispatchAction(run, "reset-game")).not.toHaveProperty("extremeRewards");
  });

  it("does not re-grant opening attributes when inheriting a rewinder year", () => {
    const run = start("rewinder", [...EXTREME_REWARD_IDS]);
    const record = captureAcademicYear({ ...run, totalMonths: 12, month: 12 });
    const options = { rewinderStartYear: 2, rewinderAcademicArchive: { version: 1 as const, years: { 1: record } } };
    const inherited = start("rewinder", [...EXTREME_REWARD_IDS], options);
    expect(inherited.totalMonths).toBe(13);
    expect(inherited).toStrictEqual(start("rewinder", undefined, options));
  });
});

describe("first-year illness immunity", () => {
  it("skips rolls and positive illness buildup through month 12, then resumes in month 13", () => {
    const opening = start("normal", ["frail"]);
    expect(opening.totalMonths).toBe(0);
    const enrolled = dispatchAction({ ...opening, eventQueue: [] }, "next-month");
    expect(enrolled.totalMonths).toBe(1);
    const lowSan = { ...enrolled, player: { ...enrolled.player, san: 3 }, illnessProbability: 100 };
    const control = { ...lowSan, extremeRewards: ["finite"] as ExtremeRewardId[] };
    expect(getMonthEndIllnessDelta(control)).toBe(4);
    expect(collectIllnessEventForMonth(control, () => 0)).toHaveLength(1);
    for (let month = 1; month <= 12; month++) {
      const state = { ...lowSan, totalMonths: month, month };
      expect(getMonthEndIllnessDelta(state)).toBe(0);
      expect(normalizeRoleTalentIllnessProbability(state, 100)).toBe(0);
      expect(collectIllnessEventForMonth(state, () => { throw Error("unexpected roll"); })).toEqual([]);
    }
    const september = dispatchAction({ ...lowSan, totalMonths: 12, month: 12, eventQueue: [] }, "next-month");
    expect(september.totalMonths).toBe(13);
    expect(september.illnessProbability).toBe(0);
    const unprotected = { ...september, player: lowSan.player, illnessProbability: 100 };
    expect(getMonthEndIllnessDelta(unprotected)).toBe(4);
    expect(normalizeRoleTalentIllnessProbability(unprotected, 100)).toBe(100);
    expect(collectIllnessEventForMonth(unprotected, () => 0)).toHaveLength(1);
    const october = dispatchAction({ ...september, player: lowSan.player, eventQueue: [] }, "next-month");
    expect(october.totalMonths).toBe(14);
    expect(october.illnessProbability).toBe(4);
  });

  it("preserves negative illness probability for the chosen role", () => {
    const chosen = start("chosen", ["frail"]);
    const protectedRun = { ...chosen, totalMonths: 1, player: { ...chosen.player, san: 20 },
      roleTalents: { levels: { "healthy-mind": 1 } } };
    expect(getMonthEndIllnessDelta(protectedRun)).toBe(-2);
    expect(normalizeRoleTalentIllnessProbability(protectedRun, -12)).toBe(-12);
    expect(normalizeRoleTalentIllnessProbability(protectedRun, 12)).toBe(0);
    expect(normalizeRoleTalentIllnessProbability(start("normal", ["frail"]), -12)).toBe(0);
  });
});
