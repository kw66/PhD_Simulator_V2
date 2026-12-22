import { pushNoOpLog } from "./v2-engine-helpers";
import { createStartedGameState } from "./v2-engine-state-factory";
import { createBeforeGradSchoolAct1Event } from "./v2-fixed-events-before-grad-school";
import { enqueueEventQueueItem } from "./v2-event-queue";
import { usesGameplayRulesFrom } from "./v2-rule-context";
import { initializeAcademicRun } from "./v2-rewinder-academic";
import { isCursedRole } from "./v2-curse-system";
import { EXTREME_REWARD_IDS } from "./v2-extreme-rewards";
import { getEffectiveResearch } from "./v2-effective-attributes";
import { getUnlockedPaperSlotCount } from "./v2-paper-rules";
import type {
  DispatchPayload,
  GameActionId,
  GameState,
} from "./v2-types";

type CreateInitialState = () => GameState;

function applyExtremeRewards(state: GameState, requested: DispatchPayload["extremeRewards"]): GameState {
  if (!Array.isArray(requested) || !usesGameplayRulesFrom("20261222-r76") || isCursedRole(state.selectedRoleId)) return state;
  const extremeRewards = EXTREME_REWARD_IDS.filter(id => requested.includes(id));
  if (!extremeRewards.length) return state;

  // Opening bonuses are fixed amounts and do not pass through growth resistance.
  const player = { ...state.player };
  const sanBonus = extremeRewards.includes("finite") ? 2 : 0;
  player.san += sanBonus;
  if (extremeRewards.includes("genius")) player.research += 1;
  if (extremeRewards.includes("debt")) player.money += 3;
  const next = { ...state, extremeRewards, player, sanCap: state.sanCap + sanBonus };
  next.paperSlotsUnlocked = Math.max(next.paperSlotsUnlocked, getUnlockedPaperSlotCount(getEffectiveResearch(next)));
  return next;
}

export function dispatchSetupAction(
  state: GameState,
  actionId: GameActionId,
  payload: DispatchPayload,
  createInitialState: CreateInitialState,
): GameState | null {
  switch (actionId) {
    case "select-role":
      return state.phase === "setup" && payload.roleId
        ? {
            ...state,
            selectedRoleId: payload.roleId,
            setupSelectedRoleId: payload.roleId,
          }
        : state;
    case "start-game": {
      if (state.phase !== "setup") return state;
      const roleId = payload.roleId ?? state.setupSelectedRoleId;
      if (!roleId) {
        return pushNoOpLog(state, "请先选择角色。");
      }
      let startedState: GameState = {
        ...createStartedGameState(roleId, payload.talentAllocation, payload.bonusTalentPoints, payload.curseDifficulty, payload.captainTagLevels, payload.rewinderArchive, payload.rewinderCycleNumber),
        blockLinearEvents: state.blockLinearEvents, skipBranchEventIntro: state.skipBranchEventIntro,
        debugEventReplayEnabled: state.debugEventReplayEnabled,
      };
      if (roleId === "rewinder" && usesGameplayRulesFrom("20261018-r9")) {
        const academic = initializeAcademicRun(startedState, payload.rewinderAcademicArchive, payload.rewinderStartYear ?? 1);
        if (!academic) return state;
        startedState = { ...academic, blockLinearEvents: state.blockLinearEvents, skipBranchEventIntro: state.skipBranchEventIntro, debugEventReplayEnabled: state.debugEventReplayEnabled };
        // Later years already carry the opening attributes in the academic archive.
        if ((payload.rewinderStartYear ?? 1) > 1) return startedState;
      }
      startedState = applyExtremeRewards(startedState, payload.extremeRewards);
      return enqueueEventQueueItem(
        startedState,
        createBeforeGradSchoolAct1Event(startedState),
      );
    }
    case "reset-game":
      return {
        ...createInitialState(),
        blockLinearEvents: state.blockLinearEvents, skipBranchEventIntro: state.skipBranchEventIntro,
        debugEventReplayEnabled: state.debugEventReplayEnabled,
      };
    default:
      return null;
  }
}
