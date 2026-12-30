import { describe, expect, it } from "vitest";
import { renderApp } from "../src/app/v2-render";
import { createStartedGameState } from "../src/core/v2-engine-state-factory";
import { dispatchAction } from "../src/core/v2-engine";
import { withGameRandom } from "../src/core/v2-game-random";
import { previewNextMonthEffects } from "../src/core/v2-monthly-effects";
import { createResearchPaper } from "../src/core/v2-research-operation";
import { settleRoleTalentYearEnd } from "../src/core/v2-role-talent-lifecycle";
import { withGameplayRuleset } from "../src/core/v2-rule-context";
import type { GameState, RoleId } from "../src/core/v2-types";

function yearEnd(role: RoleId, levels: Record<string, number>): GameState {
  const state = createStartedGameState(role, levels);
  expect(state.roleTalents?.levels).toEqual(levels);
  return { ...state, totalMonths: 12, month: 12, year: 1,
    player: { ...state.player, research: 9, social: 9, favor: 10, san: 20, money: 10 } };
}

const teacher = { "near-the-source": 1, "growing-familiarity": 1, "learning-by-osmosis": 1 };
const goldPower = { heiress: 1, "knowledge-is-wealth": 1, "work-pays-off": 1, "gold-power-alpha": 1 };

it.each([4.09, 4.1])("checks Gold Power after a 1.1 coin experiment copay with %s coins", money => {
  const initial = createStartedGameState("rich", goldPower);
  Object.assign(initial, { year: 3, month: 1, totalMonths: 25 });
  const state = createResearchPaper(dispatchAction(initial, "toggle-gold-power"), 0);
  state.advisorProgressState.funding = 1.9;
  state.player.money = money;
  state.player.san = 0;
  const paper = state.papers[0]!;
  paper.idea = 10;
  const button = renderApp(state).match(/<button[^>]*workstation-paper-action-btn is-experiment[^>]*>/)?.[0];
  const next = dispatchAction(state, "research-paper", { paperId: paper.id, paperActionType: "experiment" });
  if (money === 4.1) {
    expect(button).toContain('data-action="research-paper"');
    expect(next.player.money).toBe(0);
    expect(next.advisorProgressState.funding).toBe(0);
    expect(next.actionState.used).toBe(1);
  } else {
    expect(button).toContain('aria-disabled="true"');
    expect(next.player.money).toBe(money);
    expect(next.advisorProgressState.funding).toBe(1.9);
    expect(next.actionState.used).toBe(0);
  }
});

describe("doctoral bonus action in the workstation", () => {
  const restButton = (state: GameState) => renderApp(state).match(/<button[^>]*\bis-rest"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
  function exhausted(): GameState {
    const state = yearEnd("normal", { "first-month-drive": 1, diligence: 1, "burning-life-alpha": 1 });
    state.actionState.used = state.actionState.limit;
    state.player.san = 7;
    return { ...state, degree: "phd", year: 4, month: 1, totalMonths: 37, maxMonths: 70 };
  }

  it("offers rest with the same alpha action as the engine, once and at a visible cost", () => {
    const state = exhausted();
    const button = restButton(state);
    expect(button).toContain('data-action="rest"');
    expect(button).toContain("SAN上限-1");
    expect(button).not.toContain("行动用完");
    expect(renderApp(state)).toContain("燃烧生命α 1 次");
    const next = dispatchAction(state, "rest");
    expect(next.player.san).toBe(9);
    expect(next.sanCap).toBe(19);
    expect(next.roleTalents?.alphaUsedMonth).toBe(37);
    expect(restButton(next)).toContain("行动用完");
    expect(restButton(next)).not.toContain('data-action="rest"');
  });

  it("does not grant a bonus action before transfer or without one point of SAN cap", () => {
    const state = exhausted();
    expect(restButton({ ...state, degree: "master" })).toContain("行动用完");
    expect(restButton({ ...state, sanCap: 0 })).toContain("行动用完");
    state.actionState.used = 0;
    expect(restButton(state)).toContain('data-action="rest"');
    expect(restButton(state)).not.toContain("SAN上限-1");
  });
});

describe("role sources in the next-month panel", () => {
  it("attributes annual social growth to the social role's own talent", () => {
    const state = yearEnd("social", { "natural-charisma": 1, "growing-connections": 1 });
    const html = renderApp(state);
    expect(html).toContain("角色天赋：左右逢源 +0.8");
    expect(html).not.toContain("角色天赋：齐头并进");
  });

  it("separates the favor gain from research calculated using the new favor", () => {
    const state = yearEnd("teacher-child", teacher);
    const before = structuredClone(state);
    const preview = previewNextMonthEffects(state);
    expect(preview.items.find(item => item.name === "朝夕相处")?.appliedStats).toEqual({ favor: 0.8 });
    expect(preview.items.find(item => item.name === "耳濡目染")?.appliedStats).toEqual({ research: 0.864 });
    expect(preview.totals).toMatchObject({ favor: 0.8, research: 0.864 });
    expect(renderApp(state)).not.toContain("角色天赋：齐头并进");
    expect(state).toEqual(before);
  });

  it("keeps publication rewards separate when annual favor triggers a gift paper", () => {
    const state = yearEnd("teacher-child", { ...teacher, "family-patronage": 1 });
    state.player.favor = 11.8;
    const preview = previewNextMonthEffects(state);
    const settled = settleRoleTalentYearEnd(state);
    expect(preview.items.find(item => item.name === "朝夕相处")?.appliedStats).toEqual({ favor: 0.8 });
    expect(preview.items.find(item => item.name === "耳濡目染")?.appliedStats).toEqual({ research: 1.008 });
    expect(preview.items.find(item => item.name === "研究之始")?.appliedStats).toEqual({ research: 0.8, favor: 0.6 });
    expect(preview.player.research).toBe(settled.player.research);
    expect(preview.player.favor).toBe(settled.player.favor);
    expect(state.externalPublications).toHaveLength(0);
    expect(previewNextMonthEffects(state)).toEqual(preview);
    const afterPreview = withGameRandom(state, () => {
      previewNextMonthEffects(state);
      return { ...state };
    });
    expect(afterPreview.randomState).toEqual(state.randomState);
  });

  it("omits capped or already settled gains", () => {
    const state = yearEnd("teacher-child", teacher);
    state.player.research = 20;
    expect(renderApp(state)).toContain("角色天赋：朝夕相处 +0.8");
    expect(renderApp(state)).not.toContain("角色天赋：耳濡目染");
    expect(renderApp(settleRoleTalentYearEnd(state))).not.toContain("角色天赋：朝夕相处");
  });

  it("distinguishes the chosen health milestone from a low SAN cap rebound", () => {
    const state = yearEnd("chosen", { "athletic-prodigy": 1, "rare-color-fate": 1, "fortunate-health": 1, "healthy-mind": 1 });
    state.illnessProbability = -49;
    const capItem = (s: GameState) => previewNextMonthEffects(s).items.find(item => item.id === "monthly-role-san-cap");
    expect(capItem(state)).toMatchObject({ name: "心宽体健", label: "SAN上限 +1" });
    expect(renderApp(state)).not.toContain("角色天赋：触底反弹");
    state.roleTalents!.negativeDiseaseSanMilestone = 1;
    expect(capItem(state)).toBeUndefined();
    const normal = yearEnd("normal", { "first-month-drive": 1, diligence: 1, "burning-life-alpha": 1, burnout: 1 });
    normal.sanCap = normal.player.san = 7;
    expect(capItem(normal)).toMatchObject({ name: "触底反弹", label: "SAN上限 +1" });
  });
});

function beforeAutoRead(role: RoleId, levels: Record<string, number>) {
  let state = createStartedGameState(role, levels);
  expect(state.roleTalents?.levels).toEqual(levels);
  Object.assign(state, { year: 3, month: 1, totalMonths: 25, selectedAdvisorName: "陈明" });
  Object.assign(state.player, { money: 30, research: 1, san: 14, social: 3, favor: 6 });
  state.readingState.readCount = 8;
  if (role === "rich") state = dispatchAction(state, "toggle-gold-power");
  state = dispatchAction(state, "buy-ai-month", { aiSlotId: "kimi" });
  expect(state.readingState.readCount).toBe(9);
  return dispatchAction(state, "toggle-ai-subscription", { aiSlotId: "kimi" });
}

describe("Kimi automatic reading and role effects", () => {
  it("includes gold power in the forecast and receipts without charging a second time", () => {
    const state = beforeAutoRead("rich", goldPower);
    expect(state.log.some(item => item.text.includes("自动看论文 1 次，金币 -1（金之力）"))).toBe(true);
    const preview = previewNextMonthEffects(state);
    const next = dispatchAction(state, "next-month");
    expect(preview.items.find(i => i.id === "ai-automatic-reading")?.appliedStats).toMatchObject({ money: -1, research: 1 });
    expect(preview.totals.money).toBe(-3);
    expect(next.player.money).toBe(state.player.money - 3);
    expect(next.personalSpending! - state.personalSpending!).toBe(4); // living cost, subscription, reading
    expect(next.log.some(item => item.text.includes("自动看论文 1 次，金币 -1（金之力）"))).toBe(true);
    expect(renderApp(state)).toContain("商店订阅：Kimi 自动阅读 -1");
  });

  it.each([
    ["genius-reversed", { "learning-from-rejection": 1, "research-network": 1, "social-growth": 1, "reputation-growth": 1 }],
    ["teacher-child-reversed", { "favor-reset": 1, "reset-research": 1, "reset-coins": 1 }],
  ] as const)("reports the full attribute reaction for %s", (role, levels) => {
    const state = beforeAutoRead(role, levels);
    const preview = previewNextMonthEffects(state);
    const next = dispatchAction(state, "next-month");
    expect(next.readingState.readCount).toBe(10);
    expect(next.player.favor).toBeGreaterThan(state.player.favor);
    for (const stat of ["research", "social", "favor"] as const) {
      expect(preview.totals[stat]).toBeCloseTo(next.player[stat] - state.player[stat]);
    }
  });

  it("keeps the original log and accounting for old replay checkpoints", () => {
    withGameplayRuleset("20261222-r76", () => {
      const state = beforeAutoRead("rich", goldPower);
      const next = dispatchAction(state, "next-month");
      expect(next.log.some(item => item.text.includes("自动看论文 1 次，SAN -0"))).toBe(true);
      expect(next.player.money).toBe(24);
      expect(next.personalSpending! - state.personalSpending!).toBe(4);
    });
  });
});
