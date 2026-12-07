import { getTotalLabSpending } from "./v2-lab-finance-ledger";
import type { GameState } from "./v2-types";

/** Derive new challenges from existing complete records only at settlement.
 * Adding observer counters would change the replay digest of saved runs. */
export function evaluateEndingChallenges(state: GameState): string[] {
  if (state.phase !== "finished" || !state.ending) return [];
  const result: string[] = [];
  const spent = getTotalLabSpending(state);
  if (spent >= 200) result.push("global:advisor-funding-user");
  if (spent >= 800) result.push("global:advisor-spending-thousand");

  const rejectedMonths = new Set<string>();
  for (const record of state.eventHistory) {
    if (record.source !== "career" || !record.chainId.startsWith("career-recruitment-")) continue;
    const last = record.stages.at(-1);
    // A failed application ends with confirm. Successful interviews instead end
    // with accept/replace/keep/decline-offer; rest never has an apply-* stage.
    if (last?.selectedChoiceId === "confirm"
      && record.stages.some(stage => stage.selectedChoiceId.startsWith("apply-"))) {
      rejectedMonths.add(record.chainId);
    }
  }
  if (rejectedMonths.size >= 6) result.push("global:career-rejections-six");
  return result;
}
