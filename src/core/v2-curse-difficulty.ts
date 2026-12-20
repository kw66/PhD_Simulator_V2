import { usesGameplayRulesFrom } from "./v2-rule-context";

export const CURSE_DIFFICULTIES = [1, 2, 3, 4, 5] as const;
export type CurseDifficulty = typeof CURSE_DIFFICULTIES[number];
export const CURSE_DIFFICULTY_NAMES = ["简单", "中等", "困难", "地狱", "极限"] as const;
const EXTREME_CURSE_R74 = { san: 95, research: 7, debt: 80, illnessMultiplier: 11 } as const;
export const EXTREME_CURSE = { san: 80, research: 7.5, debt: 70, illnessMultiplier: 12 } as const;

export function getExtremeCurse() {
  return usesGameplayRulesFrom("20261220-r75") ? EXTREME_CURSE : EXTREME_CURSE_R74;
}

export function isCurseDifficulty(value: unknown): value is CurseDifficulty {
  return typeof value === "number" && Number.isInteger(value) && value >= 1
    && value <= (usesGameplayRulesFrom("20261220-r74") ? CURSE_DIFFICULTIES.length : 4);
}
