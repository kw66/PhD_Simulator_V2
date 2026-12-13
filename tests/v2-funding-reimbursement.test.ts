import * as gameRandomSource from "../src/core/v2-game-random";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createStartedGameState } from "../src/core/v2-engine-state-factory";
import { createFundingCampusRandomEvent } from "../src/core/v2-random-events-campus-social";
import { dispatchAction } from "../src/core/v2-engine";
import { getResolvableQueuedEvent } from "../src/core/v2-engine-event-resolution";
import { applyChoiceEffectsToState } from "../src/core/v2-engine-event-resolution-state";
import { createEventQueueItem } from "../src/core/v2-event-queue";
import { AI_SLOT_IDS, getAiModelForTotalMonths, hasAiReimbursement } from "../src/core/v2-ai-shop";
import { applyMonthlyEffects, previewNextMonthEffects } from "../src/core/v2-monthly-effects";
import { applyShopAction, getShopActionPrice } from "../src/core/v2-shop-transactions";
import { withGameplayRuleset } from "../src/core/v2-rule-context";
import { renderApp } from "../src/app/v2-render";
import type { GameState } from "../src/core/v2-types";

function makeState(favor = 1): GameState {
  const state = createStartedGameState("normal");
  return { ...state, month: 6, totalMonths: 6, eventQueue: [], eventHistory: [], log: [], buffs: [],
    advisorProgressState: { ...state.advisorProgressState, funding: 100 },
    player: { ...state.player, san: 10, money: 50, favor } };
}

function makeEvent(state: GameState, rolls = [0, 0, 0]) {
  let index = 0;
  const event = createFundingCampusRandomEvent(state, () => rolls[index++] ?? 0);
  return { ...event, randomReplay: { eventId: 8, serial: state.totalRandomEventCount, rolls } };
}

function choices(state: GameState, rolls = [0, 0, 0]) {
  return makeEvent(state, rolls).choices[0]!.effects.enqueueEvents![0]!.choices.map((choice) => ({
    ...choice,
    effects: { ...choice.effects, ...choice.effects.enqueueEvents![0]!.choices[0]!.effects },
  }));
}

function resolve(state: GameState, choiceIndex = 0) {
  const event = getResolvableQueuedEvent(state, state.eventQueue[0]!);
  return dispatchAction(state, "resolve-event", { eventId: event.id, eventChoiceId: event.choices[choiceIndex]!.id });
}

afterEach(() => vi.restoreAllMocks());

describe("advisor funding reimbursements", () => {
  it.each([[0, 40, 3], [5, 40, 3], [6, 60, 5], [11, 60, 5], [12, 80, 7], [17, 80, 7], [18, 100, 9], [20, 100, 9]])(
    "uses favor %i for %i percent approval and a guaranteed %i coins", (favor, percent, money) => {
      for (const roll of [0, percent / 100 - 0.000001, Math.min(0.999999, percent / 100)]) {
        const branches = choices(makeState(favor), [roll, roll, roll]);
        const approved = roll < percent / 100;
        expect(branches[1]!.effects).toMatchObject({ money });
        expect(branches[1]!.effects.advisorProgressStateDeltas).toEqual({ funding: -money });
        for (const index of [0, 2, 3]) {
          const choice = branches[index]!;
          expect(choice.outcome).toContain(`${approved ? "同意报销" : "未获同意"}（${approved ? percent : 100 - percent}%）`);
          const { enqueueEvents, ...rewards } = choice.effects;
          if (!approved) expect(rewards).toEqual({});
          else expect(Object.keys(rewards)).not.toHaveLength(0);
          expect(enqueueEvents![0]!.description).toContain(choice.outcome);
          expect(enqueueEvents![0]!.description.split("\n\n机制结算")[0]!.split("\n\n")).toHaveLength(2);
        }
      }
    },
  );

  it("draws each reimbursement separately and preserves labor pay", () => {
    const branches = choices(makeState(), [0.1, 0.8, 0.2]);
    expect(branches[0]!.effects.labReimbursement).toBe("gpuTransaction");
    expect(branches[2]!.effects.labReimbursement).toBeUndefined();
    expect(branches[3]!.effects.addBuffs).toHaveLength(1);
    expect(branches[1]!.effects.money).toBe(3);
  });

  it("schedules only on final confirmation and lets debug replay switch away without a reward", () => {
    vi.spyOn(gameRandomSource, "gameRandom").mockReturnValue(0.99);
    const initial = makeState(18);
    let state: GameState = { ...initial, debugEventReplayEnabled: true, eventQueue: [createEventQueueItem(makeEvent(initial), 1)] };
    state = resolve(resolve(state), 3);
    expect(state.buffs).toEqual([]);
    const result = state.eventQueue[0]!;
    state = dispatchAction(state, "debug-replay-event", { eventId: result.id, eventHistoryIndex: 1 });
    state = resolve(resolve(state, 1));
    expect(state.buffs).toEqual([]);
    expect(state.player.money).toBe(initial.player.money + 9);
    let approved = resolve(resolve({ ...initial, eventQueue: [createEventQueueItem(makeEvent(initial), 1)] }), 3);
    const approval = approved.eventQueue[0]!;
    approved = resolve(approved);
    expect(approved.buffs.filter(buff => buff.shopEffects?.aiCostsCovered)).toHaveLength(1);
    expect(approved.buffs[0]!.shopEffects?.aiCostsCoveredAtTotalMonths).toBe(7);
    expect(hasAiReimbursement(approved)).toBe(false);
    expect(dispatchAction(approved, "resolve-event", { eventId: approval.id, eventChoiceId: approval.choices[0]!.id }).buffs).toEqual(approved.buffs);
  });

  it("keeps saved rolls when deferred and schedules relative to the actual resolution month", () => {
    vi.spyOn(gameRandomSource, "gameRandom").mockReturnValue(0.99);
    const initial = makeState(6);
    let state: GameState = JSON.parse(JSON.stringify({ ...initial, eventQueue: [createEventQueueItem(makeEvent(initial, [0.7, 0.5, 0.2]), 1)] }));
    state.month = 7;
    state.totalMonths = 7;
    state = resolve(state);
    const decision = getResolvableQueuedEvent(state, state.eventQueue[0]!);
    expect(decision.choices[0]!.outcome).toContain("未获同意（40%）");
    expect(decision.choices[2]!.outcome).toContain("同意报销（60%）");
    state = resolve(resolve(state, 3));
    expect(state.buffs[0]!.shopEffects?.aiCostsCoveredAtTotalMonths).toBe(8);
  });

  it("covers the granted number of AI purchases and renewals next month", () => {
    const initial = makeState();
    const funded = applyChoiceEffectsToState(initial, choices(initial)[3]!).nextState;
    expect(hasAiReimbursement(funded)).toBe(false);
    for (const slot of AI_SLOT_IDS) {
      expect(getShopActionPrice(funded, "buy-ai-month", { aiSlotId: slot })).toBe(getAiModelForTotalMonths(6, slot).price);
    }
    const purchased = applyShopAction(funded, "buy-ai-month", { aiSlotId: "gpt" });
    expect(purchased.player.money).toBe(initial.player.money - 2);
    purchased.aiShopState.subscriptions.gpt.enabled = true;
    const saved = JSON.parse(JSON.stringify(purchased)) as GameState;
    const preview = previewNextMonthEffects(saved);
    const next = applyMonthlyEffects({ ...saved, month: 7, totalMonths: 7 });
    expect(preview.items.find(item => item.id === "ai-renewal-gpt")?.stats.money).toBeCloseTo(0);
    expect(next.resolution.items.find(item => item.id === "ai-renewal-gpt")?.stats.money).toBeCloseTo(0);
    expect(next.nextState.aiShopState.subscriptions.gpt.active).toBe(true);
    expect(hasAiReimbursement(next.nextState)).toBe(false);
    for (const slot of AI_SLOT_IDS) {
      expect(getShopActionPrice(next.nextState, "buy-ai-month", { aiSlotId: slot })).toBe(getAiModelForTotalMonths(7, slot).price);
    }
    const manual = applyShopAction(next.nextState, "buy-ai-month", { aiSlotId: "claude" });
    expect(manual.player.money).toBe(next.nextState.player.money - getAiModelForTotalMonths(7, "claude").price);
    expect(manual.aiShopState.subscriptions.claude.active).toBe(true);
    const expired = applyMonthlyEffects({ ...manual, month: 8, totalMonths: 8 });
    expect(hasAiReimbursement(expired.nextState)).toBe(false);
    expect(expired.resolution.items.find(item => item.id === "ai-renewal-gpt")?.stats.money).toBe(-2);
    expect(expired.nextState.buffs.some(buff => buff.shopEffects?.aiCostsCovered)).toBe(false);
    expect(renderApp(funded)).toContain('data-effect-id="single-ai-reimbursement-');
    expect(renderApp(funded)).toContain("下月1次，仅限付费购买或续费 AI");
    expect(renderApp(funded)).not.toContain('data-effect-id="next-month-ai-reimbursement-');
    expect(renderApp(next.nextState)).not.toContain('data-effect-id="single-ai-reimbursement-');
  });

  it.each([false, true])("labels free AI correctly and saves coverage for the next paid model (auto: %s)", (auto) => {
    const initial = makeState();
    const funded = applyChoiceEffectsToState(initial, choices(initial)[3]!).nextState;
    funded.aiShopState.subscriptions.doubao.enabled = auto;
    const next = applyMonthlyEffects({ ...funded, month: 7, totalMonths: 7 });
    const free = auto ? next.nextState : applyShopAction(next.nextState, "buy-ai-month", { aiSlotId: "doubao" });
    expect(free.aiShopState.subscriptions.doubao.active).toBe(true);
    expect(hasAiReimbursement(free)).toBe(true);
    if (auto) {
      expect(previewNextMonthEffects(funded).items.find(item => item.id === "ai-renewal-doubao")?.note).toBe("免费");
      expect(next.resolution.items.find(item => item.id === "ai-renewal-doubao")?.note).toBe("免费");
    } else {
      expect(free.log[0]?.text).toContain("，免费，本月生效");
    }
    const paid = applyShopAction(free, "buy-ai-month", { aiSlotId: "gpt" });
    expect(paid.log.some(entry => entry.text.includes("，导师经费报销，本月生效"))).toBe(true);
    expect(paid.advisorProgressState.funding).toBe(free.advisorProgressState.funding - getAiModelForTotalMonths(7, "gpt").price);
    expect(paid.player.money).toBe(free.player.money);
    expect(hasAiReimbursement(paid)).toBe(false);
  });

  it("keeps the original free-model log entries for older replays", () => {
    withGameplayRuleset("20261213-r70", () => {
      const initial = makeState();
      const funded = applyChoiceEffectsToState(initial, choices(initial)[3]!).nextState;
      const manual = applyShopAction({ ...funded, month: 7, totalMonths: 7 }, "buy-ai-month", { aiSlotId: "doubao" });
      expect(manual.log[0]?.text).toContain("，导师经费报销，本月生效");
      funded.aiShopState.subscriptions.doubao.enabled = true;
      const auto = applyMonthlyEffects({ ...funded, month: 7, totalMonths: 7 });
      expect(auto.resolution.items.find(item => item.id === "ai-renewal-doubao")?.note).toBe("导师经费报销，科研经费 -0");
    });
  });

  it("preserves current coverage when another reimbursement is granted for next month", () => {
    const initial = makeState();
    const first = applyChoiceEffectsToState(initial, choices(initial)[3]!).nextState;
    const active = applyMonthlyEffects({ ...first, month: 7, totalMonths: 7 }).nextState;
    const second = applyChoiceEffectsToState(active, choices(active)[3]!).nextState;
    expect(renderApp(second)).toContain("本月1次、下月1次，仅限付费购买或续费 AI");
    expect(hasAiReimbursement(second)).toBe(true);
    expect(hasAiReimbursement(applyMonthlyEffects({ ...second, month: 8, totalMonths: 8 }).nextState)).toBe(true);
  });
});
