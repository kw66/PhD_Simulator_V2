import { describe, expect, it } from "vitest";
import { normalizeRoleTalentIllnessProbability } from "../src/core/v2-random-event-rules";
import { createInitialState } from "../src/core/v2-engine";
import { createStartedGameState } from "../src/core/v2-engine-state-factory";
import { getMonthEndIllnessDelta, settleCurseMonthStart } from "../src/core/v2-curse-system";
import { CURRENT_GAMEPLAY_RULESET, withGameplayRuleset } from "../src/core/v2-rule-context";
import { createRunReplay, executeReplayCommand, replayStateDigest, verifyRunReplay, type ReplayCommand } from "../src/core/v2-run-replay";
import type { GameState } from "../src/core/v2-types";
import { getDesignedTalentNodes } from "../src/core/v2-role-talent-definitions";

const roles = ["special-finite-life", "special-fading-genius", "cursed-frail"] as const;

describe("curse rebalance and saved operation replay", () => {
  it.each([
    ["20261220-r74", 95, 7, 80, [99, 66, 33, 11]],
    ["20261220-r75", 80, 7.5, 70, [108, 72, 36, 12]],
  ] as const)("uses matching extreme values in gameplay and talent previews for %s", (ruleset, san, research, debt, deltas) => {
    withGameplayRuleset(ruleset, () => {
      const finite = createStartedGameState("special-finite-life", {}, 0, 5);
      expect([finite.player.san, finite.sanCap]).toEqual([san, san]);
      expect(createStartedGameState("special-fading-genius", {}, 0, 5).player.research).toBe(research);
      expect(createStartedGameState("cursed-debt", {}, 0, 5).curseState?.debt).toBe(debt);
      const frail = createStartedGameState("cursed-frail", {}, 0, 5);
      expect([5, 6, 12, 18].map(value =>
        getMonthEndIllnessDelta({ ...frail, totalMonths: 1, player: { ...frail.player, san: value } }))).toEqual(deltas);
      expect(getDesignedTalentNodes("special-finite-life")?.[4]?.effect).toContain(`总SAN ${san}；`);
      expect(getDesignedTalentNodes("special-fading-genius")?.[4]?.effect).toContain(`初始科研${research}；`);
      expect(getDesignedTalentNodes("cursed-debt")?.[4]?.effect).toContain(`初始债务${debt}；`);
      expect(getDesignedTalentNodes("cursed-frail")?.[4]?.effect).toContain(deltas.map(n => `+${n}%`).join("、"));
    });
  });

  it("caps the 108-point illness increase at 100 percent", () => {
    const frail = createStartedGameState("cursed-frail", {}, 0, 5);
    const low = { ...frail, totalMonths: 1, player: { ...frail.player, san: 5 } };
    expect(normalizeRoleTalentIllnessProbability(low, getMonthEndIllnessDelta(low))).toBe(100);
  });

  it.each([1, 2, 3, 4] as const)("retains r66 starts, copy and live save balances at tier %s", difficulty => {
    const old = withGameplayRuleset("20261120-r66", () => {
      const finite = createStartedGameState("special-finite-life", {}, 0, difficulty);
      const debt = createStartedGameState("cursed-debt", {}, 0, difficulty);
      expect(finite.player.san).toBe([300, 200, 150, 120][difficulty - 1]);
      expect(debt.curseState?.debt).toBe([30, 50, 70, 90][difficulty - 1]);
      expect(getDesignedTalentNodes("special-finite-life")?.[difficulty - 1]?.effect).toContain(`SAN ${finite.sanCap}；`);
      expect(getDesignedTalentNodes("cursed-debt")?.[difficulty - 1]?.effect).toContain(`债务${debt.curseState!.debt}；`);
      return { finite, debt };
    });
    expect(settleCurseMonthStart({ ...old.finite, totalMonths: 2 }).player.san).toBe(old.finite.player.san);
    expect(settleCurseMonthStart({ ...old.debt, totalMonths: 2 }).curseState?.debt).toBeCloseTo(old.debt.curseState!.debt * 1.02, 10);
  });
  it.each([1, 2, 3, 4] as const)("preserves r65 debt and applies new principal only at a new start, difficulty %s", difficulty => {
    const old = withGameplayRuleset("20261119-r65", () => {
      const state = createStartedGameState("cursed-debt", {}, 0, difficulty);
      expect(state.curseState?.debt).toBe([50, 70, 90, 110][difficulty - 1]);
      expect(getDesignedTalentNodes("cursed-debt")?.[difficulty - 1]?.effect).toBe(`初始债务${[50, 70, 90, 110][difficulty - 1]}；月利率2%`);
      return state;
    });
    const current = createStartedGameState("cursed-debt", {}, 0, difficulty);
    expect(current.curseState?.debt).toBe([10, 20, 30, 40][difficulty - 1]);
    expect(settleCurseMonthStart({ ...old, totalMonths: 2 }).curseState?.debt).toBeCloseTo(old.curseState!.debt * 1.02, 10);
    expect(settleCurseMonthStart({ ...current, totalMonths: 2 }).curseState?.debt).toBeCloseTo(current.curseState!.debt * 1.02, 10);
  });
  it.each(["20261119-r65", "20261120-r66", CURRENT_GAMEPLAY_RULESET] as const)("preserves finite-life hell opening and replay under %s", ruleset => {
    const expectedSan = ruleset === "20261119-r65" ? 100 : ruleset === "20261120-r66" ? 120 : 180;
    withGameplayRuleset(ruleset, () => {
      const state = createStartedGameState("special-finite-life", {}, 0, 4);
      expect(state.player.san).toBe(expectedSan);
      expect(state.sanCap).toBe(expectedSan);
      expect(getDesignedTalentNodes("special-finite-life")?.[3]?.effect).toBe(`总SAN ${expectedSan}；不可回复`);
    });
    const initial = createInitialState();
    initial.randomState = { seed: 1700000000, cursor: 0 };
    const command: ReplayCommand = { kind: "action", actionId: "start-game", payload: { roleId: "special-finite-life", curseDifficulty: 4 } };
    const started = executeReplayCommand(initial, command, ruleset);
    expect(started.player.san).toBe(expectedSan);
    const replay = createRunReplay(initial, started, command.payload);
    replay.ruleset = ruleset;
    replay.commands = [command];
    expect(verifyRunReplay(replay, { state: initial, index: 0 }, started)).not.toBeNull();
  });
  it.each([1, 2, 3, 4] as const)("preserves r54 starts and monthly illness at difficulty %s", difficulty => {
    withGameplayRuleset("20261024-r54", () => {
      const finite = createStartedGameState("special-finite-life", {}, 0, difficulty);
      expect(finite.player.san).toBe([300, 200, 120, 80][difficulty - 1]);
      const fading = createStartedGameState("special-fading-genius", {}, 0, difficulty);
      expect(fading.player.research).toBe([18, 16, 14, 12][difficulty - 1]);
      const debt = createStartedGameState("cursed-debt", {}, 0, difficulty);
      expect(debt.curseState?.debt).toBe([60, 80, 100, 120][difficulty - 1]);
      const frail = createStartedGameState("cursed-frail", {}, 0, difficulty);
      expect(getMonthEndIllnessDelta({ ...frail, totalMonths: 1 })).toBe(difficulty);
    });
    const frail = createStartedGameState("cursed-frail", {}, 0, difficulty);
    const highSan = { ...frail, totalMonths: 1, player: { ...frail.player, san: 18 } };
    for (const ruleset of ["20261025-r55", "20261119-r65", "20261218-r72"] as const) {
      withGameplayRuleset(ruleset, () => {
        expect(getMonthEndIllnessDelta(highSan)).toBe(difficulty - 2);
        expect(getDesignedTalentNodes("cursed-frail")?.[difficulty - 1]?.effect)
          .toContain(["、-1%", "、0%", "、+1%", "、+2%"][difficulty - 1]!);
      });
    }
    expect(getMonthEndIllnessDelta(highSan)).toBe(difficulty);
  });
  it.each([1, 2, 3, 4] as const)("retains the released starting and monthly rules for legacy difficulty %s", difficulty => {
    withGameplayRuleset("20261017-r5", () => {
      const finite = createStartedGameState("special-finite-life", {}, 0, difficulty);
      expect(finite.player.san).toBe([400, 300, 200, 100][difficulty - 1]);
      expect(finite.sanCap).toBe(finite.player.san);
      const fading = createStartedGameState("special-fading-genius", {}, 0, difficulty);
      expect(fading.player.research).toBe([20, 17, 14, 11][difficulty - 1]);
      expect(settleCurseMonthStart({ ...fading, totalMonths: 2, month: 2 }).player.research)
        .toBe([19.6, 16.4, 13.4, 10.2][difficulty - 1]);
      const frail = createStartedGameState("cursed-frail", {}, 0, difficulty);
      expect(getMonthEndIllnessDelta({ ...frail, totalMonths: 1, month: 1 })).toBe(0);
    });
    expect(createStartedGameState("special-finite-life", {}, 0, difficulty).player.san)
      .toBe([300, 240, 200, 180][difficulty - 1]);
  });

  it.each(roles)("reproduces a legacy %s opening and continues it under the new rules", roleId => {
    const initial = createInitialState();
    initial.randomState = { seed: 1700000000, cursor: 0 };
    const start: ReplayCommand = { kind: "action", actionId: "start-game", payload: { roleId, curseDifficulty: 1 } };
    const started = executeReplayCommand(initial, start, "20261017-r5");
    const replay = createRunReplay(initial, started, start.payload);
    replay.ruleset = "20261017-r5";
    replay.commands = [start];
    expect(verifyRunReplay(replay, { state: initial, index: 0 }, started)).not.toBeNull();

    // A trusted monthly checkpoint isolates mixed-version month settlement.
    const checkpoint: GameState = { ...started, year: 1, month: 1, totalMonths: 1, eventQueue: [],
      illnessProbability: roleId === "cursed-frail" ? 10 : started.illnessProbability,
      player: { ...started.player, money: 100 } };
    replay.checkpoints = [{ index: 1, totalMonths: 1, digest: replayStateDigest(checkpoint) }];
    const oldMonth: ReplayCommand = { kind: "action", actionId: "next-month", payload: {} };
    const currentMonth: ReplayCommand = { ...oldMonth, ruleset: CURRENT_GAMEPLAY_RULESET };
    const previous = executeReplayCommand(checkpoint, oldMonth, replay.ruleset);
    const current = executeReplayCommand(previous, currentMonth, replay.ruleset);
    expect(previous.totalMonths).toBe(2);
    expect(current.totalMonths).toBe(3);
    replay.commands.push(oldMonth, currentMonth);
    expect(verifyRunReplay(replay, { state: checkpoint, index: 1 }, current)).not.toBeNull();
    expect(replay.failed).toBeUndefined();
    if (roleId === "special-finite-life") {
      expect(current.sanCap).toBe(400);
      expect(current.player.san).toBe(400);
    } else {
      if (roleId === "special-fading-genius") {
        expect(previous.player.research).toBe(19.6);
        expect(current.player.research).toBe(19.4);
      } else {
        expect(previous.illnessProbability).toBe(10);
        expect(current.illnessProbability).toBe(11);
      }
      const incorrectlyVersioned = structuredClone(replay);
      const last = incorrectlyVersioned.commands.at(-1)!;
      if (last.kind === "action") delete last.ruleset;
      expect(verifyRunReplay(incorrectlyVersioned, { state: checkpoint, index: 1 }, current)).toBeNull();
    }
  });
});
