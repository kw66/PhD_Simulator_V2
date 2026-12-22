import { isCursedRole } from "./v2-curse-system";
import type { AccountProfile, RoleId } from "./v2-types";

const rewards = [
  { id: "finite", role: "special-finite-life", label: "初始 SAN 和上限各 +2" },
  { id: "genius", role: "special-fading-genius", label: "初始科研能力 +1" },
  { id: "frail", role: "cursed-frail", label: "前 12 个月不会生病" },
  { id: "debt", role: "cursed-debt", label: "初始金币 +3" },
] as const;

export type ExtremeRewardId = typeof rewards[number]["id"];
export const EXTREME_REWARD_IDS: readonly ExtremeRewardId[] = rewards.map(r => r.id);

export function isExtremeRewardList(value: unknown): value is ExtremeRewardId[] {
  return Array.isArray(value) && value.length > 0 && value.length <= rewards.length
    && value.every(id => EXTREME_REWARD_IDS.includes(id)) && new Set(value).size === value.length;
}

// Derive benefits from completions, including those recorded before rewards existed.
export function getExtremeRewards(account: AccountProfile, roleId: RoleId) {
  if (isCursedRole(roleId)) return [];
  return rewards.filter(({ role }) => {
    const key = role + ":curse-extreme-phd";
    return account.achievementUnlockedByRole?.[key]?.[role]
      || account.roleProgress[role]?.unlockedAchievementIds.includes(key);
  });
}
