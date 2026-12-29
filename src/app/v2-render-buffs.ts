import { getActiveBuffs } from "../core/v2-buffs";
import { combineEffectMultipliers } from "../core/v2-numeric-modifiers";
import { roundMoney } from "../core/v2-money";
import { formatAttributeDetail } from "../core/v2-attribute-format";
import type { Buff, BuffTiming, PaperActionType, PlayerStats } from "../core/v2-types";

export interface BuffDisplayItem {
  id: string;
  label: string;
  sources: string[];
  isDebuff: boolean;
  category: BuffEffectCategory;
}

export type BuffEffectCategory = "san" | "research" | "money" | "action" | "relationship" | "publication" | "attribute" | "general";

export interface BuffDisplayBuckets {
  permanent: BuffDisplayItem[];
  monthly: BuffDisplayItem[];
  nextAction: BuffDisplayItem[];
}

type EffectOperation = "sum" | "multiplier" | "max";

interface AccumulatedEffect {
  id: string;
  timing: BuffTiming;
  value: number;
  operation: EffectOperation;
  multiplierValues?: number[];
  sources: string[];
  showWhenZero?: boolean;
  isDebuffWhenAboveOne?: boolean;
  isCost?: boolean;
  category?: BuffEffectCategory;
  renderLabel: (value: number) => string;
}

const ACTION_LABELS: Record<PaperActionType, string> = {
  idea: "idea",
  experiment: "实验",
  writing: "论文",
};

const STAT_LABELS: Record<keyof PlayerStats, string> = {
  san: "SAN",
  research: "科研",
  social: "社交",
  favor: "导师好感",
  money: "金币",
};

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
}

function formatSignedNumber(value: number): string {
  return `${value >= 0 ? "+" : ""}${formatNumber(value)}`;
}

function formatSignedAttribute(value: number): string {
  return `${value >= 0 ? "+" : ""}${formatAttributeDetail(value)}`;
}

function getDurationText(buff: Buff): string {
  if (buff.timing === "permanent") return "永久";
  if (buff.timing === "next-action") return "生效后消耗";
  return buff.remainingMonths === null ? "持续生效" : `剩余 ${buff.remainingMonths} 月`;
}

function getSourceText(buff: Buff): string {
  const description = buff.description?.trim();
  const source = buff.id === "lover-study-score" || buff.id === "debug-buff-lover-study" ? "恋人学习" : buff.source;
  return `${source} · ${getDurationText(buff)}${description ? `：${description}` : ""}`;
}

export function getLabExperimentMoneySource(buff: Buff): string {
  const description = buff.description?.trim();
  return `${buff.source} · ${getDurationText(buff)} · 实验费用 ${formatSignedNumber(buff.labExperimentMoneyDelta ?? 0)}（玩家与同学共享）`
    + (description ? `：${description}` : "");
}

function appendUnique(target: string[], value: string): void {
  if (!target.includes(value)) target.push(value);
}

function addEffect(
  effects: Map<string, AccumulatedEffect>,
  config: Omit<AccumulatedEffect, "value" | "sources"> & { value: number; source: string },
): void {
  if (!Number.isFinite(config.value)) return;
  if ((config.operation === "sum" || config.operation === "max") && config.value === 0 && !config.showWhenZero) return;
  if (config.operation === "multiplier" && (config.value < 0 || config.value === 1)) return;

  const current = effects.get(config.id);
  if (current) {
    if (config.operation === "multiplier") {
      current.multiplierValues = [...(current.multiplierValues ?? [current.value]), config.value];
      current.value = combineEffectMultipliers(current.multiplierValues);
    } else {
      current.value = config.operation === "sum"
        ? current.value + config.value
        : Math.max(current.value, config.value);
    }
    current.showWhenZero = current.showWhenZero || config.showWhenZero;
    appendUnique(current.sources, config.source);
    return;
  }

  effects.set(config.id, {
    id: config.id,
    timing: config.timing,
    value: config.value,
    operation: config.operation,
    ...(config.operation === "multiplier" ? { multiplierValues: [config.value] } : {}),
    sources: [config.source],
    showWhenZero: config.showWhenZero,
    isDebuffWhenAboveOne: config.isDebuffWhenAboveOne,
    isCost: config.isCost,
    category: config.category ?? inferEffectCategory(config.id),
    renderLabel: config.renderLabel,
  });
}

function inferEffectCategory(id: string): BuffEffectCategory {
  if (id.includes("san")) return "san";
  if (id.includes("money")) return "money";
  if (id.includes("publication") || id.includes("paper-polish")) return "publication";
  if (id.includes("relationship")) return "relationship";
  if (id.includes("extra-actions") || id.includes("reading:manual") || id.includes("reading:automatic")) return "action";
  if (id.includes("research") || id.includes(":action:")) return "research";
  if (id.includes("social") || id.includes("favor")) return "attribute";
  return "general";
}

function addActionEffects(effects: Map<string, AccumulatedEffect>, buff: Buff): void {
  const source = getSourceText(buff);
  for (const [action, actionEffect] of Object.entries(buff.actionEffects ?? {})) {
    if (!actionEffect) continue;
    const typedAction = action as PaperActionType;
    const actionLabel = ACTION_LABELS[typedAction];

    if (actionEffect.bonus !== undefined) {
      // A stacked chip still needs a separate receipt for each actual read.
      const pendingIdea = buff.timing === "next-action" && action === "idea";
      const readNumber = pendingIdea ? /^read-paper-idea-\d+-(\d+)$/.exec(buff.id)?.[1] : undefined;
      const origin = readNumber ? `${buff.source} · 第 ${readNumber} 次` : source;
      addEffect(effects, {
        id: `${buff.timing}:action:${typedAction}:bonus${buff.id.startsWith("ai-") ? ":ai" : ""}`,
        timing: buff.timing,
        operation: "sum",
        value: actionEffect.bonus,
        source: pendingIdea ? `${origin} · idea ${formatSignedNumber(actionEffect.bonus)}分` : source,
        showWhenZero: readNumber !== undefined,
        renderLabel: (value) => `${actionLabel} ${formatSignedNumber(value)}分`,
      });
    }
    if (actionEffect.multiplier !== undefined) {
      addEffect(effects, {
        id: `${buff.timing}:action:${typedAction}:multiplier`,
        timing: buff.timing,
        operation: "multiplier",
        value: actionEffect.multiplier,
        source,
        renderLabel: (value) => `${actionLabel}倍率 ×${formatNumber(value)}`,
      });
    }
    if (actionEffect.extraActions !== undefined) {
      addEffect(effects, {
        id: `${buff.timing}:action:${typedAction}:extra-actions`,
        timing: buff.timing,
        operation: "sum",
        value: actionEffect.extraActions,
        source,
        renderLabel: (value) => `${actionLabel} ${formatSignedNumber(value)}次`,
      });
    }
    if (actionEffect.sanDelta !== undefined) {
      addEffect(effects, {
        id: `${buff.timing}:action:${typedAction}:san-delta`,
        timing: buff.timing,
        operation: "sum",
        value: actionEffect.sanDelta,
        source,
        isCost: true,
        showWhenZero: true,
        renderLabel: (value) => `${actionLabel} SAN ${formatSignedAttribute(value)}`,
      });
    }
  }
}

function addReadingEffects(effects: Map<string, AccumulatedEffect>, buff: Buff): void {
  const source = getSourceText(buff);
  const reading = buff.readingEffect;
  if (!reading) return;
  if (reading.sanDelta !== undefined) {
    addEffect(effects, {
      id: `${buff.timing}:reading:san-delta`,
      timing: buff.timing,
      operation: "sum",
      value: reading.sanDelta,
      source,
      isCost: true,
      showWhenZero: true,
      renderLabel: (value) => `看论文 SAN ${formatSignedAttribute(value)}`,
    });
  }
  if (reading.manualExtraReads !== undefined) {
    addEffect(effects, {
      id: `${buff.timing}:reading:manual-extra`,
      timing: buff.timing,
      operation: "sum",
      value: reading.manualExtraReads,
      source,
      renderLabel: (value) => `看论文 ${formatSignedNumber(value)}次`,
    });
  }
}

function addMonthlyStats(effects: Map<string, AccumulatedEffect>, buff: Buff): void {
  // This matches month-start settlement: finite monthly Buffs also apply their
  // monthly stats, while next-action Buffs do not.
  if (buff.timing === "next-action") return;
  const source = getSourceText(buff);
  for (const [stat, value] of Object.entries(buff.monthlyStats ?? {})) {
    if (value === undefined) continue;
    const typedStat = stat as keyof PlayerStats;
    addEffect(effects, {
      id: `${buff.timing}:monthly-stat:${typedStat}`,
      timing: buff.timing,
      operation: "sum",
      value,
      source,
      showWhenZero: typedStat === "san" || typedStat === "money",
      renderLabel: (total) => `每月 ${STAT_LABELS[typedStat]} ${typedStat === "money" ? formatSignedNumber(roundMoney(total)) : formatSignedAttribute(total)}`,
    });
  }
}

function addPublicationEffects(effects: Map<string, AccumulatedEffect>, buff: Buff): void {
  const source = getSourceText(buff);
  const publicationEffects = buff.publicationEffects;
  if (!publicationEffects) return;
  const entries = [
    ["next", publicationEffects.nextPromotionMultiplier, "下篇论文宣传"],
    ["all", publicationEffects.citationDebuffMultiplier, "引用"],
  ] as const;

  for (const [kind, value, label] of entries) {
    if (value === undefined) continue;
    addEffect(effects, {
      id: `${buff.timing}:publication:${kind}`,
      timing: buff.timing,
      operation: "multiplier",
      value,
      source,
      renderLabel: (total) => `${label} ×${formatNumber(total)}`,
    });
  }
}

function addRuleEffects(effects: Map<string, AccumulatedEffect>, buff: Buff): void {
  if (buff.monthlyActionLimitDelta !== undefined) {
    const active = buff.appliedActionLimitDelta !== undefined;
    addEffect(effects, {
      id: `${buff.timing}:rule:monthly-action-limit:${active ? "current" : "next"}`,
      timing: buff.timing,
      operation: "sum",
      value: buff.monthlyActionLimitDelta,
      source: getSourceText(buff),
      category: "action",
      renderLabel: value => `${active ? "本月" : "下月"}普通行动 ${formatSignedNumber(value)}`,
    });
  }
  if (buff.scholarshipDisqualified === true) {
    addEffect(effects, {
      id: `${buff.timing}:rule:scholarship-disqualified`,
      timing: buff.timing,
      operation: "max",
      value: 1,
      source: getSourceText(buff),
      isCost: true,
      category: "publication",
      renderLabel: () => "举报风险",
    });
  }
  if (buff.labExperimentMoneyDelta !== undefined) {
    addEffect(effects, {
      id: `${buff.timing}:rule:lab-experiment-money-delta`,
      timing: buff.timing,
      operation: "sum",
      value: buff.labExperimentMoneyDelta,
      source: getLabExperimentMoneySource(buff),
      isCost: true,
      category: "money",
      renderLabel: (value) => `实验费用 ${formatSignedNumber(value)}`,
    });
  }
  if (buff.activeOperationSanMultiplier !== undefined) {
    addEffect(effects, {
      id: `${buff.timing}:rule:active-operation-san-multiplier`,
      timing: buff.timing,
      operation: "multiplier",
      value: buff.activeOperationSanMultiplier,
      source: getSourceText(buff),
      isDebuffWhenAboveOne: true,
      renderLabel: (value) => `SAN消耗 ×${formatNumber(value)}`,
    });
  }
  if (buff.relationshipOperationSanDelta !== undefined) {
    addEffect(effects, {
      id: `${buff.timing}:rule:relationship-operation-san-delta`,
      timing: buff.timing,
      operation: "sum",
      value: buff.relationshipOperationSanDelta,
      source: `${getSourceText(buff)} · 适用于同学、导师和恋人`,
      isCost: true,
      showWhenZero: true,
      category: "relationship",
      renderLabel: (value) => `人际操作 SAN ${formatSignedAttribute(value)}`,
    });
  }
}

export function buildBuffDisplayBuckets(buffs: readonly Buff[]): BuffDisplayBuckets {
  const effects = new Map<string, AccumulatedEffect>();
  for (const buff of getActiveBuffs(buffs)) {
    addActionEffects(effects, buff);
    addReadingEffects(effects, buff);
    addMonthlyStats(effects, buff);
    addPublicationEffects(effects, buff);
    addRuleEffects(effects, buff);
  }

  const buckets: BuffDisplayBuckets = { permanent: [], monthly: [], nextAction: [] };
  for (const effect of effects.values()) {
    if (effect.operation === "sum" && effect.value === 0 && !effect.showWhenZero) continue;
    const item: BuffDisplayItem = {
      id: effect.id,
      label: effect.renderLabel(effect.value),
      sources: effect.sources,
      category: effect.category ?? inferEffectCategory(effect.id),
      isDebuff: effect.operation === "multiplier"
        ? effect.isDebuffWhenAboveOne ? effect.value > 1 : effect.value < 1
        : effect.isCost ? effect.value > 0 : effect.value < 0,
    };
    if (effect.timing === "permanent") buckets.permanent.push(item);
    else if (effect.timing === "monthly") buckets.monthly.push(item);
    else buckets.nextAction.push(item);
  }
  return buckets;
}
