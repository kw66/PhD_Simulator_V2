import { gameRandom } from "./v2-game-random";
import { getCaptainLevel } from "./v2-captain-state";
import { getEffectiveResearch } from "./v2-effective-attributes";
import { getAcademicCalendarMonth, getAcademicCalendarYear } from "./v2-calendar";
import { ADVISOR_SALARY, ADVISOR_SALARY_BONUS, SCORE_BY_TARGET } from "./v2-content";
import { pushLog, pushMilestoneLog, pushNoOpLog } from "./v2-engine-helpers";
import { getJournalDefinition } from "./v2-journal-system";
import type { AdvisorGrantApplication, AdvisorGrantId, AdvisorProgressState, Degree, GameState, Paper } from "./v2-types";
import { createAdvisorGrantResultEvent, type AdvisorGrantResultContext } from "./v2-advisor-grant-events";
import { enqueueEventQueueItem } from "./v2-event-queue";
import { getRelationshipSanCost } from "./v2-buffs";
import { settleAdvisorGuidance } from "./v2-advisor-guidance";
import { advanceSharedLabProject, LAB_PROJECT_VERTICAL_FUNDING_THRESHOLD } from "./v2-lab-projects";
import { recordLabFinance } from "./v2-lab-finance-ledger";
import { formatSanPayment, paySanCost, quoteSanPayment } from "./v2-role-talent-costs";

export const ADVISOR_HORIZONTAL_SAN_COST = 5;
export const ADVISOR_VERTICAL_SAN_COST = 4;
export { getAdvisorHorizontalReward, PROJECT_PROGRESS_MAX } from "./v2-lab-projects";

export interface AdvisorGrantDefinition {
  id: AdvisorGrantId;
  name: string;
  threshold: number;
  funding: number;
  durationYears: number;
}

export const ADVISOR_GRANTS: readonly AdvisorGrantDefinition[] = [
  { id: "youth", name: "青基", threshold: 25, funding: 30, durationYears: 3 },
  { id: "general", name: "面上", threshold: 50, funding: 60, durationYears: 4 },
  { id: "excellent", name: "优青", threshold: 150, funding: 150, durationYears: 3 },
  { id: "distinguished", name: "杰青", threshold: 400, funding: 300, durationYears: 5 },
  { id: "academician", name: "院士", threshold: 1000, funding: 600, durationYears: 0 },
];

export function createAdvisorProgressState(): AdvisorProgressState {
  return {
    researchAccumulation: 20,
    funding: 30,
    cumulativeFunding: 30,
    horizontalProgress: 0,
    verticalProgress: 0,
    playerProjectCompletions: { horizontal: 0, vertical: 0 },
    playerProjectParticipation: { horizontal: false, vertical: false },
    nextProject: "horizontal",
    monthlyActivity: "暂无项目安排",
    awards: [],
    pendingApplication: null,
    countedPaperIds: [],
    lastSettledTotalMonths: null,
    lastHorizontalTotalMonths: null,
    lastProjectTotalMonths: null,
  };
}

function getHighestAdvisorAwardIndex(advisor: AdvisorProgressState): number {
  return ADVISOR_GRANTS.reduce((highest, grant, index) => advisor.awards.some((award) => award.id === grant.id)
    ? index : highest, -1);
}

export function getAdvisorRankLabel(advisor: AdvisorProgressState): string {
  return ["讲师", "副教授", "四级教授", "三级教授", "二级教授", "一级教授"][getAdvisorRankIndex(advisor)]!;
}

export function getAdvisorRankIndex(advisor: AdvisorProgressState): number {
  return getHighestAdvisorAwardIndex(advisor) + 1;
}

export function getAdvisorMeetingAttendancePercent(advisor: AdvisorProgressState): number {
  return 60 - (getHighestAdvisorAwardIndex(advisor) + 1) * 10;
}

export function getAdvisorMonthlySalary(_advisor: AdvisorProgressState, degree: Degree): number {
  return ADVISOR_SALARY[degree];
}

export function getAdvisorMonthlySalaryBonus(advisor: AdvisorProgressState, degree: Degree): number {
  return advisor.funding >= LAB_PROJECT_VERTICAL_FUNDING_THRESHOLD ? ADVISOR_SALARY_BONUS[degree] : 0;
}

export function getAdvisorSalaryPayment(advisor: AdvisorProgressState, degree: Degree) {
  return { payment: getAdvisorMonthlySalary(advisor, degree) + getAdvisorMonthlySalaryBonus(advisor, degree) };
}

export function getAdvisorGrantLimit(advisor: AdvisorProgressState): number {
  return advisor.awards.length > 0 ? 2 : 1;
}

export function getActiveAdvisorGrants(advisor: AdvisorProgressState, calendarYear: number) {
  return advisor.awards.filter((award) => award.endYear !== null && award.endYear > calendarYear);
}

export function getEligibleAdvisorGrant(advisor: AdvisorProgressState, calendarYear: number): AdvisorGrantDefinition | null {
  const highest = getHighestAdvisorAwardIndex(advisor);
  const hasProjectSlot = getActiveAdvisorGrants(advisor, calendarYear).length < getAdvisorGrantLimit(advisor);
  const candidates = ADVISOR_GRANTS.filter((grant, index) => {
    if (index <= highest) return false;
    return grant.id === "academician"
      ? advisor.awards.some((award) => award.id === "distinguished")
      : hasProjectSlot;
  });
  return [...candidates].reverse().find((grant) => advisor.researchAccumulation >= grant.threshold)
    ?? candidates[0] ?? null;
}

export function getAdvisorGrantSuccessChance(researchSnapshot: number, grant: AdvisorGrantDefinition): number {
  return Math.max(0, Math.min(1, (researchSnapshot - grant.threshold * 0.8) / (grant.threshold * 0.2)));
}

export function getAdvisorApplicationSummary(state: GameState): string {
  if (state.month <= 0 || state.totalMonths <= 0) return "入学后开放";
  const advisor = state.advisorProgressState;
  const pending = advisor.pendingApplication;
  if (pending) {
    const name = ADVISOR_GRANTS.find((grant) => grant.id === pending.id)!.name;
    const year = getAcademicCalendarYear(state.year, state.month);
    return year > pending.calendarYear || (year === pending.calendarYear && getAcademicCalendarMonth(state.month) >= 8)
      ? `${name}结果已公布` : `${name}申请中 · 8月公布`;
  }
  const highest = getHighestAdvisorAwardIndex(advisor);
  if (highest === ADVISOR_GRANTS.length - 1) return "已当选院士";
  const year = getAcademicCalendarYear(state.year, state.month);
  const applicationYear = year + (getAcademicCalendarMonth(state.month) >= 3 ? 1 : 0);
  const eligible = getEligibleAdvisorGrant(advisor, applicationYear);
  if (eligible) return `下次3月申请${eligible.name} · 稳获批积累${eligible.threshold}`;
  if (getActiveAdvisorGrants(advisor, applicationYear).length >= getAdvisorGrantLimit(advisor) && highest < 3) {
    return "下次3月限项 · 等待项目名额释放";
  }
  const next = ADVISOR_GRANTS[highest + 1]!;
  return `${next.name}门槛${next.threshold} · 每年3月申请`;
}

function getAdvisorPaperScore(paper: Paper): number {
  const journal = paper.journalTarget ?? paper.publication?.journalTarget;
  return journal ? getJournalDefinition(journal).researchScore : paper.target ? SCORE_BY_TARGET[paper.target] : 0;
}

export function syncAdvisorResearchAccumulation(state: GameState): GameState {
  if (!state.selectedAdvisorName || state.phase === "setup") return state;
  const counted = new Set(state.advisorProgressState.countedPaperIds);
  const fellowIds = new Set(state.fellowProgressState.map((profile) => profile.id));
  let scoreGain = 0;
  const newIds: string[] = [];
  const fellowPapers = (state.fellowPapers ?? []).filter((paper) => fellowIds.has(paper.leadAuthorId ?? ""));
  for (const paper of [...state.papers, ...state.externalPublications, ...fellowPapers]) {
    if (paper.status !== "published" || counted.has(paper.id)
      || paper.leadAuthorId === "lover" || paper.leadAuthorId?.startsWith("lover-")) continue;
    const score = getAdvisorPaperScore(paper);
    if (score <= 0) continue;
    counted.add(paper.id);
    newIds.push(paper.id);
    scoreGain += score;
  }
  if (newIds.length === 0) return state;
  return {
    ...state,
    advisorProgressState: {
      ...state.advisorProgressState,
      researchAccumulation: state.advisorProgressState.researchAccumulation + scoreGain,
      countedPaperIds: [...state.advisorProgressState.countedPaperIds, ...newIds],
    },
  };
}

export function getAdvisorTaskSanCost(
  state: GameState,
  projectType: "horizontal" | "vertical" = "horizontal",
): number {
  return getRelationshipSanCost(
    state,
    projectType === "vertical" ? ADVISOR_VERTICAL_SAN_COST : ADVISOR_HORIZONTAL_SAN_COST,
  );
}

export function advanceAdvisorProject(
  state: GameState,
  projectType: "horizontal" | "vertical",
  random: () => number = gameRandom,
): GameState {
  if (state.phase !== "playing" || !state.selectedAdvisorName) return state;
  if (state.advisorProgressState.lastPlayerProjectTotalMonths === state.totalMonths) return pushNoOpLog(state, "科研项目：本月已推进，下月恢复");
  const sanCost = getAdvisorTaskSanCost(state, projectType);
  const payment = quoteSanPayment(state, sanCost);
  if (!payment.allowed) return pushNoOpLog(state, `科研项目：SAN不足，需要${sanCost}`);
  const progress = Math.floor(getEffectiveResearch(state) + Math.floor(random() * 6));
  const paidState = pushMilestoneLog({
    ...paySanCost(state, sanCost),
    advisorProgressState: {
      ...state.advisorProgressState,
      lastPlayerProjectTotalMonths: state.totalMonths,
      lastProjectTotalMonths: state.totalMonths,
      ...(projectType === "horizontal" ? { lastHorizontalTotalMonths: state.totalMonths } : {}),
    },
  }, `推进${projectType === "horizontal" ? "横向" : "纵向"}项目：${formatSanPayment(payment)}，进度 +${progress}`, "advisor-project-action");
  return advanceSharedLabProject(paidState, projectType, progress, random, "player").state;
}

export function getAdvisorGrantResultContext(state: GameState, application: AdvisorGrantApplication): AdvisorGrantResultContext {
  const grant = ADVISOR_GRANTS.find((definition) => definition.id === application.id)!;
  const advisor = state.advisorProgressState;
  const successChance = grant.id !== "academician" || advisor.awards.some((award) => award.id === "distinguished")
    ? getAdvisorGrantSuccessChance(application.researchSnapshot, grant) : 0;
  const success = successChance >= 1 || application.resultRoll < successChance;
  const awardedAdvisor = success ? {
    ...advisor,
    awards: [...advisor.awards, {
      id: grant.id,
      awardedYear: application.calendarYear,
      startYear: grant.durationYears > 0 ? application.calendarYear + 1 : null,
      endYear: grant.durationYears > 0 ? application.calendarYear + grant.durationYears : null,
    }],
  } : advisor;
  return {
    application: { ...application }, grantName: grant.name, funding: grant.funding, success, successChance,
    rank: getAdvisorRankLabel(awardedAdvisor),
  };
}

export function settleAdvisorGrantResult(state: GameState, application: AdvisorGrantApplication): GameState {
  const advisor = state.advisorProgressState;
  const pending = advisor.pendingApplication;
  if (!pending || pending.id !== application.id || pending.calendarYear !== application.calendarYear
    || pending.researchSnapshot !== application.researchSnapshot || pending.resultRoll !== application.resultRoll) return state;
  let nextState = { ...state, advisorProgressState: { ...advisor, pendingApplication: null } };
  if (advisor.awards.some((award) => award.id === application.id)) return nextState;
  const context = getAdvisorGrantResultContext(state, application);
  if (!context.success) return nextState;
  const grant = ADVISOR_GRANTS.find((definition) => definition.id === application.id)!;
  nextState = {
    ...nextState,
    advisorProgressState: {
      ...nextState.advisorProgressState,
      funding: advisor.funding + grant.funding,
      awards: [...advisor.awards, {
        id: grant.id, awardedYear: application.calendarYear,
        startYear: grant.durationYears > 0 ? application.calendarYear + 1 : null,
        endYear: grant.durationYears > 0 ? application.calendarYear + grant.durationYears : null,
      }],
    },
  };
  return recordLabFinance(nextState, "grant-income", grant.funding);
}

export function settleAdvisorMonth(state: GameState, random: () => number = gameRandom): GameState {
  if (state.phase !== "playing" || !state.selectedAdvisorName || state.totalMonths <= 1) return state;
  if ((state.advisorProgressState.lastSettledTotalMonths ?? -1) >= state.totalMonths) return state;
  let nextState = syncAdvisorResearchAccumulation(state);
  let advisor: AdvisorProgressState = {
    ...nextState.advisorProgressState,
    lastSettledTotalMonths: state.totalMonths,
  };
  if (state.totalMonths > 0 && advisor.lastAdvisorProjectTotalMonths !== state.totalMonths) {
    const projectType = advisor.nextProject ?? "horizontal";
    const progress = 10 + getCaptainLevel(state, "advisor", "normal");
    const result = advanceSharedLabProject({ ...nextState, advisorProgressState: advisor }, projectType, progress, random);
    nextState = result.state;
    advisor = {
      ...nextState.advisorProgressState,
      nextProject: projectType === "horizontal" ? "vertical" : "horizontal",
      lastAdvisorProjectTotalMonths: state.totalMonths,
      lastProjectTotalMonths: state.totalMonths,
      monthlyActivity: `${projectType === "horizontal" ? "横向" : "纵向"}进度 +${progress}${result.completed > 0 ? projectType === "vertical" ? "（项目完成），指导论文" : "（项目完成）" : ""}`,
    };
  }
  const calendarMonth = getAcademicCalendarMonth(state.month);
  const calendarYear = getAcademicCalendarYear(state.year, state.month);
  const pending = advisor.pendingApplication;
  if (pending && (calendarYear > pending.calendarYear || (calendarYear === pending.calendarYear && calendarMonth >= 8))) {
    if (advisor.awards.some((award) => award.id === pending.id)) {
      advisor = { ...advisor, pendingApplication: null };
    } else {
      nextState = enqueueEventQueueItem(nextState, createAdvisorGrantResultEvent(
        getAdvisorGrantResultContext({ ...nextState, advisorProgressState: advisor }, pending),
      ));
    }
  }
  if (calendarMonth === 3 && advisor.pendingApplication === null) {
    const grant = getEligibleAdvisorGrant(advisor, calendarYear);
    if (grant) {
      advisor = { ...advisor, pendingApplication: {
        id: grant.id, calendarYear, researchSnapshot: advisor.researchAccumulation,
        resultRoll: Math.max(0, Math.min(0.999999999999, random())),
      } };
      nextState = pushLog(nextState, `年度申请：导师提交${grant.name}申请，科研积累${advisor.researchAccumulation}，8月公布`);
    } else if (getHighestAdvisorAwardIndex(advisor) < ADVISOR_GRANTS.length - 1) {
      nextState = pushLog(nextState, "年度申请：导师暂无不限项的新项目，本年不申请");
    }
  }
  return settleAdvisorGuidance({ ...nextState, advisorProgressState: advisor }, random);
}
