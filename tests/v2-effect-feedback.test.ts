import { describe, expect, it } from "vitest";
import { getReadingFeedback } from "../src/app/v2-effect-feedback";
import { buildBuffDisplayBuckets } from "../src/app/v2-render-buffs";
import { renderApp } from "../src/app/v2-render";
import { consumeNextActionBuffs } from "../src/core/v2-buffs";
import { createInitialState } from "../src/core/v2-engine";
import { applyReadPaperActions, applyReadingCountProgress } from "../src/core/v2-reading-system";
import type { GameState } from "../src/core/v2-types";

function playing(readCount = 9, research = 1): GameState {
  const state = createInitialState();
  return { ...state, phase: "playing", year: 1, month: 1, totalMonths: 1, readingState: { readCount },
    player: { ...state.player, san: 20, research } };
}

const read = (state: GameState, times = 1, source?: string) => applyReadPaperActions(state, times, {
  source, consumeMonthlyAction: !source, consumeMonthlyActionOnce: true,
}).nextState;

describe("reading signals in the effect rail", () => {
  it("shows the stacked score and retains individual reads and other origins", () => {
    const state = playing();
    state.buffs = [{ id: "seminar", name: "讨论", source: "读书会", timing: "next-action",
      remainingMonths: null, actionEffects: { idea: { bonus: 3 }, experiment: { bonus: 2 } } }];
    const manual = read(state, 2);
    const automated = read(manual, 1, "Kimi 自动阅读");
    const [idea] = buildBuffDisplayBuckets(automated.buffs).nextAction;
    expect(idea.label).toBe("idea +8分");
    expect(idea.sources).toEqual([
      "读书会 · 生效后消耗 · idea +3分", "看论文 · 第 10 次 · idea +1分",
      "看论文 · 第 11 次 · idea +2分", "Kimi 自动阅读 · 第 12 次 · idea +2分",
    ]);
    expect(getReadingFeedback(state, manual)).toMatchObject({ delta: 3, manual: true });
    expect(getReadingFeedback(manual, automated)).toMatchObject({ delta: 2, manual: false });
    const afterExperiment = consumeNextActionBuffs(automated, "experiment");
    expect(getReadingFeedback(automated, afterExperiment)).toBeNull();
    const spent = consumeNextActionBuffs(afterExperiment, "idea");
    expect(getReadingFeedback(afterExperiment, spent)).toMatchObject({ delta: -5 });
    expect(buildBuffDisplayBuckets(spent.buffs).nextAction).toEqual([]);
  });

  it("does not hide a read offset by a one-use penalty or count expired buffs", () => {
    const state = read(playing(0));
    state.buffs.push({ id: "penalty", name: "减分", source: "惩罚", timing: "next-action",
      remainingMonths: null, actionEffects: { idea: { bonus: -1 } } });
    state.buffs.push({ ...state.buffs[0]!, id: "read-paper-idea-1-2", remainingMonths: 0 });
    expect(buildBuffDisplayBuckets(state.buffs).nextAction).toMatchObject([{
      label: "idea +0分", sources: ["看论文 · 第 1 次 · idea +1分", "惩罚 · 生效后消耗 · idea -1分"],
    }]);
  });

  it.each([[1, ""], [6, "抵抗 0.2"], [12, "抵抗 0.4"], [19.9, "已触顶"], [20, "已触顶"]] as const)(
    "uses the real research outcome at %s research", (research, limit) => {
      const state = playing(9, research);
      expect(getReadingFeedback(state, read(state))?.limit).toBe(limit);
      expect(getReadingFeedback(state, read(state, 1, "审稿任务"))?.limit).toBe("");
      expect(getReadingFeedback(state, applyReadingCountProgress(state, 1).nextState)).toBeNull();
    },
  );

  it("keeps bonus records out of unrelated updates and new runs", () => {
    const state = playing(10, 20);
    const next = read(state);
    expect(getReadingFeedback(state, next)).toMatchObject({ delta: 2, limit: "" });
    expect(getReadingFeedback(next, { ...next })).toBeNull();
    expect(getReadingFeedback(state, { ...next, totalMonths: 2 })).toBeNull();
    expect(getReadingFeedback(state, { ...next, phase: "finished" })).toBeNull();
    expect(getReadingFeedback(next, state)).toBeNull();
    const blocked = { ...state, player: { ...state.player, san: 0 } };
    expect(getReadingFeedback(blocked, read(blocked))).toBeNull();
  });

  it("preserves every source while prioritising the reading bonus on narrow screens", () => {
    const state = playing(0);
    state.buffs.push({ id: "multi", name: "额外次数", source: "学术会议", timing: "next-action",
      remainingMonths: null, actionEffects: { experiment: { extraActions: 2 }, writing: { bonus: 1 } } });
    const html = renderApp(read(state));
    const effects = html.split('id="new-single-effect-list">')[1]!.split("</div>")[0]!;
    expect(effects.match(/data-effect-secondary/g)).toHaveLength(2);
    expect(effects).toContain('aria-label="查看全部3项下次效果"');
    expect(effects).toContain("看论文 · 第 1 次 · idea +1分");
    expect(effects).toContain("学术会议 · 生效后消耗");
    expect(effects).toMatch(/data-effect-id="next-action:action:idea:bonus-\d+"\s+data-effect-sources=/u);
  });
});
