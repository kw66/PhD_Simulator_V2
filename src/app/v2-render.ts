import { createDefaultAccountProfile } from "../core/v2-lobby";
import { getNextRewinderCycleNumber } from "../core/v2-rewinder-cycle";
import type { AccountProfile, GameState } from "../core/v2-types";
import { renderPlayScreen } from "./v2-render-play";
import { renderSetupScreen } from "./v2-render-setup-screen";
import type { PlayRenderUiState } from "./v2-render-types";

export type {
  RoleRailViewId,
  PlayRenderUiState,
  PlayTabId,
  ResearchAuthorshipFilter,
  ResearchSortMode,
  TalentPanelTabId,
} from "./v2-render-types";
export function renderApp(
  state: GameState,
  accountProfile: AccountProfile = createDefaultAccountProfile(),
  playUiState: PlayRenderUiState = {},
): string {
  // Older lives have no frozen counter; derive their display without changing save/replay state.
  const displayState = state.selectedRoleId === "rewinder" && state.rewinderState && state.rewinderState.cycleNumber === undefined
    ? { ...state, rewinderState: { ...state.rewinderState, cycleNumber: getNextRewinderCycleNumber(accountProfile) } } : state;
  return state.phase === "setup"
    ? renderSetupScreen(
      state,
      accountProfile,
      playUiState.activeRoleRailView,
      playUiState.talentTreePageIndex,
      playUiState.talentTreeSelectedNodeByPage,
      playUiState.announcementPageIndex,
      playUiState.talentAllocation,
      playUiState.hasRoleSave,
      playUiState.isSaveLoading,
      playUiState.roleHistoryPageIndex,
      playUiState.rewinderStartYear,
      playUiState.lobbyRoleView,
    )
    : renderPlayScreen(displayState, {
      ...playUiState,
      dateDisplayMode: playUiState.dateDisplayMode ?? accountProfile.dateDisplayMode,
      roleExperienceAward: playUiState.roleExperienceAward ?? accountProfile.lastRunExperience,
      roleLevel: accountProfile.roleProgress[state.selectedRoleId]?.level ?? 0,
      captainTagRoleProgress: accountProfile.roleProgress,
    });
}
