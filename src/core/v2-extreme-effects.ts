import { usesGameplayRulesFrom } from "./v2-rule-context";
import type { GameState } from "./v2-types";

export type IllnessContext = Partial<Pick<GameState, "totalMonths" | "extremeRewards" | "curseState">>;

/** Month 0 is pre-enrollment. The first September through August are months 1–12. */
export function hasExtremeIllnessImmunity(state: IllnessContext): boolean {
  return state.extremeRewards?.includes("frail") === true && !state.curseState
    && state.totalMonths !== undefined && state.totalMonths <= 12
    && usesGameplayRulesFrom("20261222-r76");
}
