import { formatMoney } from "./v2-money";
import { formatAttributeDetail } from "./v2-attribute-format";
import { usesGameplayRulesFrom } from "./v2-rule-context";
import type { GameState } from "./v2-types";

/** Preview each reward at the point it is applied, before another talent changes the same stat. */
export type TalentGrowthObserver = (before: GameState, after: GameState, id: string, name: string) => void;

export interface TalentTriggerRecord {
  name: string;
  recipient: string;
  reason: string;
  effects: string[];
  details?: string[];
}

const formatEffectAttribute = (value: number): string => usesGameplayRulesFrom("20261021-r13")
  ? formatAttributeDetail(value) : formatMoney(value);

export function recordTalentTrigger(state: GameState, key: string, trigger: TalentTriggerRecord): GameState {
  const id = `talent:${key}`;
  if (state.eventHistory.some((record) => record.id === id)) return state;
  const title = `🌱 天赋·${trigger.name}`;
  const result = `${trigger.recipient}；${trigger.effects.join("；")}`;
  return {
    ...state,
    eventHistory: [...state.eventHistory, {
      id, chainId: id, source: "system", completedAtTotalMonths: state.totalMonths,
      completedAtYear: state.year, completedAtMonth: state.month,
      stages: [{
        title, description: [trigger.reason, ...trigger.effects, ...(trigger.details ?? [])].join("\n\n"),
        talentTrigger: trigger, choices: [], selectedChoiceId: "",
      }],
    }],
    log: [{ id, month: state.totalMonths, text: `${title}：${result}`, eventHistoryId: id }, ...state.log],
  };
}

export function describeTalentChange(label: string, before: number, after: number): string {
  const delta = after - before;
  const format = label.includes("金币") ? formatMoney : formatEffectAttribute;
  return `${label} ${delta > 0 ? "+" : ""}${format(delta)}（${format(before)}→${format(after)}）`;
}

export function describeTalentReward(label: string, reward: number, before: number, after: number): string {
  const format = label.includes("金币") ? formatMoney : formatEffectAttribute;
  return `${label} ${reward > 0 ? "+" : ""}${format(reward)}（${format(before)}→${format(after)}）`;
}

/** A tier-resisted reward shows what actually landed: "科研 +0（8→8，抵抗1）". */
export function describeResistedTalentReward(
  label: string,
  before: number,
  result: { effectiveChange: number; resistedCount: number; cappedCount?: number },
): string {
  const gain = result.effectiveChange;
  const notes = [result.resistedCount > 0 ? `抵抗${formatEffectAttribute(result.resistedCount)}` : "", result.cappedCount ? "上限" : ""].filter(Boolean);
  return `${label} ${gain >= 0 ? "+" : ""}${formatEffectAttribute(gain)}（${formatEffectAttribute(before)}→${formatEffectAttribute(before + gain)}${notes.map((note) => `，${note}`).join("")}）`;
}
