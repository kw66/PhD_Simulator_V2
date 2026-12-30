import { renderSanPayment } from "./v2-render-san-payment";
import { getTalentTriggerDisplay } from "./v2-talent-trigger-display";
import { formatEventRecoveryDisplay, formatEventResultResistance } from "./v2-event-result-display";
import { renderSettingsSection } from "./v2-render-settings";
import { renderMessageComposer } from "./v2-render-community";
import { usesGameplayRulesFrom } from "../core/v2-rule-context";
import { getApplicablePaperPromotions } from "../core/v2-paper-promotion-eligibility";
import { getEffectiveResearch, getEffectiveSocial } from "../core/v2-effective-attributes";
import { getCoffeeGrowthInterval, getCoffeeMachineOwnedText, getCurrentCoffeeBonus } from "../core/v2-coffee-system";
import "../styles/workstation-unified.css";
import "../styles/relationship-unified.css";
import "../styles/talent-unified.css";
import "../styles/settings-unified.css";
import "../styles/navigation-effects.css";
import "../styles/rails-unified.css";
import { PAPER_TERM_TRANSLATIONS } from "./v2-paper-terms";
import { AI_SLOT_IDS, consumeActiveOperation, createAiBuffs, getActiveOperationAllowance, getAiCollaborationStatus, getAiModelForTotalMonths, hasAiReimbursement } from "../core/v2-ai-shop";
import { formatCompactSanPayment, quoteSanPayment } from "../core/v2-role-talent-costs";
import { PAPER_SLOT_RESEARCH_THRESHOLDS, SCORE_BY_TARGET } from "../core/v2-content";
import { getAcademicCalendarMonth, getAcademicCalendarYear } from "../core/v2-calendar";
import { getCitationStats } from "../core/v2-citation-stats";
import { getConferenceInfo, getConferenceLocation } from "../core/v2-conference-catalog";
import { getEventChoiceRiskDetails } from "../core/v2-event-choice-risk";
import { getResolvableQueuedEvent, refreshEventRestAvailability } from "../core/v2-engine-event-resolution";
import { canRewindPendingEvent } from "../core/v2-event-replay";
import { hasRandomOutcome, RANDOM_OUTCOME_HINT } from "../core/v2-event-choice-random";
import "../styles/event-choice-risk.css";
import type { ConferenceRegionId } from "../core/v2-conference-system";
import { getCurrentEvent, getEventQueuePriority, getSortedEventQueue } from "../core/v2-event-queue";
import { canAutoResolveLinearEvent, isEventBlocking, isLinearEvent } from "../core/v2-event-auto-resolution";
import { isTransientUiHintLog } from "../core/v2-engine-helpers";
import { getTeachersDayResultPreviews } from "../core/v2-fixed-events-teachers-day";
import { getPaperMasteryCount, getPaperMasteryBonuses, PAPER_MASTERY_ACTIONS, PAPER_MASTERY_LABELS } from "../core/v2-paper-mastery";
import { getEntertainmentGrowth } from "../core/v2-entertainment-growth";
import { hasFullGear, hasPerfectWorkstation } from "../core/v2-meeting-system";
import {
  ACTIVITY_WIN_RATE_CAP,
  BADMINTON_VICTORY_THRESHOLD,
  getBadmintonStrength,
  getPokerWinRate,
  getPartTimeGrowthInterval,
} from "../core/v2-growth-system";
import { getBikeGrowthThreshold, getBikeSanCapLimit, getBikeTierDefinition } from "../core/v2-bike-system";
import { getActiveBuffs, getActiveOperationSanDelta } from "../core/v2-buffs";
import { previewNextMonthEffects } from "../core/v2-monthly-effects";
import { getFellowName, getFellowResearchTopic, getFellowRoleLabel, getFellowsInCardOrder } from "../core/v2-fellow-progression";
import { getFellowDiscussionSanCost } from "../core/v2-fellow-actions";
import { getRelationshipActivityDetails } from "../core/v2-relationship-activity-history";
import { getSanTimeline } from "../core/v2-san-history";
import { getFellowCurrentPaper } from "../core/v2-fellow-research";
import { getFellowAcademicLabel, getFellowResearchScore, getStudentAcademicLabel } from "../core/v2-fellow-academic";
import { getNextMonthLabPayroll } from "../core/v2-lab-payroll";
import { getLabFinanceMonthSummary, getTotalLabSpending } from "../core/v2-lab-finance-ledger";
import { renderJournalAcceptanceEvent, renderPaperReviewEvent } from "./v2-render-paper-review";
import { renderGraduationCards, renderThesisReviewReports } from "./v2-render-graduation";
import { getGraduationPreparationYear } from "../core/v2-thesis-rules";
import { getLabReimbursementCount } from "../core/v2-lab-reimbursement";
import { compactRelationshipActivity, summarizeRelationshipActivity } from "./v2-relationship-activity";
import { formatMoney, roundMoney } from "../core/v2-money";
import { formatAttribute, formatAttributeDetail } from "../core/v2-attribute-format";
import { getRoleTalentInvestmentLevel } from "../core/v2-role-talent-investments";
import { getRoleTalentLevel } from "../core/v2-role-talent-state";
import { getPlayerAttributeCap, getPlayerResistanceReduction } from "../core/v2-player-attributes";
import { getAnnualLabSocialRewards, getPlayerAnnualResearchGrowth, getFellowPublicationTotals } from "../core/v2-lab-talent";
import { LOVER_ROUTES, getLoverDateFailure, getLoverNextReward, getLoverPassiveGains, getLoverRouteCost, getLoverRouteGain, getLoverRouteProgress } from "../core/v2-lover-progression";
import { previewPartTimeWork } from "../core/v2-part-time-work";
import { getLoverName } from "../core/v2-lover-system";
import { getLoverGiftCount } from "../core/v2-lover-gift";
import { getInternshipExperimentEffect, getInternshipMonthlyIncome, getInternshipMonthlyStats, getInternshipSalaryPayment, getInternshipStatus, getPublishedAPaperCount } from "../core/v2-internship-system";
import { getJointTrainingCitationCapBonus } from "../core/v2-joint-training-system";
import {
  getAcceptedPaperScore,
  getPaperPromotionCost,
  getPaperPromotionMultiplierBonus,
  getPaperPromotionMoneyCost,
} from "../core/v2-publication-rules";
import { getPaperCitationMultiplier, getPaperConferencePromotionMultiplier } from "../core/v2-publication-system";
import { getPublicationTalentChecklist } from "../core/v2-publication-talent";
import { getAvailablePaperSlotCount, getPaperDecayReduction, getPaperSubmissionFailure, getWorkstationPaperSlotMap, PAPER_REVIEW_MONTHS } from "../core/v2-paper-rules";
import { getPaperScoreBreakdown, getRoleCollaborationScore } from "../core/v2-paper-collaboration";
import { getAvailablePaperTopics, getPaperHeatTier } from "../core/v2-paper-topics";
import {
  ADVISOR_GRANTS,
  getActiveAdvisorGrants,
  getAdvisorGrantLimit,
  getAdvisorMeetingAttendancePercent,
  getAdvisorRankLabel,
  getAdvisorTaskSanCost,
  getEligibleAdvisorGrant,
} from "../core/v2-advisor-progress";
import { getAdvisorHorizontalReward, LAB_PROJECT_VERTICAL_FUNDING_THRESHOLD } from "../core/v2-lab-projects";
import {
  getCalendarForTotalMonths,
  getRoleDefinition,
  getMonthLimitByDegree,
  isPreEnrollmentState,
} from "../core/v2-progression";
import {
  getReadingIdeaBonus,
  previewReadPaperAction,
} from "../core/v2-reading-system";
import { getResearchExperimentCostBreakdown, previewResearchOperation, RESEARCH_OPERATION_SAN_COST } from "../core/v2-research-operation";
import { getJournalDefinition, getJournalScore, getJournalSubmissionFailure } from "../core/v2-journal-system";
import {
  RANDOM_ADVISOR_GIVEN_CHARS,
  RANDOM_ADVISOR_NAMES,
  RANDOM_ADVISOR_SURNAMES,
} from "../core/v2-random-name";
import {
  DISEASE_MONTH_END_CHANGE_BY_SAN_TIER,
  getSeasonByMonth,
  getSeasonSanModifier,
  getTierResistChance,
} from "../core/v2-sanity-rules";
import {
  getChairMonthlyRecovery,
  getShopExperimentMoneyDiscount,
  getShopPaperActionModifier,
  getShopReadSanDiscount,
} from "../core/v2-shop-items-effects";
import { getRoleRestSanGain } from "../core/v2-role-talent-rest";
import { getGpuTierDefinition } from "../core/v2-shop-items";
import type { DateDisplayMode, EventStage, FellowProgressProfile, GameLogEntry, GameState, JournalTarget, LoverTypeId, Paper, PaperActionType, PaperPromotionId, PendingEvent } from "../core/v2-types";
import { getEventNarrativeNames } from "../core/v2-event-narrative";
import {
  type PlayRenderUiState,
  type PlayTabId,
  type ResearchSortMode,
  type ReplayTransportUiState,
  type TalentPanelTabId,
} from "./v2-render-types";
import { renderShopSection as renderInteractiveShopSection } from "./v2-render-shop-panel";
import { buildBuffDisplayBuckets, getLabExperimentMoneySource } from "./v2-render-buffs";
import { hasScholarshipDisqualification } from "../core/v2-academic-integrity";
import { renderGameFeedbackOverlay } from "./v2-render-community";
import { SHOW_ALL_MODULES_DURING_DEVELOPMENT } from "../core/v2-development-flags";
import { renderPlayHelpInlineToggle, renderPlayHelpPanel } from "./v2-play-help";
import { isEndingSystemLog, renderEndingLog, renderEndingScreen } from "./v2-render-ending";
import type { EventLayoutSample } from "./v2-event-layout";
import { animationNumberAttributes, animationBarAttribute, renderAnimatedNumber, renderAnimatedAttributeNumber, renderAnimatedTemplate } from "./v2-render-animation";
import { getEventOpeningArt } from "./v2-event-art";
import { renderDesignedGrowthBoard } from "./v2-render-setup-screen";
import { getCaptainRelationshipTagHint, renderCaptainTags } from "./v2-render-captain-tags";
import { renderRewinderPreview } from "./v2-render-rewinder";
import { renderAcademicArchive } from "./v2-render-rewinder-academic";
import { isAcademicArchivePending } from "../core/v2-rewinder-academic";
import { getAcademicDisplayCounters } from "../core/v2-rewinder-academic-record";
import { renderRewinderEvent, type RewinderAct } from "./v2-render-rewinder-event";
import { getAdvisorGuidanceSummary } from "../core/v2-advisor-guidance";
import { getDesignedTalentNodes } from "../core/v2-role-talent-definitions";
import { getCurseDebtPayoffAmount, getMonthEndIllnessDelta, settleCurseMonthStart } from "../core/v2-curse-system";
import { getCaptainAdvisorGuidanceBonus, getCaptainGuidanceMultiplier, getCaptainAffinityCap, getCaptainCooperationMax, getCaptainLevel, getCaptainLoverId, getCaptainLoverIntimacyCap, getCaptainLoverResearchCap, getCaptainLoverRouteMax, getCaptainProjectMax, getCaptainResearchCap, getCaptainTag, isCaptain } from "../core/v2-captain-state";

const ATTR_TIER_THRESHOLDS = [6, 12, 18] as const;
const RESEARCH_CHORE_SAN_DISCOUNT = [0, 1, 2, 3] as const;
const FUTURE_MONTH_LOOKAHEAD = 6;
const PENDING_PAGE_SIZE = 6;
export const RESEARCH_PAGE_SIZE = 5;
const RELATIONSHIP_SLOT_UNLOCK_THRESHOLDS = [0, 0, 6, 12, 18] as const;
const DEFERRED_GAMEPLAY_ACTION_ATTRIBUTES = 'disabled aria-disabled="true" data-gameplay-status="deferred"';

function getSubmittablePaperCount(state: GameState): number {
  return state.papers.filter((paper) => paper.status === "draft" && getPaperSubmissionFailure(paper, "C") === null).length;
}

function getAvailablePromotionCount(state: GameState): number {
  if (state.phase !== "playing") return 0;
  return [...state.papers, ...state.externalPublications].filter((paper) => (
    paper.status === "published" && paper.nonFirstAuthor !== true && paper.publication
  )).reduce((count, paper) => {
    const promotions = paper.publication?.promotions ?? { arxiv: false, github: false, xiaohongshu: false, quantum: false };
    const ids = getApplicablePaperPromotions(paper);
    return count + ids.filter((id) => {
      if (promotions[id] === true) return false;
      return quoteSanPayment(state, getPaperPromotionCost(id, state)).allowed
        && state.player.money >= getPaperPromotionMoneyCost(id);
    }).length;
  }, 0);
}

function getAvailableRelationshipActionCount(state: GameState): number {
  if (state.phase !== "playing" || isGameplayModuleLocked(state)) return 0;
  const advisorAvailable = Boolean(state.selectedAdvisorName)
    && state.relationshipState.advisorCount > 0
    && state.advisorProgressState.lastPlayerProjectTotalMonths !== state.totalMonths
    && (["horizontal", "vertical"] as const).some((projectType) => quoteSanPayment(state, getAdvisorTaskSanCost(state, projectType)).allowed);
  const fellowAvailable = state.fellowProgressState.filter((profile) => (
    !profile.taskUsedThisMonth && quoteSanPayment(state, getFellowDiscussionSanCost(state, profile)).allowed
  )).length;
  const loverUsed = state.loverProgressState.taskUsedThisMonth
    || state.loverProgressState.lastDateTotalMonths === state.totalMonths;
  const loverAvailable = state.loverState.active
    && !loverUsed
    && (isDevelopmentPreEnrollmentPreview(state)
      || LOVER_ROUTES.some((route) => getLoverDateFailure(state, route) === null));
  return Number(advisorAvailable) + fellowAvailable + Number(loverAvailable);
}

function isGameplayModuleLocked(state: GameState): boolean {
  return isPreEnrollmentState(state) && !SHOW_ALL_MODULES_DURING_DEVELOPMENT;
}

function isDevelopmentPreEnrollmentPreview(state: GameState): boolean {
  return isPreEnrollmentState(state) && SHOW_ALL_MODULES_DURING_DEVELOPMENT;
}

function getDeferredGameplayActionAttributes(state: GameState): string {
  return isPreEnrollmentState(state) && SHOW_ALL_MODULES_DURING_DEVELOPMENT
    ? "data-gameplay-status=\"deferred\""
    : DEFERRED_GAMEPLAY_ACTION_ATTRIBUTES;
}

type AttrTierId = "san" | "research" | "social" | "favor";

type EffectBucketItem = {
  id: string;
  label: string;
  sources: string[];
  isDebuff?: boolean;
  category?: "san" | "research" | "money" | "action" | "relationship" | "publication" | "attribute" | "general";
};

type TalentPanelItem = {
  id: string;
  icon: string;
  name: string;
  active: boolean;
  tagLabel?: string;
  ruleCard?: boolean;
  hideStatus?: boolean;
  identity?: { name: string; detail: string };
  description: string;
  descriptionTooltip?: string;
  detail?: string;
  requirement?: string;
  metrics?: Array<{ label: string; value: string; tooltip?: string; highlight?: boolean; animation?: { template: string; values: Record<string, number>; displays?: Record<string, string> } }>;
  descriptionAnimation?: { template: string; values: Record<string, number>; displays?: Record<string, string> };
  rewardTable?: { label: string; columns: string[]; rows: string[][]; currentRow?: number };
  advisorSalaryPager?: { startIndex: number; lastStartIndex: number };
  labInheritancePager?: { page: number };
  loverRewardPager?: { page: number };
  internshipPager?: { page: number };
  gameGrowthPager?: { page: number };
  rewardRules?: string[];
  progress?: { label: string; value: number; max: number; valueLabel: string; displayValue?: number; animateMax?: boolean; showLabel?: boolean };
};

type LogPage = {
  kind?: "ending";
  monthKey: number;
  label: string;
  entries: GameLogEntry[];
};

type TodoPreviewItem = {
  title: string;
  timeText: string;
  monthsLater: number;
  sortOrder: number;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}


function renderEventInlineHtml(value: string, names: readonly string[] = []): string {
  const html = escapeHtml(normalizeGameDisplayText(value))
    .replace(/\*\*([^*\n]+)\*\*/gu, "<strong>$1</strong>")
    .replace(/\n/g, "<br>");
  if (names.length === 0) return html;
  const pattern = new RegExp([...new Set(names)].filter(Boolean).sort((left, right) => right.length - left.length)
    .map((name) => escapeHtml(name).replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")).join("|"), "gu");
  return html.split(/(<[^>]+>)/gu).map((part) => part.startsWith("<") ? part
    : part.replace(pattern, '<mark class="event-name-highlight">$&</mark>')).join("");
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function formatSignedNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return value >= 0 ? `+${formatMoney(value)}` : formatMoney(value);
}

function formatSignedAttribute(value: number): string {
  return `${value >= 0 ? "+" : ""}${formatAttributeDetail(value)}`;
}

function normalizeGameDisplayText(value: string): string {
  return value
    .replace(/实验室经费(?=\s*[+＋\-−]\s*\d)/gu, "科研经费")
    .replaceAll("金钱", "金币")
    .replace(/KTV\s*唱歌/gu, "KTV 唱歌");
}

function appendUniqueSource(target: string[], source: string): void {
  const normalized = source.trim();
  if (!normalized || target.includes(normalized)) {
    return;
  }
  target.push(normalized);
}

function upsertBucketItem(
  bucket: EffectBucketItem[],
  bucketId: string,
  label: string,
  source: string,
  isDebuff = false,
  category: EffectBucketItem["category"] = inferEffectCategory(bucketId, label),
): void {
  const normalizedLabel = label.trim();
  if (!normalizedLabel) return;

  const existing = bucket.find((item) => item.label === normalizedLabel && Boolean(item.isDebuff) === isDebuff);
  if (existing) {
    appendUniqueSource(existing.sources, source);
    return;
  }

  bucket.push({
    id: `${bucketId}-${bucket.length + 1}`,
    label: normalizedLabel,
    sources: source.trim() ? [source.trim()] : [],
    isDebuff,
    category,
  });
}

function inferEffectCategory(id: string, label: string): EffectBucketItem["category"] {
  if (id.includes("san") || label.includes("SAN")) return "san";
  if (id.includes("money") || label.includes("金币")) return "money";
  if (id.startsWith("shop-free")) return "money";
  if (id.includes("publication") || label.includes("论文")) return "publication";
  if (id.includes("relationship") || label.includes("人际")) return "relationship";
  if (id.includes("action") || label.includes("行动")) return "action";
  if (id.includes("research") || label.includes("科研") || /idea|实验/.test(label)) return "research";
  if (id.includes("social") || id.includes("favor")) return "attribute";
  return "general";
}

function getAcademicMonth(totalMonths: number): number {
  if (totalMonths <= 0) return 0;
  const remainder = totalMonths % 12;
  return remainder === 0 ? 12 : remainder;
}

function getDateDisplayMode(uiState: PlayRenderUiState): DateDisplayMode {
  return uiState.dateDisplayMode === "calendar" ? "calendar" : "academic";
}

function formatCalendarYear(year: number): string {
  return String(Math.max(0, Math.trunc(year)));
}

function formatGameDate(gameYear: number, gameMonth: number, mode: DateDisplayMode): string {
  if (gameMonth <= 0) return "入学前";
  if (mode === "calendar") {
    return `${formatCalendarYear(getAcademicCalendarYear(gameYear, gameMonth))}年${getAcademicCalendarMonth(gameMonth)}月`;
  }
  return `第${gameYear}年第${gameMonth}月`;
}

function getYearText(state: GameState, mode: DateDisplayMode): string {
  if (mode === "calendar") {
    return `${formatCalendarYear(getAcademicCalendarYear(state.year, state.month))}年`;
  }
  return `第${state.year}年`;
}

function getMonthText(state: GameState, mode: DateDisplayMode): string {
  if (isPreEnrollmentState(state)) return "入学前";
  return mode === "calendar" ? `${getAcademicCalendarMonth(state.month)}月` : `第${state.month}月`;
}

function getSeasonLabel(state: GameState): string | null {
  if (isPreEnrollmentState(state)) {
    return null;
  }

  const season = getSeasonByMonth(getAcademicMonth(state.totalMonths));
  if (season === "spring") return "春";
  if (season === "summer") return "夏";
  if (season === "autumn") return "秋";
  return "冬";
}

function getSeasonEffectText(state: GameState): string {
  const season = getSeasonByMonth(getAcademicMonth(state.totalMonths));
  if (season === "spring") return "春季：SAN消耗 -1";
  if (season === "summer") return state.eventSupport.hasParasol ? "夏季：遮阳伞抵消 SAN消耗 +1" : "夏季：SAN消耗 +1";
  if (season === "autumn") return "秋季：月初 SAN +1";
  return state.eventSupport.hasDownJacket ? "冬季：羽绒服抵消月初 SAN -1" : "冬季：月初 SAN -1";
}

function getRemainingMonthsText(state: GameState): string {
  const trainingLimit = getMonthLimitByDegree(state.degree);
  return `剩余${Math.max(0, trainingLimit - state.totalMonths)}月`;
}

function getAttrTier(value: number): number {
  if (value >= ATTR_TIER_THRESHOLDS[2]) return 3;
  if (value >= ATTR_TIER_THRESHOLDS[1]) return 2;
  if (value >= ATTR_TIER_THRESHOLDS[0]) return 1;
  return 0;
}

function getAttrTierName(kind: AttrTierId, value: number): string {
  const tier = getAttrTier(value);

  if (kind === "san") return ["崩溃", "虚弱", "强壮", "满血"][tier];
  if (kind === "research") return ["小白", "入门", "熟练", "大佬"][tier];
  if (kind === "social") return ["社恐", "合群", "活跃", "社牛"][tier];
  return ["陌生", "认可", "信任", "心腹"][tier];
}

function getAttrTierTooltip(kind: AttrTierId, value: number, illnessProbability = 0, effectiveValue = value, state?: GameState): string {
  const tier = getAttrTier(value);
  if (kind === "san") {
    const monthEndChange = state ? getMonthEndIllnessDelta(state) : DISEASE_MONTH_END_CHANGE_BY_SAN_TIER[tier];
    const signedChange = monthEndChange >= 0 ? `+${monthEndChange}` : String(monthEndChange);
    return `当前疾病概率 ${illnessProbability}%｜月末结算 ${signedChange}%`;
  }
  const baseResistance = getTierResistChance(value);
  const growthResistance = Math.round(Math.max(0, baseResistance - (state ? getPlayerResistanceReduction(state, kind, 1) : 0)) * 100);
  const lossResistance = Math.round(Math.max(0, baseResistance - (state ? getPlayerResistanceReduction(state, kind, -1) : 0)) * 100);
  const label = kind === "research" ? "科研" : kind === "social" ? "社交" : "好感";
  const resistanceText = growthResistance === lossResistance
    ? `${label}增减抵抗${growthResistance}%`
    : `${label}增长抵抗${growthResistance}%｜下降抵抗${lossResistance}%`;
  if (kind === "research") {
    return `${resistanceText}\n科研任务SAN减免${RESEARCH_CHORE_SAN_DISCOUNT[getAttrTier(effectiveValue)]}`;
  }
  return resistanceText;
}

function getAttrFillStateClass(value: number, cap: number, lowThreshold: number, dangerThreshold: number): string {
  const ratio = cap > 0 ? value / cap : 0;
  if (ratio >= 1) return " full-glow";
  if (dangerThreshold > 0 && value <= dangerThreshold) return " danger-flash";
  if (lowThreshold > 0 && value <= lowThreshold) return " low-warning";
  return "";
}

function renderProgressBar(fillClassName: string, percent: number): string {
  return `
    <div class="new-progress-bar">
      <div class="progress-fill ${fillClassName}" style="width:${clampPercent(percent).toFixed(1)}%;"></div>
    </div>
  `;
}

function renderAttrItem(
  icon: string,
  name: string,
  value: number,
  cap: number,
  tierKind: AttrTierId,
  fillClassName: string,
  illnessProbability = 0,
  effectiveValue = value,
  resistanceState?: GameState,
): string {
  const fillStateClass = tierKind === "san"
    ? getAttrFillStateClass(value, cap, 5, 2)
    : getAttrFillStateClass(value, cap, 3, 1);
  const safePercent = cap > 0 ? ((value + (value > 0 ? 1 : 0)) / (cap + 1)) * 100 : 0;
  const progressClassName = `${fillClassName}${fillStateClass}${value > 0 ? " is-nonzero" : ""}`;
  const displayedValue = formatAttribute(value, [0, 2, 3, 5, 6, 12, 18, 20, cap]);
  const displayedCap = formatAttribute(cap, [0, 2, 3, 5, 6, 12, 18, 20, value]);
  const effectiveHint = effectiveValue !== value
    ? `当前能力视为${formatAttributeDetail(effectiveValue)}，用于行动效果、条件与档位减免；属性增减、抵抗和结局仍按真实值${formatAttributeDetail(value)}计算`
    : "";
  const detailValue = formatAttributeDetail(value, [0, 2, 3, 5, 6, 12, 18, 20, cap]);
  const detailHint = detailValue !== displayedValue ? `${name} ${detailValue}/${formatAttributeDetail(cap)}` : "";
  const tooltip = [getAttrTierTooltip(tierKind, value, illnessProbability, effectiveValue, resistanceState), detailHint, effectiveHint].filter(Boolean).join("\n");

  return `
    <div
      class="new-attr-item attr-item-${tierKind}"
      data-player-stat="${tierKind}"
      data-stat-value="${value}"
      data-stat-cap="${cap}"
      tabindex="0"
      aria-label="${escapeHtml(`${name} ${displayedValue}/${displayedCap}，${getAttrTierName(tierKind, value)}，${tooltip}`)}"
      data-tooltip="${escapeHtml(tooltip)}"
    >
      <div class="new-attr-header">
        <span class="new-attr-icon">${icon}</span>
        <span class="new-attr-name">${name}</span>
        <span class="new-attr-value">${displayedValue}/${displayedCap}</span>
        <span class="new-attr-level attr-level-${tierKind}">${getAttrTierName(tierKind, value)}</span>
      </div>
      <div class="new-attr-bar-row">
        ${renderProgressBar(progressClassName, safePercent)}
      </div>
    </div>
  `;
}

function renderEffectItems(items: EffectBucketItem[], compact?: "single" | "month"): string {
  if (items.length === 0) {
    return "";
  }

  // Desktop keeps the original list and order. Phone rails keep one row,
  // prioritising reading and the two month-start resources over other items.
  const pinned = compact === "single"
    ? [items.find(item => item.id.startsWith("next-action:action:idea:bonus-")) ?? items[0]]
    : items.filter(item => item.id === "next-month-san" || item.id === "next-month-money");
  const overflow = compact && items.length > pinned.length;
  const chips = items
    .map((item) => `
      <button
        type="button"
        class="effect-chip is-${item.category ?? inferEffectCategory(item.id, item.label)}${item.isDebuff ? " is-debuff" : ""}"
        data-effect-id="${escapeHtml(item.id)}"
        ${overflow && !pinned.includes(item) ? 'data-effect-secondary' : ""}
        data-effect-sources="${escapeHtml(JSON.stringify(item.sources))}"
        aria-controls="new-effect-source-box"
        aria-pressed="false"
      >${escapeHtml(item.label)}</button>
    `)
    .join("");
  if (!overflow) return chips;
  const lines = items.map(item => [item.label, ...item.sources].join("\n"));
  return `${chips}<button type="button" class="effect-chip effect-more"
    data-effect-id="all-${compact}" data-effect-sources="${escapeHtml(JSON.stringify(lines))}"
    aria-controls="new-effect-source-box" aria-pressed="false"
    aria-label="查看全部${items.length}项${compact === "single" ? "下次效果" : "下个月初效果"}">全部 ${items.length} ›</button>`;
}

function buildNextMonthEffectItems(state: GameState): EffectBucketItem[] {
  if (state.phase === "finished" || state.totalMonths >= state.maxMonths) return [];
  const labels = { san: "SAN", research: "科研", social: "社交", favor: "好感", money: "金币" } as const;
  const resolution = previewNextMonthEffects(state);
  if (resolution.items.length === 0) return [];

  const items = (Object.keys(labels) as Array<keyof typeof labels>).flatMap((statId) => {
    const sources = resolution.items.flatMap((item) => {
      const value = item.appliedStats[statId] ?? 0;
      if (!Object.hasOwn(item.appliedStats, statId)) return [];
      const note = item.note ? `（${normalizeGameDisplayText(item.note)}）` : "";
      const displaySource = item.id === "base-san-recovery" || item.id === "debug-buff-base-recovery"
        ? "自然回复"
        : item.id === "advisor-salary" || item.id === "debug-buff-advisor-salary"
          ? `${state.degree === "phd" ? "博士" : "硕士"}工资`
          : normalizeGameDisplayText(item.source);
      const displayName = item.id === "base-san-recovery"
        || item.id === "debug-buff-base-recovery"
        || item.id === "advisor-salary"
        || item.id === "debug-buff-advisor-salary"
        ? "每月"
        : normalizeGameDisplayText(item.name);
      return [`${displaySource}：${displayName} ${statId === "money" ? formatSignedNumber(roundMoney(value)) : formatSignedAttribute(value)}${note}`];
    });
    const value = resolution.items.reduce((total, item) => total + (item.appliedStats[statId] ?? 0), 0);
    const alwaysShow = statId === "san" || statId === "money";
    if (!alwaysShow && (sources.length === 0 || value === 0)) return [];
    return [{
      id: `next-month-${statId}`,
      label: `${labels[statId]} ${statId === "money" ? formatSignedNumber(roundMoney(value)) : formatSignedAttribute(value)}`,
      sources,
      isDebuff: value < 0,
      category: inferEffectCategory(`next-month-${statId}`, labels[statId]),
    }];
  });
  if (state.loverState.active && state.loverProgressState.active
    && state.loverProgressState.sanDiscountMonths?.includes(state.totalMonths + 1)) {
    upsertBucketItem(items, "next-month-lover-play-discount", "SAN消耗 -1", "恋人玩耍 · 下个月生效，持续1个月");
  }
  for (const effect of resolution.items) {
    if (!effect.label) continue;
    upsertBucketItem(items, `next-month-${effect.id}`, effect.label,
      `${effect.source}：${effect.name}${effect.note ? ` · ${effect.note}` : ""}`);
  }
  return items;
}

function buildEffectBuckets(state: GameState): {
  permanent: EffectBucketItem[];
  monthly: EffectBucketItem[];
  single: EffectBucketItem[];
  nextMonth: EffectBucketItem[];
} {
  const permanent: EffectBucketItem[] = [];
  const monthly: EffectBucketItem[] = [];
  const single: EffectBucketItem[] = [];

  const experimentModifier = getShopPaperActionModifier(state.shopState, "experiment");
  const writingModifier = getShopPaperActionModifier(state.shopState, "writing");
  const readSanDiscount = getShopReadSanDiscount(state.shopState);
  let seasonalSanCostDelta = 0;
  const seasonalSanSources: string[] = [];

  if (!isPreEnrollmentState(state)) {
    const month = getAcademicMonth(state.totalMonths);
    const season = getSeasonByMonth(month);
    seasonalSanCostDelta = -getSeasonSanModifier(month, state.eventSupport);
    if (season === "spring") {
      seasonalSanSources.push("春季：SAN消耗 -1");
    } else if (season === "summer") {
      if (state.eventSupport.hasParasol) {
        upsertBucketItem(monthly, "season", "夏季炎热已抵消", "遮阳伞");
      } else {
        seasonalSanSources.push("夏季：SAN消耗 +1");
      }
    }
  }

  if (experimentModifier.bonus > 0) {
    upsertBucketItem(permanent, "permanent", `实验 +${experimentModifier.bonus}分`, "显卡");
  }
  if (experimentModifier.extraActions > 0) {
    upsertBucketItem(permanent, "permanent", `实验 +${experimentModifier.extraActions}次`, "显卡");
  }
  const experimentMoneyDiscount = getShopExperimentMoneyDiscount(state.shopState);
  if (experimentMoneyDiscount > 0) {
    upsertBucketItem(permanent, "gpu-experiment-money", `实验费用 -${experimentMoneyDiscount}`,
      "个人显卡 · 实验减费后由科研经费支付", false, "money");
  }
  if (writingModifier.bonus > 0) {
    upsertBucketItem(permanent, "permanent", `论文 +${writingModifier.bonus}分`, "机械键盘");
  }
  if (writingModifier.sanDiscount > 0) {
    upsertBucketItem(permanent, "permanent", `论文 SAN -${writingModifier.sanDiscount}`, "机械键盘");
  }
  if (readSanDiscount > 0) {
    upsertBucketItem(permanent, "permanent", `看论文 SAN -${readSanDiscount}`, "显示器");
  }
  const aiCoverageBuffs = getActiveBuffs(state.buffs).filter((buff) => (
    buff.shopEffects?.aiCostsCovered === true
    && (buff.shopEffects.aiCostsCoveredAtTotalMonths === undefined
      || buff.shopEffects.aiCostsCoveredAtTotalMonths === state.totalMonths
      || buff.shopEffects.aiCostsCoveredAtTotalMonths === state.totalMonths + 1)
    && (buff.shopEffects.aiCostsCoveredUses === undefined || buff.shopEffects.aiCostsCoveredUses > 0)
  ));
  if (aiCoverageBuffs.length > 0 || hasAiReimbursement(state)) {
    const uses = (month: number) => aiCoverageBuffs.reduce((total, { shopEffects }) =>
      (shopEffects?.aiCostsCoveredAtTotalMonths ?? state.totalMonths) === month
        ? total + (shopEffects?.aiCostsCoveredUses ?? 1) : total, 0);
    const current = uses(state.totalMonths) || (hasAiReimbursement(state) ? 1 : 0);
    const upcoming = uses(state.totalMonths + 1);
    const schedule = [current && `本月${current}次`, upcoming && `下月${upcoming}次`].filter(Boolean).join("、");
    upsertBucketItem(
      single,
      "single-ai-reimbursement",
      `AI报销 ×${current + upcoming}`,
      `导师经费：${schedule}，仅限付费购买或续费 AI，次数不跨月，经费不足时暂停`,
      false,
      "money",
    );
  }
  if (getLabReimbursementCount(state, "gpuTransaction") > 0) {
    upsertBucketItem(monthly, "monthly-gpu-reimbursement", "显卡报销", "本月购买或升级显卡一次，扣实际科研经费", false, "money");
  }
  if (getLabReimbursementCount(state, "workstationTransaction") > 0) {
    upsertBucketItem(monthly, "monthly-workstation-reimbursement", "工位报销", "本月键盘、显示器、办公椅或咖啡机购买／升级任选一次，扣实际科研经费", false, "money");
  }
  const entitlementCountText = (count: number) => count > 1 ? ` ×${count}` : "";
  const loverGiftCount = getLoverGiftCount(state);
  if (loverGiftCount > 0) {
    upsertBucketItem(single, "shop-free-lover-gift",
      `恋人回礼${entitlementCountText(loverGiftCount)}`,
      "恋人购物：下次付费购买或升级免费，含手动购买咖啡；优先使用导师报销，不消耗回礼；无其他可新购或升级项目时，可用于自动续费");
  }
  if (state.shopState.entitlements.gpuTransaction > 0) {
    upsertBucketItem(
      single,
      "shop-free-gpu",
      `显卡报销${entitlementCountText(state.shopState.entitlements.gpuTransaction)}`,
      "导师经费：下次购买或升级显卡免费，优先于恋人回礼使用",
    );
  }
  const workstationCount = state.shopState.entitlements.workstationTransaction;
  if (workstationCount > 0) {
    upsertBucketItem(single, "shop-free-workstation", `工位报销${entitlementCountText(workstationCount)}`,
      "导师经费：购买机械键盘、2K显示器、办公椅、咖啡机，或升级办公椅、咖啡机，任选一次免单；优先于恋人回礼使用");
  }
  const internship = getInternshipStatus(state);
  const internshipEffect = getInternshipExperimentEffect(state);
  const internshipSource = internship.kind === "remote3" ? "远程实习" : "大厂实习";
  // The subscription state is authoritative immediately after a purchase. Sync its
  // active AI Buffs into the display even when a caller has not refreshed state.buffs yet.
  const aiBuffById = new Map(createAiBuffs(state.aiShopState).map((buff) => [buff.id, buff]));
  const aiBuffIds = new Set(AI_SLOT_IDS.map((slot) => `ai-${slot}`));
  const displayBuffs = state.buffs
    .filter((buff) => !aiBuffIds.has(buff.id))
    .concat([...aiBuffById.values()]);
  const buffBuckets = buildBuffDisplayBuckets(internship.active ? [...displayBuffs, {
    id: "internship-experiment",
    name: internshipSource,
    source: internshipSource,
    timing: "monthly",
    remainingMonths: internship.remainingMonths,
    actionEffects: { experiment: { bonus: internshipEffect.bonus, multiplier: internshipEffect.multiplier } },
  }] : displayBuffs);
  const monthlyExperimentBuffs = getActiveBuffs(displayBuffs).filter((buff) =>
    buff.timing === "monthly" && Number.isFinite(buff.labExperimentMoneyDelta) && buff.labExperimentMoneyDelta !== 0);
  if (monthlyExperimentBuffs.length > 0 || internshipEffect.moneyDiscount > 0) {
    const netCostDelta = monthlyExperimentBuffs.reduce((total, buff) => total + (buff.labExperimentMoneyDelta ?? 0), 0)
      - internshipEffect.moneyDiscount;
    const sources = monthlyExperimentBuffs.map(getLabExperimentMoneySource);
    if (internshipEffect.moneyDiscount > 0) {
      sources.push(`${internshipSource} · 剩余 ${internship.remainingMonths} 月 · 实验费用 -${internshipEffect.moneyDiscount} · 实验减费后由科研经费支付`);
    }
    for (const source of sources) {
      upsertBucketItem(monthly, "monthly-experiment-money", `实验费用 ${formatSignedNumber(netCostDelta)}`,
        source, netCostDelta > 0, "money");
    }
  }
  for (const [timing, target] of [["permanent", permanent], ["monthly", monthly], ["next-action", single]] as const) {
    const buffs = getActiveBuffs(displayBuffs).filter((buff) => buff.timing === timing && buff.activeOperationSanDelta !== undefined);
    const delta = getActiveOperationSanDelta(buffs) + (timing === "monthly" ? seasonalSanCostDelta : 0);
    const sources = timing === "monthly" ? [...seasonalSanSources] : [];
    for (const buff of buffs) {
      const duration = timing === "permanent" ? "永久" : timing === "next-action" ? "生效后消耗"
        : buff.remainingMonths === null ? "持续生效" : `剩余 ${buff.remainingMonths} 月`;
      sources.push(`${buff.source} · ${duration} · SAN消耗 ${formatSignedAttribute(buff.activeOperationSanDelta ?? 0)}${buff.description?.trim() ? `：${buff.description.trim()}` : ""}`);
    }
    for (const source of sources) {
      upsertBucketItem(target, `${timing}:rule:active-operation-san-delta`, `SAN消耗 ${formatSignedAttribute(delta)}`, source, delta > 0);
    }
  }
  // Monthly stats are settled by the month-start preview. Keep their Buffs
  // permanent in state, but show the actual settlement only in “下个月初”
  // so the same SAN/money change is not listed in both sections.
  const permanentBuffItems = buffBuckets.permanent.filter((item) => (
    !item.id.startsWith("permanent:monthly-stat:")
  ));
  if (!hasScholarshipDisqualification(state)
    && state.papers.some((paper) => paper.imageMisusePending === true && paper.status !== "published")) {
    upsertBucketItem(permanent, "pending-image-misuse", "举报风险（待生效）",
      "涉事论文发表后，国奖入选会被举报取消；草稿丢弃或会议撤稿可避免生效，期刊不能撤稿。涉事论文引用减半。", true, "publication");
  }
  for (const [target, items] of [
    [permanent, permanentBuffItems],
    [monthly, buffBuckets.monthly],
    [single, buffBuckets.nextAction],
  ] as const) {
    for (const item of items) {
      if (target === monthly && item.id === "monthly:rule:lab-experiment-money-delta") continue;
      for (const source of item.sources) {
        upsertBucketItem(target, item.id, item.label, source, item.isDebuff, item.category);
      }
    }
  }

  return {
    permanent,
    monthly,
    single,
    nextMonth: buildNextMonthEffectItems(state),
  };
}

function renderDebtBalance(state: GameState): string {
  if (state.selectedRoleId !== "cursed-debt" || !state.curseState) return "";
  const debt = state.curseState.debt;
  const label = debt > 0 && debt < 0.01 ? "&lt;0.01" : formatMoney(debt);
  const payoff = getCurseDebtPayoffAmount(debt);
  const payment = Math.min(1, payoff);
  const nextDebt = settleCurseMonthStart({ ...state, totalMonths: state.totalMonths + 1 }, false).curseState?.debt ?? debt;
  const interest = Math.max(0, nextDebt - debt);
  const interestLabel = interest > 0 && interest < 0.01 ? "&lt;0.01" : formatMoney(interest);
  return `<button type="button" class="new-currency-action-card new-debt-repayment-button" data-action="repay-debt" data-delta="1"${state.phase !== "playing" || state.player.money < 1 || debt <= 0 ? " disabled" : ""} aria-label="提前还债，本次${formatMoney(payment)}金币">
    <span class="new-currency-action-name"><i data-lucide="hand-coins" aria-hidden="true"></i>-${formatMoney(payment)}金</span>
    <span class="new-currency-action-status"><span class="new-debt-balance" data-player-debt="${debt}">债务 ${label}金</span></span>
    <span class="new-currency-action-status">利息+${interestLabel}金</span>
  </button>`;
}

function renderCurrencyActions(state: GameState): string {
  const investmentLevel = getRoleTalentInvestmentLevel(state);
  const investedMoney = (state.roleTalents?.investments ?? []).reduce((sum, item) => sum + item.principal, 0);
  const goldPowerAvailable = state.selectedRoleId === "rich" && getRoleTalentLevel(state, "gold-power-alpha") > 0;
  const goldPowerEnabled = state.roleTalents?.goldPowerEnabled === true;
  const debt = renderDebtBalance(state);
  if (!investmentLevel && !goldPowerAvailable && !debt) return "";
  return `<div class="new-currency-actions" aria-label="金币相关操作">
    ${debt}
    ${investmentLevel > 0 ? `<div class="new-investment-control"><button type="button" class="new-currency-action-card new-investment-button" data-action="invest-money"${state.player.money < 5 || state.phase !== "playing" ? " disabled" : ""} aria-label="投资5金币，目前在投${formatMoney(investedMoney)}金币">
      <span class="new-currency-action-name"><i data-lucide="piggy-bank" aria-hidden="true"></i>-5金币</span><span class="new-currency-action-status" title="在投${formatMoney(investedMoney)}金">在投${formatMoney(investedMoney)}金</span>
    </button><button type="button" class="new-investment-batch" data-ui-investment-batch aria-label="批量投资" aria-haspopup="dialog" title="批量投资"${state.player.money < 5 || state.phase !== "playing" ? " disabled" : ""}>▾</button></div>` : ""}
    ${goldPowerAvailable ? `<button type="button" class="new-currency-action-card new-gold-power-button" data-action="toggle-gold-power" aria-pressed="${goldPowerEnabled}"${state.phase !== "playing" ? " disabled" : ""}>
      <span class="new-currency-action-name"><span class="new-gold-power-check" aria-hidden="true">${goldPowerEnabled ? "✓" : ""}</span>金之力</span>
    </button>` : ""}
  </div>`;
}

function renderLeftRail(state: GameState): string {
  const effectBuckets = buildEffectBuckets(state);
  const role = getRoleDefinition(state.selectedRoleId);
  const playerName = state.playerName?.trim();
  const remainingActions = Math.max(0, state.actionState.limit - state.actionState.used);
  const displayName = playerName || "？？？";

  return `
    <aside class="play-left-rail new-left-container">
      <div class="new-attr-panel" id="new-attr-panel">
        ${renderAttrItem("🧠", "SAN值", state.player.san, state.sanCap, "san", "san", state.illnessProbability, state.player.san, state)}
        ${renderAttrItem("💡", "科研能力", state.player.research, getPlayerAttributeCap(state, "research"), "research", "research", 0, getEffectiveResearch(state), state)}
        ${renderAttrItem("🤝", "社交能力", state.player.social, getPlayerAttributeCap(state, "social"), "social", "social", 0, getEffectiveSocial(state), state)}
        ${renderAttrItem("👨‍🏫", "导师好感", state.player.favor, getPlayerAttributeCap(state, "favor"), "favor", "favor", 0, state.player.favor, state)}
        <div class="new-attr-item new-currency-item" data-player-stat="money" data-stat-value="${roundMoney(state.player.money)}" aria-label="${escapeHtml(`${displayName}，${role.name}，金币 ${formatMoney(state.player.money)}`)}">
          <div class="new-attr-header new-identity-money-header">
            <span class="new-player-identity"><span class="new-player-name" title="${escapeHtml(displayName)}">${escapeHtml(displayName)}</span><span class="new-player-role" title="${escapeHtml(role.name)}">${escapeHtml(role.name)}</span></span>
            <span class="new-player-action-points" aria-label="行动点 ${remainingActions}/${state.actionState.limit}"><span aria-hidden="true">👣</span>行动点 ${renderAnimatedNumber("player:actions:remaining", remainingActions)}/${renderAnimatedNumber("player:actions:limit", state.actionState.limit)}</span>
            <span class="new-currency-value"><span class="new-currency-icon" aria-hidden="true">💰</span>${formatMoney(state.player.money)}</span>
          </div>
          ${renderCurrencyActions(state)}
        </div>
      </div>

      <div class="new-effect-panel" id="new-effect-panel">
        <div class="new-effect-grid" id="new-effect-grid">
          <div class="new-effect-section" id="new-effect-section-permanent">
            <div class="new-effect-subtitle">永久效果</div>
            <div class="new-effect-list" id="new-permanent-effect-list">${renderEffectItems(effectBuckets.permanent)}</div>
          </div>
          <div class="new-effect-section" id="new-effect-section-monthly">
            <div class="new-effect-subtitle">本月效果</div>
            <div class="new-effect-list" id="new-monthly-effect-list">${renderEffectItems(effectBuckets.monthly)}</div>
          </div>
          <div class="new-effect-section" id="new-effect-section-single">
            <div class="new-effect-subtitle">下次效果</div>
            <div class="new-effect-list" id="new-single-effect-list">${renderEffectItems(effectBuckets.single, "single")}</div>
          </div>
          <div class="new-effect-section" id="new-effect-section-next-month">
            <div class="new-effect-subtitle">下个月初</div>
            <div class="new-effect-list" id="new-next-month-effect-list">${state.phase !== "finished" && state.totalMonths >= state.maxMonths ? '<span class="effect-empty">培养期末，先处理到期事件与转博决定；继续学业后才有下月结算。</span>' : renderEffectItems(effectBuckets.nextMonth, "month")}</div>
          </div>
        </div>
        <div class="new-effect-section" id="new-effect-section-source">
          <div class="new-effect-subtitle">效果来源</div>
          <button type="button" class="effect-source-dismiss" aria-label="关闭效果来源">×</button>
          <div class="new-effect-source-box" id="new-effect-source-box" aria-live="polite"></div>
        </div>
      </div>
    </aside>
  `;
}

function getEventDeadlineTone(state: GameState, event: GameState["eventQueue"][number]): "blocking" | "pending" {
  return isEventBlocking(state, event)
    ? "blocking" : "pending";
}

function getFutureOccurrenceText(monthsLater: number): string {
  return `${Math.max(1, monthsLater)}月后 发生`;
}

function getEventRootTitle(title: string): string {
  return normalizeGameDisplayText(title.split("➜")[0]?.trim() || title.trim());
}


function getFutureReviewTitle(paper: Paper): string {
  const venue = paper.target && paper.submittedMonth != null && paper.submittedYear != null
    ? getConferenceInfo(paper.submittedMonth, paper.target, paper.submittedYear).name : "论文";
  return `${venue}结果`;
}

// Compare the whole agenda, including other pages. Keep the workstation's # number
// when a manuscript moves from the forecast to any of the three review scenes.
function getAgendaReviewTitles(state: GameState): Map<string, string> {
  const titles = new Map<string, string>();
  for (const event of state.eventQueue) {
    if (event.paperReviewPresentation) titles.set(event.chainId, getEventRootTitle(event.title));
  }
  for (const paper of state.papers) {
    if (paper.status !== "reviewing" || paper.reviewMonthsLeft <= 0 || paper.reviewMonthsLeft > FUTURE_MONTH_LOOKAHEAD
      || state.totalMonths + paper.reviewMonthsLeft > state.maxMonths) continue;
    titles.set(`paper-review-result-${paper.id}`, getFutureReviewTitle(paper));
  }
  if (titles.size === new Set(titles.values()).size) return titles;

  const slots = new Map<string, number>([...getWorkstationPaperSlotMap(state.papers)].map(([index, paper]) =>
    [`paper-review-result-${paper.id}`, index + 1] as const));
  const entries = [...titles];
  for (const [chainId, title] of entries) {
    const group = entries.filter(([, name]) => name === title);
    if (group.length < 2) continue;
    const slot = slots.get(chainId);
    const mark = slot ? `#${slot}` : `第${group.findIndex(([id]) => id === chainId) + 1}封`;
    titles.set(chainId, `${mark} ${title}`);
  }
  return titles;
}

export function buildFutureTodoPreviewItems(state: GameState, reviewTitles?: ReadonlyMap<string, string>): TodoPreviewItem[] {
  const items: TodoPreviewItem[] = [];
  const reviewingPapers = state.papers.filter((paper) => paper.status === "reviewing" && paper.reviewMonthsLeft > 0);
  const pendingConferenceActivities = (state.conferenceAttendancePlans ?? [])
    .filter((plan) => (plan.mode === "self" || plan.mode === "advisor")
      && plan.context.availableAtTotalMonths !== undefined
      && plan.context.availableAtTotalMonths > state.totalMonths)
    .map((plan) => ({
      title: `${plan.context.conferenceName}活动`,
      monthsLater: plan.context.availableAtTotalMonths! - state.totalMonths,
    }));
  let sortOrder = 0;

  const addItem = (params: {
    title: string;
    monthsLater: number;
  }): void => {
    items.push({
      title: params.title,
      timeText: getFutureOccurrenceText(params.monthsLater),
      monthsLater: params.monthsLater,
      sortOrder,
    });
    sortOrder += 1;
  };

  for (let monthsLater = 1; monthsLater <= FUTURE_MONTH_LOOKAHEAD; monthsLater += 1) {
    const nextTotalMonths = state.totalMonths + monthsLater;
    if (nextTotalMonths > state.maxMonths) {
      continue;
    }

    for (const paper of reviewingPapers) {
      if (paper.reviewMonthsLeft === monthsLater) {
        addItem({ title: reviewTitles?.get(`paper-review-result-${paper.id}`) ?? getFutureReviewTitle(paper), monthsLater });
      }
    }
    for (const activity of pendingConferenceActivities) {
      if (activity.monthsLater === monthsLater) addItem(activity);
    }

    const calendar = getCalendarForTotalMonths(nextTotalMonths, state.degree);
    if (calendar.year === 3 && calendar.month === 4 && usesGameplayRulesFrom("20261026-r57")) {
      addItem({ title: "游玩感想", monthsLater });
    }
    const application = state.advisorProgressState.pendingApplication;
    if (application && calendar.month === 12
      && getAcademicCalendarYear(calendar.year, calendar.month) === application.calendarYear) {
      addItem({ title: application.id === "academician" ? "导师增选结果" : "基金结果", monthsLater });
    }
    if (calendar.month === 5) {
      addItem({
        title: "寒假",
        monthsLater,
      });
    }
    if (calendar.month === 9) {
      addItem({
        title: "领域年会",
        monthsLater,
      });
    }
    if (calendar.month === 11) {
      addItem({
        title: "暑假",
        monthsLater,
      });
    }
    if (calendar.month === 1) {
      addItem({
        title: "教师节",
        monthsLater,
      });
    }
    if (calendar.month === 2 && calendar.year >= 2) {
      addItem({
        title: "国奖评选",
        monthsLater,
      });
    }
    if (calendar.month === 8 && calendar.year === getGraduationPreparationYear(state.degree)
      && !state.thesis.review) {
      addItem({ title: "盲审结果", monthsLater });
    }
    if (state.degree === "master" && calendar.month === 9 && (calendar.year === 2 || calendar.year === 3)) {
      addItem({
        title: "转博抉择",
        monthsLater,
      });
    }
    if (calendar.month === 11) {
      addItem({
        title: "学年总结",
        monthsLater,
      });
    }
    if (state.degree === "phd" && state.phdStartYear === calendar.year && calendar.month === 1) {
      addItem({
        title: "指导新生",
        monthsLater,
      });
    }
  }

  return items;
}

function renderEventDescriptionHtml(
  description: string,
  names: readonly string[] = [],
): string {
  const normalized = description.trim();
  if (!normalized) {
    return "<p>请点击下方按钮继续。</p>";
  }

  const paragraphs = normalized
    .split(/\n\s*\n/u)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  // A few older multi-stage events used a descriptive settlement heading.
  // Treat it exactly like the shared marker so their result rows keep the
  // same compact presentation and the marker itself stays hidden.
  const settlementIndex = paragraphs.findIndex((paragraph) => /^(?:机制结算|本次活动结果)(?:\r?\n|$)/u.test(paragraph));
  const storyParagraphs = settlementIndex === -1
    ? paragraphs
    : paragraphs.slice(0, settlementIndex);
  const settlementItems = settlementIndex === -1
    ? []
    : paragraphs
        .slice(settlementIndex)
        .flatMap((paragraph) => paragraph.split(/\r?\n/u))
        .map((line) => line.trim().replace(/[。.]+$/u, ""))
        .filter((line) => line && line !== "机制结算" && line !== "本次活动结果");
  const storyBlocks = storyParagraphs.map((paragraph) => ({
    paragraphs: [paragraph],
    isNarrative: !/^(?:备注|小提示)：/u.test(paragraph) && !/^-{3,}$/u.test(paragraph)
      && !/^(?:规则|条件|判定|培养安排|工资|待遇|毕业|转博|转博士|科研分|送审|录用|发表|会议)[：:]/u.test(paragraph),
  }));
  const storyHtml = storyBlocks
    .map(({ paragraphs: blockParagraphs, isNarrative }) => {
      const paragraph = blockParagraphs.join("");
      const detailLines = paragraph.split(/\r?\n/u).map((line) => /^\*\*([^*\n]+)\*\*：(.+)$/u.exec(line));
      if (detailLines.length > 1 && detailLines.every((line) => line !== null)) {
        return `<dl class="event-description-details">${detailLines.map((line) => `<div><dt>${renderEventInlineHtml(line![1]!, names)}</dt><dd>${renderEventInlineHtml(line![2]!, names)}</dd></div>`).join("")}</dl>`;
      }
      if (paragraph.startsWith("涉及论文：")) {
        return `<p class="event-description-paper"><span>涉及论文</span>${renderEventInlineHtml(paragraph.slice("涉及论文：".length))}</p>`;
      }
      if (/^(?:备注|小提示)：\s*$/u.test(paragraph)) return "";
      if (/^-{3,}$/u.test(paragraph)) {
        return '<hr class="event-description-divider" role="separator">';
      }
      const isTip = /^(?:备注|小提示)：/u.test(paragraph);
      const displayText = paragraph.replace(/^(?:备注|小提示)：(?=(?:选项)?出现条件：)/u, "")
        .replace(/^备注：/u, "小提示：");
      const className = isTip ? ' class="event-description-note"' : isNarrative ? ' class="event-description-story"' : "";
      const renderedText = renderEventInlineHtml(displayText, isTip ? [] : names);
      return `<p${className}>${isTip ? '<span aria-hidden="true">💡</span> ' : ""}${renderedText}</p>`;
    })
    .join("");
  const settlementHtml = renderEventSettlementSummary(settlementItems);

  return `${storyHtml}${settlementHtml}`;
}

function isEventSettlementCondition(value: string): boolean {
  if (/[<>≥≤]/u.test(value) || /第\s*\d+\s*档/u.test(value)
    || /[（(](?:概率\s*)?\d+(?:\.\d+)?%[）)]/u.test(value)) return true;
  return /^(?:达到科研分门槛|获胜|落败|无本金|押注|导师请客|AA 聚餐|重装成功|重装失败|维修成功|维修翻车|导师到场|导师缺席|有熟悉的|无熟悉的|获得审稿灵感|未获得审稿灵感|对方考研进组|对方毕业|互挂成功|互挂未成|没有后续波澜|转而专注自身研究)/u.test(value);
}

function splitEventSettlementItems(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === "（" || character === "(" || character === "《" || character === "“") depth += 1;
    if (character === "）" || character === ")" || character === "》" || character === "”") depth = Math.max(0, depth - 1);
    const separatesEffect = character === "，"
      && /^(?:SAN|金币|导师好感|导师经费|好感|科研|社交|生病概率|idea|实验|写作|下次|永久|新增|休息|每月|每年|未来引用|大?论文进度|所有未投稿|收到|触发|行动点|(?:恋人|师兄|师姐|师弟|师妹|同门|该同学)(?:科研|默契|亲密|\s*\+))/u.test(text.slice(index + 1).trimStart());
    if (depth === 0 && (character === "｜" || character === "；" || separatesEffect)) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.trim().replace(/[。.]+$/u, "")).filter(Boolean).flatMap((part) => {
    const rest = part.match(/^休息[（(](.+)[）)]$/u);
    if (rest) return splitEventSettlementItems(rest[1]!);
    const relationship = part.match(/^((?:新增\s*)?(恋人|师兄|师姐|师弟|师妹|同门)\s*\+\s*\d+)\s*[（(](.+)[）)]$/u);
    if (!relationship) return [part];
    const attributes = splitEventSettlementItems(relationship[3]!).flatMap((attribute) => attribute.split(/[，、](?=(?:科研|默契|亲密))/u));
    return [relationship[1]!, ...attributes.map((attribute) => /^(?:科研|默契|亲密)/u.test(attribute) ? `${relationship[2]}${attribute}` : attribute)];
  });
}

function splitEventSettlementRows(items: string[]): { conditions: string[]; results: string[] } {
  const conditions: string[] = [];
  const results: string[] = [];
  let hasNoEffect = false;
  const addResults = (values: string[]): void => {
    for (const value of values) {
      if (/^(?:无事发生|无变化|没有额外数值变化|(?:SAN|金币|导师好感|社交|科研)\s*(?:\+?0|未变化))$/u.test(value)) hasNoEffect = true;
      else results.push(value);
    }
  };

  for (const item of items) {
    const normalized = item.trim();
    if (!normalized) continue;
    let section: "condition" | "result" | null = null;
    for (const segment of normalized.split(/(条件：|结果：)/u)) {
      if (segment === "条件：") {
        section = "condition";
      } else if (segment === "结果：") {
        section = "result";
      } else {
        for (const part of splitEventSettlementItems(segment)) {
          if (section === "condition" || (section === null && isEventSettlementCondition(part))) {
            conditions.push(part);
          } else {
            addResults([part]);
          }
        }
      }
    }
  }

  if ((conditions.length > 0 || hasNoEffect) && results.length === 0) results.push("无事发生");
  return { conditions, results };
}

function getEventSettlementEffectTone(label: string): string {
  if (/SAN|生病概率/u.test(label)) return "is-san";
  if (/金币|费用减免|实验费用|每月补助/u.test(label)) return "is-money";
  if (/导师科研积累|科研积累/u.test(label)) return "is-advisor-research";
  if (/经费/u.test(label)) return "is-advisor-funding";
  if (/科研分/u.test(label)) return "is-score";
  if (/恋人科研|师兄科研|师弟科研|师妹科研|同门科研|科研/u.test(label)) return "is-research";
  if (/idea|实验|写作|论文/u.test(label)) return "is-research";
  if (/社交|好感|亲密/u.test(label)) return "is-relationship";
  if (/师兄默契|师弟默契|师妹默契|同门默契|默契/u.test(label)) return "is-relationship";
  if (/恋人/u.test(label)) return "is-lover";
  if (/师兄|师姐|师弟|师妹|同门/u.test(label)) return "is-fellow";
  return "is-general";
}

function renderEventSettlementValue(value: string): string {
  const normalized = normalizeGameDisplayText(value).replace(/[。.]+$/u, "");
  const tone = getEventSettlementEffectTone(normalized);
  if (tone === "is-general" && !/[+＋\-−×→<>≥≤]/u.test(normalized)) {
    return `<span class="event-settlement-item">${escapeHtml(normalized)}</span>`;
  }
  return `<span class="event-settlement-item has-effects"><span class="event-settlement-effect ${tone}">${escapeHtml(normalized)}</span></span>`;
}

function renderEventSettlementValues(values: string[]): string {
  return values
    .map(renderEventSettlementValue)
    .join("");
}

export function renderEventSettlementSummary(items: string[]): string {
  if (items.length === 0) return "";
  const rows = splitEventSettlementRows(items.filter((item) => !item.startsWith("额外：")));
  const extraRows = items.filter((item) => item.startsWith("额外："))
    .map((item) => splitEventSettlementRows([item.slice("额外：".length)]));
  if (rows.conditions.length === 0 && rows.results.length === 0 && extraRows.length === 0) return "";
  const renderRow = (label: "条件" | "结果", values: string[]): string => values.length === 0
    ? ""
    : `
      <div class="event-settlement-row is-${label === "条件" ? "condition" : "result"}">
        <span class="event-settlement-label">${label}</span>
        <span class="event-settlement-values">${renderEventSettlementValues(values)}</span>
      </div>
    `;

  const extras = extraRows.map((extra) => `
    <div class="event-settlement-row is-result is-extra">
      <span class="event-settlement-label">条件</span>
      <span class="event-settlement-values">${renderEventSettlementValues(extra.conditions)}</span>
      <span class="event-settlement-label">结果</span>
      <span class="event-settlement-values">${renderEventSettlementValues(extra.results)}</span>
    </div>
  `).join("");
  return `<div class="event-settlement-summary">${renderRow("条件", rows.conditions)}${renderRow("结果", rows.results)}${extras}</div>`;
}


function getEventSceneLabel(title: string): string {
  const titleParts = title.split("➜").map((part) => part.trim()).filter(Boolean);
  if (titleParts.length > 1) {
    const label = titleParts[titleParts.length - 1] ?? title;
    return label === "结果" ? "处理结果" : normalizeGameDisplayText(label);
  }
  return title === "结果" ? "处理结果" : normalizeGameDisplayText(title);
}

function isSecondaryEventChoice(choice: { id: string; cosmetic?: boolean }): boolean {
  return choice.cosmetic === true || choice.id === "before-grad-school-reroll-name" || choice.id === "before-grad-school-reroll";
}

function renderEventContentBox(
  currentEvent: GameState["eventQueue"][number] | null,
  completedEvent: GameState["eventHistory"][number] | null,
  activeHistoryIndex: number | null,
  debugEventReplayEnabled = false,
  state?: GameState,
  rewinderAct: RewinderAct = "attributes",
): string {
  if (!currentEvent && !completedEvent) {
    return `
      <div class="event-content-box" id="event-content-box" hidden>
        <div class="event-content-header">
          <span class="event-content-title">事件详情</span>
          <button class="event-content-close" type="button" data-ui-close-event-content aria-label="关闭事件详情">×</button>
        </div>
      </div>
    `;
  }

  // Saved pending scenes may predate the latest action or equipment change.
  if (state && currentEvent && !completedEvent) currentEvent = refreshEventRestAvailability(state, currentEvent);
  const isCompleted = completedEvent !== null;
  const completedStages = completedEvent?.stages ?? [];
  const history = currentEvent?.history ?? [];
  const currentPageIndex = isCompleted ? Math.max(0, completedStages.length - 1) : history.length;
  const displayPageIndex = activeHistoryIndex === null
    ? currentPageIndex
    : Math.max(0, Math.min(activeHistoryIndex, currentPageIndex));
  const historicalPage = isCompleted
    ? (completedStages[displayPageIndex] ?? completedStages[completedStages.length - 1] ?? null)
    : (displayPageIndex < currentPageIndex ? history[displayPageIndex] : null);
  const displayEvent = historicalPage ?? currentEvent;
  if (!displayEvent) return "";
  const priorStage = (isCompleted ? completedStages : history)[displayPageIndex - 1];
  const displayDescription = formatEventRecoveryDisplay(
    formatEventResultResistance(displayEvent.description, priorStage?.selectedChoiceId), state?.selectedRoleId);
  const paperReviewPresentation = displayEvent.paperReviewPresentation;
  const journalAcceptancePresentation = displayEvent.journalAcceptancePresentation;
  const displayStage: EventStage = "stage" in displayEvent
    ? displayEvent.stage
    : /结果$/.test(displayEvent.title)
      ? "result"
      : displayPageIndex === 0 ? "act1" : "act2";
  const currentEventId = currentEvent?.id ?? "";
  // A pending event may be replayed while its next scene is awaiting
  // confirmation. Once the last scene is confirmed it is history only.
  const debugReplayable = debugEventReplayEnabled
    && currentEvent?.replayContext !== undefined
    && historicalPage !== null;
  const pendingReplayable = !!state && !!currentEvent && !isCompleted && historicalPage !== null
    && canRewindPendingEvent(state, currentEvent, displayPageIndex);
  const returnIndex = !state || !currentEvent || isCompleted || historicalPage !== null
    || displayEvent.rewinderPresentation || (displayStage !== "act3" && displayStage !== "result") ? -1
    : history.reduce((last, _stage, index) => canRewindPendingEvent(state, currentEvent, index) ? index : last, -1);
  const selectedChoiceId = historicalPage?.selectedChoiceId ?? null;
  const riskEvent = state && currentEvent && !isCompleted
    ? historicalPage?.replayEvent
      ? getResolvableQueuedEvent(state, { ...historicalPage.replayEvent, queueOrder: currentEvent.queueOrder })
      : historicalPage ? null : currentEvent
    : null;
  const sceneTabs = isCompleted
    ? completedStages.map((page, index) => ({
      index,
      label: getEventSceneLabel(page.title),
    }))
    : [
      ...history.map((page, index) => ({
        index,
        label: getEventSceneLabel(page.title),
      })),
      {
        index: currentPageIndex,
        label: getEventSceneLabel(currentEvent?.title ?? displayEvent.title),
      },
    ];
  // Keep the full tab strip when a player looks back from a later scene.
  const openingArt = currentEvent && !isCompleted && displayStage === "act1" && sceneTabs.length === 1
    ? getEventOpeningArt(currentEvent.chainId) : "";
  const singleMainChoice = displayEvent.choices.filter(choice => !isSecondaryEventChoice(choice)).length === 1;

  return `
    <div class="event-content-box${displayEvent.rewinderPresentation ? " is-rewinder-result" : paperReviewPresentation ? " is-paper-review-result" : journalAcceptancePresentation ? " is-journal-acceptance" : displayEvent.thesisReviewPresentation ? " is-thesis-review" : ""}" id="event-content-box">
      <div class="event-content-header"${openingArt}>
        <div class="event-scene-tabs" aria-label="${escapeHtml(displayEvent.title)}事件幕次">
          ${sceneTabs.map((scene, index) => `
            <button
              class="event-scene-tab${scene.index === displayPageIndex ? " is-active" : ""}"
              type="button"
              data-ui-event-scene-index="${scene.index}"
              aria-current="${scene.index === displayPageIndex ? "step" : "false"}"
            >${escapeHtml(scene.label)}</button>
            ${index < sceneTabs.length - 1
              ? '<i class="event-scene-separator" data-lucide="chevron-right" aria-hidden="true"></i>'
              : ""}
          `).join("")}
        </div>
        <button class="event-content-close" type="button" data-ui-close-event-content aria-label="关闭事件详情">×</button>
      </div>
      <div class="event-content-body" id="event-content-body">
        ${displayEvent.rewinderPresentation
          ? renderRewinderEvent({ ...displayEvent.rewinderPresentation, cycleNumber: displayEvent.rewinderPresentation.cycleNumber ?? state?.rewinderState?.cycleNumber }, historicalPage === null && !isCompleted ? state : undefined, rewinderAct)
          : displayEvent.thesisReviewPresentation
          ? renderThesisReviewReports(displayEvent.thesisReviewPresentation, renderEventDescriptionHtml(displayEvent.description, getEventNarrativeNames(displayEvent, state)))
          : paperReviewPresentation
          ? renderPaperReviewEvent(paperReviewPresentation, historicalPage !== null, renderEventSettlementSummary)
          : journalAcceptancePresentation
          ? renderJournalAcceptanceEvent(journalAcceptancePresentation, renderEventDescriptionHtml(displayEvent.description, getEventNarrativeNames(displayEvent, state)))
          : renderEventDescriptionHtml(displayDescription, getEventNarrativeNames(displayEvent, state))}
        ${currentEvent?.chainId === "midterm-message" && !historicalPage && !isCompleted ? renderMessageComposer("feedback", true) : ""}
      </div>
      ${displayEvent.choices.length > 0 ? `
        <div class="event-content-buttons" id="event-content-buttons" data-mobile-columns="${displayEvent.choices.length === 3 && !displayEvent.rewinderPresentation && displayEvent.choices.every(choice => [...normalizeGameDisplayText(choice.label)].length <= 6) ? 3 : 2}">
          ${returnIndex >= 0 ? `<button class="event-choice-btn event-action-btn is-event-rewind" type="button" data-action="replay-event" data-event-id="${escapeHtml(currentEventId)}" data-event-history-index="${returnIndex}" title="返回选择；概率选项选定后不可回退"><span>回溯</span></button>` : ""}
          ${displayEvent.rewinderPresentation && rewinderAct !== "attributes" ? `<button class="event-choice-btn event-action-btn is-rewinder-back" type="button" data-ui-rewinder-act="${rewinderAct === "growth" ? "attributes" : "growth"}"><span>上一幕</span></button>` : ""}
          ${displayEvent.rewinderPresentation && rewinderAct !== "relationships" ? `<button class="event-choice-btn event-action-btn" type="button" data-ui-rewinder-act="${rewinderAct === "attributes" ? "growth" : "relationships"}"><span>${rewinderAct === "attributes" ? "继续 · 成长" : "继续 · 人际"}</span></button>` : displayEvent.choices.map((choice) => {
            const disabledReason = choice.disabledReason?.trim() ?? "";
            const secondary = isSecondaryEventChoice(choice);
            const choiceLabel = displayEvent.rewinderPresentation ? "完成轮回" : !secondary && singleMainChoice
              ? displayStage === "act1" ? "继续" : displayStage === "act3" || displayStage === "result" ? "确定" : choice.label
              : choice.label;
            const riskChoice = riskEvent?.choices.find((candidate) => candidate.id === choice.id);
            const noRewind = hasRandomOutcome(riskChoice ?? choice);
            const riskDetails = state && riskEvent && riskChoice && !disabledReason
              ? getEventChoiceRiskDetails(state, riskEvent, riskChoice) : null;
            const risk = historicalPage && noRewind ? undefined : riskDetails?.risk;
            const riskText = riskDetails?.explanation ?? "";
            // An introduction or return button is navigation; it cannot
            // promise that the later decision is safe.
            const riskEvaluated = state?.phase === "playing" && !!riskEvent && !!riskChoice
              && !isCompleted && !historicalPage && !disabledReason && !secondary
              && !displayEvent.rewinderPresentation && displayStage !== "act1";
            const riskState = risk ?? (riskEvaluated ? "safe" : null);
            const canReplay = (debugReplayable || pendingReplayable) && disabledReason === "";
            const isDisabled = !canReplay && (historicalPage !== null || disabledReason !== "");
            const hintText = [disabledReason, noRewind ? RANDOM_OUTCOME_HINT : "", riskText].filter(Boolean).join("\n");
            const titleAttribute = `${disabledReason ? ` title="${escapeHtml(disabledReason)}"` : ""}${hintText ? ` data-event-risk-tooltip data-tooltip="${escapeHtml(hintText)}" aria-description="${escapeHtml(hintText)}"` : ""}`;
            const buttonAttributes = !isDisabled && currentEvent?.chainId === "midterm-message" && choice.id === "midterm-message-send"
              ? `data-action="resolve-event" data-event-id="${escapeHtml(currentEventId)}" data-event-choice-id="${escapeHtml(choice.id)}" data-community-send="feedback" data-community-event-id="${escapeHtml(currentEventId)}"`
              : canReplay
              ? `data-action="${pendingReplayable ? "replay-event" : "debug-replay-event"}" data-event-id="${escapeHtml(currentEventId)}" data-event-history-index="${displayPageIndex}" data-event-choice-id="${escapeHtml(choice.id)}"${titleAttribute}`
              : isDisabled
              ? `disabled aria-disabled="true"${titleAttribute}`
              : `data-action="resolve-event" data-event-id="${escapeHtml(currentEventId)}" data-event-choice-id="${escapeHtml(choice.id)}"${titleAttribute}`;
            return `
              <button
                class="event-choice-btn event-action-btn${choice.id === selectedChoiceId ? " is-selected" : ""}"
                type="button"
                ${secondary ? "data-event-secondary" : ""}
                ${openingArt && singleMainChoice && !secondary && !noRewind && !isDisabled && !riskState ? "data-event-advance" : ""}
                ${noRewind ? "data-event-no-rewind" : ""}
                ${riskState ? `data-event-risk-state="${riskState}"` : ""}
                ${buttonAttributes}
              ><span>${escapeHtml(normalizeGameDisplayText(choiceLabel))}</span>${noRewind ? `<span class="event-choice-lock" data-event-rewind-hint data-card-tooltip data-tooltip="${escapeHtml(RANDOM_OUTCOME_HINT)}" tabindex="0" aria-label="概率结果不可回退，查看说明">🔒</span>` : ""}${risk ? `<span class="event-choice-risk is-${risk}" aria-label="${escapeHtml(riskText)}">${risk === "certain" ? "！" : "？"}</span>` : ""}${choice.id === selectedChoiceId ? '<i data-lucide="check" aria-label="已选择"></i>' : ""}</button>
            `;
          }).join("")}
        </div>
      ` : ""}
    </div>
  `;
}

export function renderEventLayoutSamples(
  currentEvent: GameState["eventQueue"][number] | null,
  completedEvent: GameState["eventHistory"][number] | null,
  state?: GameState,
): EventLayoutSample[] {
  // Measure all three scenes up front so navigating does not resize the dialog.
  if (currentEvent?.rewinderPresentation || completedEvent?.stages.some(stage => stage.rewinderPresentation)) {
    return (["attributes", "growth", "relationships"] as const).map(act => ({ key: `rewinder:${act}`,
      html: renderEventContentBox(currentEvent, completedEvent, null, false, state, act) }));
  }
  if (completedEvent) {
    return completedEvent.stages.map((_, index) => ({ key: `history:${index}`, html: renderEventContentBox(null, completedEvent, index, false, state) }));
  }
  if (!currentEvent) return [];
  const samples = (currentEvent.history ?? []).map((_, index) => ({ key: `history:${index}`, html: renderEventContentBox(currentEvent, null, index, false, state) }));
  const seen = new Set<PendingEvent>();
  const visit = (event: PendingEvent, history: NonNullable<PendingEvent["history"]>, branch = ""): void => {
    if (seen.has(event)) return;
    seen.add(event);
    samples.push({ key: `${event.id}:${history.map((stage) => stage.selectedChoiceId).join("/")}:${branch}`,
      html: renderEventContentBox({ ...event, history, queueOrder: currentEvent.queueOrder }, null, null, false, state) });
    const stage = { title: event.title, description: event.description, narrativeNames: getEventNarrativeNames(event, state), choices: event.choices,
      paperReviewPresentation: event.paperReviewPresentation, journalAcceptancePresentation: event.journalAcceptancePresentation,
      selectedChoiceId: "" };
    for (const choice of event.choices) {
      if (event.choices.length > 1) {
        samples.push({ key: `${event.id}:selected:${history.map((entry) => entry.selectedChoiceId).join("/")}:${choice.id}:${branch}`,
          html: renderEventContentBox({
            ...event,
            history: [...history, { ...stage, selectedChoiceId: choice.id }],
            queueOrder: currentEvent.queueOrder,
          }, null, history.length) });
      }
      const queued = [
        ...(choice.effects.enqueueEvents ?? []),
        ...(state && choice.effects.fixedEventResolution
          ? getTeachersDayResultPreviews(state, choice.effects.fixedEventResolution) : []),
      ];
      queued.forEach((next, index) => {
        if (next.chainId === currentEvent.chainId) {
          visit(next, [...history, { ...stage, selectedChoiceId: choice.id }], queued.filter((entry) => entry.id === next.id).length > 1 ? String(index) : "");
        }
      });
    }
  };
  visit(currentEvent, currentEvent.history ?? []);
  return samples;
}

type PaperDisplayStatus = "draft" | "ready" | "reviewing" | "journal-reviewing" | "published";

function getPaperDisplayStatus(paper: Paper): PaperDisplayStatus {
  if (paper.status === "reviewing") return "reviewing";
  if (paper.status === "journal-reviewing") return "journal-reviewing";
  if (paper.status === "published") return "published";
  return paper.idea > 0 && paper.experiment > 0 && paper.writing > 0 ? "ready" : "draft";
}

function getPaperStatusBadgeText(paper: Paper): string {
  const status = getPaperDisplayStatus(paper);
  if (status === "reviewing") return "审稿中";
  if (status === "journal-reviewing") {
    return paper.journalTarget ? `${getJournalDefinition(paper.journalTarget).name} 修改中` : "期刊修改中";
  }
  if (status === "published") {
    return paper.publication?.journalTarget
      ? `${getJournalDefinition(paper.publication.journalTarget).name} · 已发表`
      : `${paper.target ?? "成果"} 类 · 已发表`;
  }
  if (status === "ready") return "可投稿";
  if (paper.idea <= 0) return "待想 idea";
  if (paper.experiment <= 0) return "待做实验";
  return "待写论文";
}

function getPaperReviewConference(paper: Paper) {
  const submittedMonth = typeof paper.submittedMonth === "number" ? paper.submittedMonth : null;
  const submittedYear = typeof paper.submittedYear === "number" ? paper.submittedYear : null;
  return submittedMonth !== null && submittedYear !== null && paper.target
    ? getConferenceInfo(submittedMonth, paper.target, submittedYear)
    : null;
}

function renderPaperReviewHeader(state: GameState, paper: Paper): string {
  if (paper.status !== "reviewing") return "";
  const conference = getPaperReviewConference(paper);
  const conferenceText = conference && paper.target
    ? `${paper.target}类 · ${conference.name}审稿中`
    : `${paper.target ?? "待定"} 类审稿中`;
  return `
    <div class="paper-card-header paper-review-card-header">
      <div class="paper-card-header-main">
        <span class="paper-card-status is-reviewing">${escapeHtml(conferenceText)}</span>
        <span class="paper-review-remaining">剩余 ${renderAnimatedNumber(`paper:${paper.id}:workstation:review-months`, paper.reviewMonthsLeft)} 月</span>
        ${renderPaperParticipants(state, paper)}
      </div>
      <div class="paper-card-header-actions">${renderPaperReviewAction(paper)}</div>
    </div>
  `;
}

function getJournalRevisionMonths(state: Pick<GameState, "year" | "month">, paper: Paper): number {
  if (typeof paper.submittedYear !== "number" || typeof paper.submittedMonth !== "number") return 0;
  const currentMonthIndex = state.year * 12 + state.month;
  const submittedMonthIndex = paper.submittedYear * 12 + paper.submittedMonth;
  return Math.max(0, currentMonthIndex - submittedMonthIndex);
}

function renderPaperJournalHeader(state: GameState, paper: Paper, selected: boolean): string {
  if (paper.status !== "journal-reviewing" || !paper.journalTarget) return "";
  const journal = getJournalDefinition(paper.journalTarget);
  const score = getJournalScore(paper);
  const revisedMonths = getJournalRevisionMonths(state, paper);
  return `
    <div class="paper-card-header paper-review-card-header">
      <div class="paper-card-header-main">
        ${renderPaperSelectionToggle(paper, selected, "期刊论文")}
        <span class="paper-card-status is-journal-reviewing">${escapeHtml(journal.name)} ${score >= journal.acceptanceScore ? "待发表" : "修改中"}</span>
        <span class="paper-review-remaining">已修改 ${renderAnimatedNumber(`paper:${paper.id}:workstation:revision-months`, revisedMonths)} 月 · <span class="paper-journal-score" aria-label="期刊修改分数 ${score}/${journal.acceptanceScore}">${renderAnimatedNumber(`paper:${paper.id}:workstation:journal-score`, score)}/${journal.acceptanceScore}</span></span>
        ${renderPaperParticipants(state, paper)}
      </div>
      <div class="paper-card-header-actions">${renderPaperReviewAction(paper)}</div>
    </div>
  `;
}

function getPaperTotalScore(paper: Paper): number {
  return paper.idea + paper.experiment + paper.writing;
}

function formatPaperDecayRate(rate: number, reduction = 0): string {
  return `${(Math.max(0, rate - reduction) * 100).toFixed(1).replace(/\.0$/, "")}%`;
}

function renderPaperHistoryBadges(paper: Paper, showParticipation = false, view = "workstation"): string {
  const participated = paper.nonFirstAuthor === true || paper.collaborators?.some((person) => person.id === "player");
  const rejectionCount = paper.rejectionCount ?? 0;
  return `${showParticipation && participated ? '<span class="paper-history-badge paper-participation-badge" title="你已参与这篇论文" aria-label="你已参与这篇论文">✅</span>' : ""}${rejectionCount > 0 ? `<span class="paper-history-badge paper-rejection-badge" title="已被拒稿 ${rejectionCount} 次" aria-label="已被拒稿 ${rejectionCount} 次">rej×${renderAnimatedNumber(`paper:${paper.id}:${view}:rejections`, rejectionCount)}</span>` : ""}`;
}

function renderPaperTopicMeta(paper: Paper, showTooltip = true, showParticipation = false, reduction = 0): string {
  const heatTier = getPaperHeatTier(paper.heatMultiplier);
  const decayText = paper.status === "journal-reviewing"
    ? "送审后不衰减"
    : `发表前衰减 ${formatPaperDecayRate(paper.prepublicationDecayRate, reduction)}/月`;
  return `
    <span class="paper-topic-meta">
      <span class="paper-topic-tag">${escapeHtml(paper.topicLabel)}</span>
      <span
        class="paper-heat-badge is-${heatTier}"
        ${showTooltip ? `title="${escapeHtml(decayText)}"` : ""}
      >热度 ×${renderAnimatedNumber(`paper:${paper.id}:${showParticipation ? "fellow" : "workstation"}:heat`, paper.heatMultiplier, paper.heatMultiplier.toFixed(2))}</span>
      ${renderPaperHistoryBadges(paper, showParticipation, showParticipation ? "fellow" : "workstation")}
    </span>
  `;
}

function renderPaperTitleWithMeta(state: GameState, paper: Paper, slotIndex: number): string {
  return `
    <div class="paper-title-meta-row">
      <div class="paper-title-meta-content">
        ${state.papers.length > 1 ? `<span class="workstation-paper-number">#${slotIndex + 1}</span>` : ""}
        <strong class="paper-title" title="${escapeHtml(paper.title)}">${escapeHtml(paper.title)}</strong>
        ${renderPaperTopicMeta(paper, true, false, getPaperDecayReduction(state))}
      </div>
    </div>
  `;
}

function renderPaperSelectionToggle(paper: Paper, selected: boolean, label: string): string {
  return `
    <span
      class="paper-select-toggle"
      aria-hidden="true"
      data-paper-selection-label="${escapeHtml(`${selected ? "当前" : "选择"}${label}：${paper.title}`)}"
    ><span class="paper-select-check${selected ? " is-selected" : ""}">${selected ? '<i data-lucide="check"></i>' : ""}</span></span>
  `;
}

function renderPaperDraftActions(state: GameState, paper: Paper): string {
  const canReroll = state.phase === "playing" && getPaperTotalScore(paper) === 0;
  const topicHint = `${canReroll ? "" : "已有进度，无法换题。"}选题越热门，引用越高、发表前衰减越快。\n毕业论文支撑：同方向一作，硕士2篇／博士3篇。`;
  const reduction = getPaperDecayReduction(state);
  const options = canReroll ? getAvailablePaperTopics(getAcademicCalendarYear(state.year, state.month))
    .map(topic => {
      const current = topic.topicId === paper.topicId && topic.heatMultiplier === paper.heatMultiplier;
      const label = `${topic.topicLabel} · 热度 ×${topic.heatMultiplier.toFixed(2)} · 衰减 ${formatPaperDecayRate(topic.prepublicationDecayRate, reduction)}/月`;
      return `<option value="${escapeHtml(topic.topicId)}"${current ? " disabled" : ""}>${escapeHtml(label)}${current ? "（当前）" : ""}</option>`;
    }).join("") : "";
  return `
    <div class="paper-card-header-actions paper-draft-actions">
      <select
        class="paper-draft-action-btn paper-topic-select"
        ${canReroll
          ? `data-action="reroll-paper-topic" data-paper-id="${escapeHtml(paper.id)}"`
          : 'disabled aria-disabled="true"'}
        aria-label="换选题"
        data-card-tooltip
        data-tooltip="${escapeHtml(topicHint)}"
        aria-description="${escapeHtml(topicHint)}"
      ><option value="" disabled selected hidden>换选题</option>${options}</select>
      <button class="paper-draft-action-btn is-discard" data-card-icon-action type="button" aria-label="丢弃论文" title="丢弃论文" data-action="discard-paper" data-paper-id="${escapeHtml(paper.id)}"><span aria-hidden="true">🗑️</span></button>
    </div>
  `;
}

function renderPaperStats(paper: Paper): string {
  const idea = getPaperScoreBreakdown(paper, "idea");
  const experiment = getPaperScoreBreakdown(paper, "experiment");
  const writing = getPaperScoreBreakdown(paper, "writing");
  const total = idea.total + experiment.total + writing.total;
  const collaborationScores = [idea.collaboration, experiment.collaboration, writing.collaboration];
  return `
    ${paper.status === "reviewing" ? `
      <div class="workstation-review-scores">
        <span>评审采用送审稿 <strong>${getAcceptedPaperScore(paper)}</strong> 分</span>
        <span>当前稿 <strong>${total}</strong> 分</span>
      </div>` : ""}
    <div class="paper-score-breakdown">
      <div class="paper-score-strip" aria-label="自身分：idea ${idea.own}，实验 ${experiment.own}，写作 ${writing.own}，总分 ${total}">
        <span><small>idea</small><strong ${animationNumberAttributes(`paper:${paper.id}:workstation:idea:own`, idea.own)}>${idea.own}</strong></span>
        <span><small>实验</small><strong ${animationNumberAttributes(`paper:${paper.id}:workstation:experiment:own`, experiment.own)}>${experiment.own}</strong></span>
        <span><small>写作</small><strong ${animationNumberAttributes(`paper:${paper.id}:workstation:writing:own`, writing.own)}>${writing.own}</strong></span>
        <span class="paper-score-total"><small>总分</small><strong ${animationNumberAttributes(`paper:${paper.id}:workstation:total`, total)}>${total}</strong></span>
      </div>
      <div class="paper-collaboration-score-strip" aria-label="协作分：idea ${idea.collaboration}，实验 ${experiment.collaboration}，写作 ${writing.collaboration}">
        ${collaborationScores.map((score, index) => `<span><small>协作</small><strong ${animationNumberAttributes(`paper:${paper.id}:workstation:${["idea", "experiment", "writing"][index]}:collaboration`, score)}>${score}</strong></span>`).join("")}
      </div>
    </div>
  `;
}

function renderPaperParticipants(state: GameState, paper: Paper): string {
  const player = { id: "player", name: state.playerName?.trim() || getPendingStudentName(state) || "你" };
  const recorded = (paper.collaborators ?? []).filter((collaborator) => collaborator.name.trim());
  const advisorName = state.selectedAdvisorName?.trim()
    || recorded.find((collaborator) => collaborator.id === "advisor")?.name.trim()
    || (paper.leadAuthorId === "advisor" ? paper.leadAuthorName?.trim() : "");
  const others = new Map(recorded.filter((collaborator) => collaborator.id !== "player" && collaborator.id !== "advisor")
    .map((collaborator) => [collaborator.id, collaborator] as const));
  let leadId = paper.leadAuthorId;
  if (!leadId && paper.nonFirstAuthor && paper.leadAuthorName?.trim()) {
    leadId = recorded.find((collaborator) => collaborator.name.trim() === paper.leadAuthorName!.trim())?.id
      ?? `lead:${paper.leadAuthorName.trim()}`;
  }
  if (leadId && leadId !== "player" && leadId !== "advisor" && !others.has(leadId)) {
    others.set(leadId, { id: leadId, name: paper.leadAuthorName?.trim() || getFellowName({ id: leadId }) });
  }
  const contribution = (participant: (typeof recorded)[number]): number => {
    const credited = (participant.contributionScores?.idea ?? 0)
      + (participant.contributionScores?.experiment ?? 0) + (participant.contributionScores?.writing ?? 0);
    return credited + (participant.id === leadId
      ? (["idea", "experiment", "writing"] as const).reduce((sum, field) => sum + getPaperScoreBreakdown(paper, field).own, 0)
      : 0);
  };
  const sortedOthers = [...others.values()].sort((a, b) => contribution(b) - contribution(a));
  const advisor = advisorName ? { id: "advisor", name: advisorName,
    contributionScores: recorded.find((collaborator) => collaborator.id === "advisor")?.contributionScores } : null;
  const participants = [player, ...sortedOthers, ...(advisor ? [advisor] : [])];
  const avatars = participants.map((participant) => {
    const name = participant.name.trim();
    const initial = [...name][0]!.toUpperCase();
    const color = `hsl(${getStableNameSeed(participant.id) % 360} 62% 42%)`;
    const role = participant.id === "advisor" ? " · 导师"
      : participant.id === leadId ? " · 第一作者"
        : leadId ? " · 协作者" : "";
    const score = participant.id === "player" ? 0 : contribution(participant);
    const label = `${participant.id === "player" && name !== "你" ? `${name}（你）` : name}${role}${score > 0 ? ` · 贡献${score}分` : ""}`;
    return `<span class="paper-collaborator-avatar" data-paper-participant-id="${escapeHtml(participant.id)}"${participant.id === "player" ? ' data-player-avatar="true"' : ""} style="--collaborator-color:${color}" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}">${escapeHtml(initial)}</span>`;
  }).join("");
  return `
    <div class="paper-collaborators" aria-label="论文参与者">
      <div class="paper-collaborator-list">${avatars}</div>
    </div>
  `;
}

function renderPaperReviewAction(paper: Paper): string {
  if (paper.status === "reviewing") {
    return `<button class="paper-withdraw-btn" data-card-icon-action type="button" title="撤稿" aria-label="撤稿" data-action="withdraw-paper" data-paper-id="${escapeHtml(paper.id)}"><span aria-hidden="true">📥</span></button>`;
  }
  return "";
}

function renderPaperPublishedSummary(paper: Paper): string {
  if (paper.status === "published") {
    return `<div class="paper-published-summary"><span>录用 ${getAcceptedPaperScore(paper)} 分</span><span>引用 ${paper.publication?.citations ?? 0}</span></div>`;
  }
  return "";
}

function getWorkstationSelection(state: GameState) {
  const isEditable = (paper: Paper) => paper.status === "draft" || paper.status === "journal-reviewing";
  const paper = state.papers.find((paper) => paper.id === state.selectedPaperId && isEditable(paper))
    ?? state.papers.find(isEditable)
    ?? null;
  const slots = getWorkstationPaperSlotMap(state.papers);
  const unlocked = getAvailablePaperSlotCount(state);
  const openSlots = Array.from({ length: unlocked }, (_, index) => slots.get(index));
  const index = paper ? openSlots.indexOf(paper) : -1;
  const noPaperReason = openSlots.includes(undefined) ? "先新建"
    : openSlots.every(entry => entry?.status === "reviewing") ? "均在审稿" : "暂无可改稿";
  return { paper, number: index < 0 ? "" : `#${index + 1}`, noPaperReason, slots, unlocked };
}

type WorkstationSelection = ReturnType<typeof getWorkstationSelection>;

function renderWorkstationRequirement(reason: string): string {
  return reason ? `<span class="workstation-action-reason">${escapeHtml(reason)}</span>` : "";
}

function renderWorkstationPaperResearchActions(
  state: GameState,
  { paper, noPaperReason }: WorkstationSelection,
): string {
  const actionDefinitions: Array<{ type: PaperActionType; label: string; icon: string }> = [
    { type: "idea", label: "想idea", icon: "💡" },
    { type: "experiment", label: "做实验", icon: "🧪" },
    { type: "writing", label: "写论文", icon: "✍️" },
  ];
  const actionButtons = actionDefinitions.map(({ type, label, icon }) => {
    const preview = previewResearchOperation(state, type, RESEARCH_OPERATION_SAN_COST[type]);
    const prerequisiteMet = paper !== null
      && (type !== "experiment" || paper.idea > 0)
      && (type !== "writing" || paper.experiment > 0);
    const experimentCost = type === "experiment"
      ? getResearchExperimentCostBreakdown(state)
      : { total: 0, advisorFunding: 0, playerMoney: 0 };
    // Gold Power checks the remaining balance after the same cent rounding as applyResearchOperation.
    const availableMoney = roundMoney(state.player.money - experimentCost.playerMoney);
    const payment = quoteSanPayment(consumeActiveOperation({ ...state, player: { ...state.player, money: availableMoney } }, type), preview.sanCost);
    const [shortReason, disabledReason = shortReason] = !paper ? [noPaperReason]
      : !prerequisiteMet ? [type === "experiment" ? "先想idea" : "先做实验"]
        : !preview.allowed ? ["行动用完", "本月没有可用行动"]
          : state.player.money < experimentCost.playerMoney ? ["金币不足", `金币不足，需自付 ${formatMoney(experimentCost.playerMoney)}`]
            : !payment.allowed ? ["SAN 不足", `需要 ${preview.sanCost} SAN`] : [""];
    const enabled = !shortReason;
    const aiClass = preview.usesAiResearchBonus ? " is-ai-bonus" : "";
    const prerequisiteClass = paper !== null && !prerequisiteMet ? " is-prerequisite-locked" : "";
    // The button shows only the player's own coins; advisor funding stays in
    // the tooltip. A fully covered experiment shows no coin cost, not "金币-0".
    const moneyText = type === "experiment" && experimentCost.playerMoney > 0
      ? ` · <span class="workstation-expense">${payment.moneyCost ? "实验" : ""}金币-${formatMoney(experimentCost.playerMoney)}</span>`
      : "";
    const effectText = `${renderSanPayment(payment, getActiveOperationAllowance(state, type).usesTalentAction ? 1 : 0, paper ? `paper:${paper.id}:action:${type}` : undefined)}${moneyText}${preview.usesAiResearchBonus ? ' · <span class="workstation-expense">AI行动</span>' : ""}`;
    const fundingHint = experimentCost.total === 0 ? "实验费用已减至0"
      : `${experimentCost.advisorFunding > 0 ? `消耗${formatMoney(experimentCost.advisorFunding)}导师经费` : ""}${experimentCost.playerMoney > 0 ? `${experimentCost.advisorFunding > 0 ? "，差额" : ""}自付${formatMoney(experimentCost.playerMoney)}金币` : ""}`;
    const experimentHint = [fundingHint, enabled ? "" : disabledReason].filter(Boolean).join("\n");
    return `
      <button
        class="compact-action-btn workstation-main-action-btn workstation-paper-action-btn is-${type}${aiClass}${prerequisiteClass}"
        type="button"
        ${type === "experiment" ? `data-card-tooltip data-tooltip="${escapeHtml(experimentHint)}" aria-description="${escapeHtml(experimentHint)}"` : ""}
        ${enabled && paper
          ? `data-action="research-paper" data-paper-id="${escapeHtml(paper.id)}" data-paper-action-type="${type}"`
          : `disabled aria-disabled="true"${disabledReason && type !== "experiment" ? ` title="${escapeHtml(disabledReason)}"` : ""}`}
      >
        <span class="workstation-action-main">
          <span class="workstation-action-icon" aria-hidden="true">${prerequisiteClass ? "🔒" : icon}</span>
          <span class="btn-desc">${label}</span>
          ${renderWorkstationRequirement(shortReason)}
        </span>
        <span class="btn-effect">${effectText}</span>
      </button>
    `;
  }).join("");
  return actionButtons;
}

function getConferenceReplyDate(state: GameState): string {
  // The playable calendar clamps the last year to June. A late submission
  // still needs its actual projected reply date, even past that cutoff.
  const month = state.month - 1 + PAPER_REVIEW_MONTHS;
  return formatGameDate(state.year + Math.floor(month / 12), month % 12 + 1, "calendar");
}

function renderWorkstationPaperActions(
  state: GameState,
  { paper, number, noPaperReason }: WorkstationSelection,
): string {
  const targetLabel = paper ? "当前论文" : "论文操作";
  const targetTitle = paper ? paper.title : "尚无草稿";
  const canSubmit = getPaperSubmissionFailure(paper, "C") === null;
  const status = !paper ? noPaperReason
    : paper.status === "journal-reviewing" ? "已投期刊"
      : paper.idea <= 0 ? "先想 idea" : paper.experiment <= 0 ? "先做实验"
        : paper.writing <= 0 ? "先写论文" : `${getPaperTotalScore(paper)} 分`;
  const late = state.totalMonths + PAPER_REVIEW_MONTHS > state.maxMonths;
  const conferenceOptions = (["A", "B", "C"] as const).map((target) => {
    const conference = getConferenceInfo(state.month, target, state.year);
    const location = getConferenceLocation(state.month, target, state.year, state.conferenceLocationSeed);
    return {
      target,
      conference,
      displayName: conference.name === "-" ? "待定" : conference.name,
      referenceScore: conference.referenceScore > 0 ? String(conference.referenceScore) : "-",
      influenceText: conference.influence.toFixed(2),
      locationText: formatConferenceLocationText(location),
    };
  });
  const conferenceTargets = conferenceOptions.map((option) => {
    const { target, conference, displayName, referenceScore, influenceText, locationText } = option;
    const hint = `${locationText}\n影响力 ${influenceText}\n参考分 ${referenceScore}`;
    return `
      <div class="workstation-submit-target grade-${target.toLowerCase()}" data-card-tooltip data-tooltip="${escapeHtml(hint)}" tabindex="0" aria-label="${escapeHtml(`${displayName} ${conference.year}：${hint}`)}">
        <button
          class="paper-submit-option paper-submit-conference grade-${target.toLowerCase()}"
          type="button"
          aria-label="投稿 ${target} 类${displayName === "待定" ? "" : ` · ${displayName}` }"
          ${canSubmit && paper
            ? `data-action="submit-paper" data-paper-id="${escapeHtml(paper.id)}" data-paper-target="${target}"`
            : "disabled aria-disabled=\"true\""}
        >
          <span class="paper-submit-grade-mark" aria-hidden="true">${target}</span>
          <strong class="paper-submit-destination">${escapeHtml(displayName)} ${conference.year}</strong>
        </button>
      </div>
    `;
  }).join("");
  const journalOptions = [
    { id: "nature" as const, name: "Nature" },
    { id: "nmi" as const, name: "子刊NMI" },
    { id: "pami" as const, name: "顶刊PAMI" },
  ].map(({ id, name }) => {
    const journal = getJournalDefinition(id);
    const journalFailure = getJournalSubmissionFailure(paper, id);
    return { id, name, journal, journalFailure };
  });
  const journalTargets = journalOptions.map(({ id, name, journal, journalFailure }) => {
    const journalAttributes = journalFailure === null && paper
      ? `data-action="submit-journal-paper" data-paper-id="${escapeHtml(paper.id)}" data-journal-target="${id}"`
      : "disabled aria-disabled=\"true\"";
    const isRevision = paper?.status === "journal-reviewing" && paper.journalTarget === id;
    const shortfall = paper && (isRevision || canSubmit)
      ? (isRevision ? journal.acceptanceScore : journal.submissionScore) - getJournalScore(paper) : 0;
    const hint = `送审分 ${journal.submissionScore}\n达标分 ${journal.acceptanceScore}\n${isRevision
      ? journalFailure ?? "点击确认发表，也可继续提升分数"
      : "点击送审，达标后再次点击发表"}`;
    return `
      <div class="workstation-submit-target is-${id}" data-card-tooltip data-tooltip="${escapeHtml(hint)}" tabindex="0" aria-label="${escapeHtml(`${name}：${hint}`)}">
        <button class="paper-journal-btn is-${id}" type="button" aria-label="${isRevision ? "发表" : "投稿"} ${name}" ${journalAttributes}>
          <strong class="paper-submit-destination">${name}</strong>
          ${shortfall > 0 ? `<small class="workstation-journal-gap">差 ${shortfall} 分</small>`
            : isRevision && !journalFailure ? '<small class="workstation-journal-gap">点击发表</small>' : ""}
        </button>
      </div>
    `;
  }).join("");
  return `
    <div class="workstation-paper-toolbar" data-paper-selected="${paper ? "true" : "false"}" data-selected-paper-id="${escapeHtml(paper?.id ?? "")}"
      aria-label="${escapeHtml(paper ? `${targetLabel}：${targetTitle}` : "论文操作")}">
      <div class="workstation-submit-target-grid" role="group" aria-label="选择投稿类别和期刊入口">
        <div class="workstation-submit-heading" aria-hidden="true">投稿</div>
        ${conferenceTargets}
        ${journalTargets}
      </div>
      <details class="workstation-conferences">
        <summary>
          <span class="workstation-conference-context">
            <strong>${number ? `${number} · ` : ""}${status}</strong>
            <span>本月投稿，${getConferenceReplyDate(state)}回信</span>
            ${late ? '<span class="workstation-late-reply">超出当前培养期</span>' : ""}
          </span>
          <span class="workstation-more">查看会议</span>
        </summary>
        <div class="workstation-conference-list">
          <div class="workstation-conference-selection">${paper
            ? `<strong>当前稿 ${number} · ${getPaperTotalScore(paper)} 分</strong> ${escapeHtml(paper.title)}`
            : `<strong>暂无可选稿件</strong> · ${noPaperReason}`}</div>
          <table aria-label="本月会议">
            <thead><tr><th>会议</th><th>地点</th><th>影响力</th><th>参考分</th></tr></thead>
            <tbody>${conferenceOptions.map(({ target, displayName, conference, locationText, influenceText, referenceScore }) => `
              <tr><th scope="row">${target} · ${escapeHtml(displayName)} ${conference.year}</th>
                <td>${escapeHtml(locationText)}</td><td>${influenceText}</td><td>${referenceScore}</td></tr>`).join("")}
            </tbody>
          </table>
          <p>本月投稿，${PAPER_REVIEW_MONTHS} 个月后回信。参考分是三项均衡时录用概率约为 50% 的分数。</p>
        </div>
      </details>
    </div>
  `;
}

function formatConferenceLocationText(location: { city: string; region: ConferenceRegionId }): string {
  const regionLabels: Record<ConferenceRegionId, string> = {
    domestic: "国内",
    asia: "亚太",
    west: "欧美",
  };
  const currentRegion = regionLabels[location.region];
  const city = location.city === "未知" ? "地点待定" : location.city;
  return `${city} · ${currentRegion}`;
}

function renderLockedWorkstationSlot(slotIndex: number): string {
  const threshold = PAPER_SLOT_RESEARCH_THRESHOLDS[slotIndex] ?? 0;
  const tierName = getAttrTierName("research", threshold);
  return `
    <article class="paper-card paper-slot-card paper-card-empty paper-card-locked paper-slot-compact" data-paper-slot-index="${slotIndex}">
      <div class="paper-card-header paper-empty-card-header">
        <span class="paper-empty-slot-label">论文卡片 ${slotIndex + 1}</span>
        <span class="paper-empty-slot-state">未解锁</span>
      </div>
      <div class="paper-empty-body paper-locked-body">
        <div class="paper-card-lock-message">
          <strong>科研能力达到${threshold}<span class="new-attr-level attr-level-research paper-lock-tier">${tierName}</span>解锁</strong>
        </div>
      </div>
    </article>
  `;
}

function renderEmptyWorkstationSlot(slotIndex: number): string {
  return `
    <article class="paper-card paper-slot-card paper-card-empty paper-slot-compact" data-paper-slot-index="${slotIndex}">
      <div class="paper-card-header paper-empty-card-header">
        <span class="paper-empty-slot-label">论文卡片 ${slotIndex + 1}</span>
        <span class="paper-empty-slot-state">新建不耗行动点</span>
      </div>
      <div class="paper-empty-body">
        <button
          class="paper-action-btn is-primary paper-empty-create-btn"
          type="button"
          data-action="create-paper" data-paper-slot-index="${slotIndex}"
        ><span aria-hidden="true">＋</span> 新建论文</button>
      </div>
    </article>
  `;
}

function renderWorkstationPaperCard(state: GameState, panelIndex: number, selection: WorkstationSelection): string {
  if (panelIndex >= selection.unlocked) {
    return renderLockedWorkstationSlot(panelIndex);
  }

  const selectedPaper = selection.slots.get(panelIndex);
  if (!selectedPaper) {
    return renderEmptyWorkstationSlot(panelIndex);
  }

  const selected = selectedPaper.id === selection.paper?.id;
  if (selectedPaper.status === "draft") {
    return `
      <article
        class="paper-card paper-slot-card paper-card-filled paper-card-selectable is-draft${selected ? " is-selected" : ""}${getPaperDisplayStatus(selectedPaper) === "ready" ? " is-ready" : ""}"
        data-paper-slot-index="${panelIndex}"
        data-paper-id="${escapeHtml(selectedPaper.id)}"
      >
        <div class="paper-card-selection-content" data-ui-select-workstation-paper="${escapeHtml(selectedPaper.id)}">
          <div class="paper-card-header">
            <div class="paper-card-header-main">
              ${renderPaperSelectionToggle(selectedPaper, selected, "论文")}
              <span class="paper-card-status is-${getPaperDisplayStatus(selectedPaper)}">${getPaperStatusBadgeText(selectedPaper)}</span>
              ${renderPaperParticipants(state, selectedPaper)}
            </div>
            ${renderPaperDraftActions(state, selectedPaper)}
          </div>
          ${renderPaperTitleWithMeta(state, selectedPaper, panelIndex)}
          ${renderPaperStats(selectedPaper)}
        </div>
      </article>
    `;
  }

  if (selectedPaper.status === "journal-reviewing") {
    return `
      <article class="paper-card paper-slot-card paper-card-filled paper-card-selectable is-journal-reviewing${selected ? " is-selected" : ""}" data-paper-id="${escapeHtml(selectedPaper.id)}" data-paper-slot-index="${panelIndex}">
        <div class="paper-card-selection-content" data-ui-select-workstation-paper="${escapeHtml(selectedPaper.id)}">
          ${renderPaperJournalHeader(state, selectedPaper, selected)}
          ${renderPaperTitleWithMeta(state, selectedPaper, panelIndex)}
          ${renderPaperStats(selectedPaper)}
        </div>
      </article>
    `;
  }

  return `
    <article class="paper-card paper-slot-card paper-card-filled is-${selectedPaper.status}" data-paper-id="${escapeHtml(selectedPaper.id)}" data-paper-slot-index="${panelIndex}">
      ${selectedPaper.status === "reviewing"
        ? renderPaperReviewHeader(state, selectedPaper)
        : `<div class="paper-card-header"><div class="paper-card-header-main"><span class="paper-card-status is-${selectedPaper.status}">${getPaperStatusBadgeText(selectedPaper)}</span>${renderPaperParticipants(state, selectedPaper)}</div></div>`}
      ${renderPaperTitleWithMeta(state, selectedPaper, panelIndex)}
      ${renderPaperStats(selectedPaper)}
      ${renderPaperPublishedSummary(selectedPaper)}
    </article>
  `;
}

function renderWorkstationPaperCards(state: GameState, selection: WorkstationSelection): string {
  const cards = PAPER_SLOT_RESEARCH_THRESHOLDS
    .map((_threshold, panelIndex) => renderWorkstationPaperCard(state, panelIndex, selection))
    .join("");
  const locked = PAPER_SLOT_RESEARCH_THRESHOLDS.slice(selection.unlocked);
  if (!locked.length) return cards;
  return `${cards}
    <details class="workstation-locks">
      <summary>
        <span>未解锁 ${locked.length} 张 · 下一张需科研 ${locked[0]}</span>
        <span class="workstation-more">查看门槛</span>
      </summary>
      <ul>${locked.map((threshold, offset) => `
        <li><span>论文卡片 ${selection.unlocked + offset + 1}</span>
          <strong>科研达到 ${threshold} · ${getAttrTierName("research", threshold)}</strong></li>`).join("")}
      </ul>
    </details>`;
}

function renderEnhancedWorkstationSection(state: GameState): string {
  const preEnrollment = isGameplayModuleLocked(state);
  const selection = getWorkstationSelection(state);
  const selectedPaper = selection.paper;
  const selectedId = escapeHtml(selectedPaper?.id ?? "");
  const readPreview = previewReadPaperAction(state);
  const readDisabledText = readPreview.blockedReason === "action-limit"
    ? "本月行动次数已用尽"
    : readPreview.blockedReason === "insufficient-san"
      ? `SAN 不足，需要 ${readPreview.sanCost}`
      : "";
  const readActionAttributes = readPreview.canRead
    ? 'data-action="read-paper"'
    : `disabled aria-disabled="true"${readDisabledText ? ` title="${escapeHtml(readDisabledText)}"` : ""}`;
  const workPreview = previewPartTimeWork(state);
  const workDisabledText = workPreview.blockedReason === "action-limit"
    ? "本月行动次数已用尽"
    : workPreview.blockedReason === "insufficient-san"
      ? `SAN 不足，需要 ${workPreview.sanCost}`
      : "";
  const workActionAttributes = workPreview.allowed
    ? 'data-action="part-time-work"'
    : `disabled aria-disabled="true"${workDisabledText ? ` title="${escapeHtml(workDisabledText)}"` : ""}`;
  const restAllowance = getActiveOperationAllowance(state, "rest");
  const restSanGain = restAllowance.usesTalentAction
    ? Math.min(getRoleRestSanGain(state), Math.max(0, state.sanCap - 1 - state.player.san))
    : getRoleRestSanGain(state);
  const restActionAttributes = restAllowance.allowed
    ? 'data-action="rest"'
    : 'disabled aria-disabled="true" title="本月行动次数已用尽"';
  const restCost = restAllowance.usesTalentAction
    ? '<span class="workstation-expense" title="燃烧生命α消耗 1 点 SAN 上限">SAN上限-1</span> · ' : "";
  const remainingActions = Math.max(0, state.actionState.limit - state.actionState.used);

  const html = `
    <div class="right-section workstation-section" id="workstation-section">
      <div class="workstation-action-toolbar" data-selected-paper-id="${selectedId}" ${preEnrollment ? "hidden" : ""}>
      <div class="workstation-main-row">
          <div class="workstation-main-actions" id="workstation-main-actions">
            <button class="compact-action-btn workstation-main-action-btn is-read" type="button" ${readActionAttributes}>
              <span class="workstation-action-main">
                <span class="workstation-action-icon" aria-hidden="true">📚</span>
                <span class="btn-desc">看论文${readPreview.readCount > 1 ? ` ×${renderAnimatedNumber("workstation:read:count", readPreview.readCount)}` : ""}</span>
                ${renderWorkstationRequirement(readDisabledText ? readPreview.blockedReason === "action-limit" ? "行动用完" : "SAN 不足" : "")}
              </span>
              <span class="btn-effect">${renderSanPayment(quoteSanPayment(consumeActiveOperation(state, "read"), readPreview.sanCost), getActiveOperationAllowance(state, "read").usesTalentAction ? 1 : 0, "workstation:read")}</span>
            </button>
            <button class="compact-action-btn workstation-main-action-btn is-work" type="button" ${workActionAttributes}>
              <span class="workstation-action-main">
                <span class="workstation-action-icon" aria-hidden="true">💼</span>
                <span class="btn-desc">打工</span>
                ${renderWorkstationRequirement(workDisabledText ? workPreview.blockedReason === "action-limit" ? "行动用完" : "SAN 不足" : "")}
              </span>
              <span class="btn-effect">${renderSanPayment(quoteSanPayment(consumeActiveOperation(state, "work"), workPreview.sanCost), getActiveOperationAllowance(state, "work").usesTalentAction ? 1 : 0, "workstation:work")} · <span class="workstation-income">金币+${renderAnimatedNumber("workstation:work:money", workPreview.moneyReward)}</span></span>
            </button>
            <button class="compact-action-btn workstation-main-action-btn is-rest" type="button" ${restActionAttributes}>
              <span class="workstation-action-main">
                <span class="workstation-action-icon" aria-hidden="true">🛋</span>
                <span class="btn-desc">休息</span>
                ${renderWorkstationRequirement(restAllowance.allowed ? "" : "行动用完")}
              </span>
              <span class="btn-effect">${restCost}SAN+${renderAnimatedAttributeNumber("workstation:rest:san-gain", restSanGain)}</span>
            </button>
            ${renderWorkstationPaperResearchActions(state, selection)}
          </div>
          <div class="workstation-action-points" aria-label="行动点 ${remainingActions}/${state.actionState.limit}">
            <span><span class="workstation-action-points-icon" aria-hidden="true">👣</span>行动点</span>
            <strong>${renderAnimatedNumber("workstation:actions:remaining", remainingActions)}/${renderAnimatedNumber("workstation:actions:limit", state.actionState.limit)}</strong>
          </div>
        </div>
        ${selectedPaper && state.papers.length > 1 ? `
          <div class="workstation-active-paper">
            <strong>当前稿 ${selection.number}</strong><span>${escapeHtml(selectedPaper.title)}</span>
          </div>` : ""}
      </div>
      <div class="workstation-paper-grid" id="workstation-paper-grid">
        ${preEnrollment
          ? '<div class="section-empty play-module-lock-state">入学后开放</div>'
          : renderWorkstationPaperCards(state, selection)}
      </div>
      ${preEnrollment ? "" : renderWorkstationPaperActions(state, selection)}
      ${renderGraduationCards(state)}
    </div>
  `;
  return html;
}

type RelationshipRenderCard = {
  relationshipId: string;
  type: "advisor" | "senior" | "peer" | "junior" | "lover";
  buttonLabel: string;
  displayType: string;
  displayName: string;
  detailItems: Array<{ label: string; value: number; max?: number }>;
  knownMonths: number;
  taskProgress: number;
  taskMax: number;
  relationProgress: number;
  relationMax: number;
  relationGrowthPerMonth: number;
  taskRewardText: string;
  taskLabel: string;
  taskCostLabel: string;
  taskUsedThisMonth: boolean;
  canInteract: boolean;
};

function getSafeRelationshipSlotIndex(value: number | null | undefined): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(Math.floor(value ?? 0), 0), 4);
}

function getRelationshipEmptyText(slotIndex: number): string {
  return slotIndex === 0 ? "待选择导师..." : "空槽位";
}

function getRelationshipLockedText(slotIndex: number): string {
  const threshold = RELATIONSHIP_SLOT_UNLOCK_THRESHOLDS[slotIndex] ?? 18;
  return `社交达到${threshold}${getAttrTierName("social", threshold)}解锁`;
}

function getRenderedFellowTypeLabel(profile: FellowProgressProfile): string {
  return getFellowRoleLabel(profile.type, profile.gender);
}

function buildRelationshipCards(state: GameState): Array<RelationshipRenderCard | null> {
  const cards: Array<RelationshipRenderCard | null> = Array.from({ length: 6 }, () => null);

  // The selected advisor is immutable once confirmed, so the stored name alone
  // decides whether the advisor card is shown.
  if (state.selectedAdvisorName) {
    cards[0] = {
      relationshipId: "advisor",
      type: "advisor",
      buttonLabel: "导师",
      displayType: "导师",
      displayName: `${state.selectedAdvisorName} 🎓 ${getAdvisorRankLabel(state.advisorProgressState)}`,
      detailItems: [
        { label: "科研积累", value: state.advisorProgressState.researchAccumulation },
        { label: "科研经费", value: state.advisorProgressState.funding },
      ],
      knownMonths: Math.max(0, state.totalMonths),
      taskProgress: 0,
      taskMax: 0,
      relationProgress: 0,
      relationMax: 0,
      relationGrowthPerMonth: 0,
      taskRewardText: `结项经费 +${getAdvisorHorizontalReward(state.advisorProgressState)}，每人劳务5%`,
      taskLabel: "做横向",
      taskCostLabel: formatCompactSanPayment(quoteSanPayment(state, getAdvisorTaskSanCost(state))),
      taskUsedThisMonth: false,
      canInteract: false,
    };
  }

  const otherCards = [
    ...getFellowsInCardOrder(state.fellowProgressState).map((profile) => {
      const fellowLabel = getRenderedFellowTypeLabel(profile);
      return ({
      card: {
        relationshipId: profile.id,
        type: profile.type,
        buttonLabel: fellowLabel,
        displayType: fellowLabel,
        displayName: getFellowName(profile),
        detailItems: [
          { label: "科研", value: profile.research },
          { label: "默契度", value: profile.affinity },
        ],
        knownMonths: Math.max(0, state.totalMonths - profile.startTotalMonths),
        taskProgress: profile.taskProgress,
        taskMax: getCaptainCooperationMax(state, isCaptain(state) ? { ...profile, taskMax: 100 } : profile),
        relationProgress: 0,
        relationMax: 0,
        relationGrowthPerMonth: profile.affinity,
        taskRewardText: "双方各获得1次自动帮助，各最多保留1次",
        taskLabel: "科研协作",
        taskCostLabel: formatCompactSanPayment(quoteSanPayment(state, getFellowDiscussionSanCost(state, profile))),
        taskUsedThisMonth: profile.taskUsedThisMonth,
        canInteract: false,
      } satisfies RelationshipRenderCard,
    });
    }),
  ]
    .map((item) => item.card)
    .slice(0, 4);

  otherCards.forEach((card, index) => {
    cards[index + 1] = card;
  });

  if (state.loverState.active && state.loverProgressState.active && state.loverState.type) {
    cards[5] = {
      relationshipId: "lover",
      type: "lover",
      buttonLabel: "恋人",
      displayType: "恋人",
      displayName: getLoverName(state.loverState),
      detailItems: [
        { label: "科研", value: state.loverProgressState.research, max: getCaptainLoverResearchCap(state) },
        { label: "亲密度", value: state.loverProgressState.intimacy, max: getCaptainLoverIntimacyCap(state) },
      ],
      knownMonths: Math.max(0, state.totalMonths - (state.loverState.startTotalMonths ?? state.totalMonths)),
      taskProgress: state.loverProgressState.taskProgress,
      taskMax: state.loverProgressState.taskMax,
      relationProgress: state.loverProgressState.relationProgress,
      relationMax: state.loverProgressState.relationMax,
      relationGrowthPerMonth: Math.max(0, state.loverProgressState.intimacy),
      taskRewardText: "亲密度 +1、特殊效果",
      taskLabel: "约会",
      taskCostLabel: "",
      taskUsedThisMonth: state.loverProgressState.taskUsedThisMonth,
      canInteract: state.loverProgressState.canInteract,
    };
  }

  return cards;
}

function renderRelationshipSwitchButtons(
  cards: Array<RelationshipRenderCard | null>,
  activeRelationshipIndex: number,
  unlockedSlots: number,
): string {
  return cards.map((card, slotIndex) => {
    const isUnlocked = slotIndex < unlockedSlots;
    const isActive = slotIndex === activeRelationshipIndex;
    if (!isUnlocked) {
      return `
        <button class="rel-switch-btn locked${isActive ? " active" : ""}" type="button" data-ui-relationship-index="${slotIndex}" aria-label="关系槽位 ${slotIndex + 1} 未解锁：${escapeHtml(getRelationshipLockedText(slotIndex))}">
          <span>🔒</span>
        </button>
      `;
    }

    if (!card) {
      return `
        <button class="rel-switch-btn empty${isActive ? " active" : ""}" type="button" data-ui-relationship-index="${slotIndex}">
          <span>空</span>
        </button>
      `;
    }

    const badge = card.canInteract ? '<span class="rel-switch-badge is-chat">!</span>' : "";

    return `
      <button class="rel-switch-btn${isActive ? " active" : ""}" type="button" data-ui-relationship-index="${slotIndex}">
        <span>${escapeHtml(card.buttonLabel)}</span>
        ${badge}
      </button>
    `;
  }).join("");
}

function renderRelationshipCurrentCard(
  state: GameState,
  cards: Array<RelationshipRenderCard | null>,
  activeRelationshipIndex: number,
  unlockedSlots: number,
): string {
  const isUnlocked = activeRelationshipIndex < unlockedSlots;
  if (!isUnlocked) {
    return `<div class="rel-card locked"><div class="section-empty">${getRelationshipLockedText(activeRelationshipIndex)}</div></div>`;
  }

  const card = cards[activeRelationshipIndex];
  if (!card) {
    return `<div class="rel-card empty"><div class="section-empty">${getRelationshipEmptyText(activeRelationshipIndex)}</div></div>`;
  }

  return `
    <div class="rel-card filled">
      <div class="rel-card-head rel-card-header">
        <span class="rel-type" data-rel-type-pill="${card.type}">${escapeHtml(card.displayType)}</span>
        <strong class="rel-name">${escapeHtml(card.displayName)}</strong>
      </div>
      <div class="rel-detail-row">
        ${card.detailItems.map((item) => `<span class="rel-detail-item">${escapeHtml(item.label)} ${item.value}</span>`).join("")}
      </div>
      <div class="rel-progress-section">
        <div class="rel-progress-item">
          <div class="rel-progress-header">
            <span class="rel-progress-label">任务进度（满后：${escapeHtml(card.taskRewardText)}）</span>
            <span class="rel-progress-val">${card.taskProgress}/${card.taskMax}</span>
          </div>
          <div class="rel-progress-bar">
            <div class="rel-progress-fill task" style="width:${clampPercent(card.taskProgress / Math.max(1, card.taskMax) * 100)}%"></div>
          </div>
        </div>
          <div class="rel-progress-item">
            <div class="rel-progress-header">
              <span class="rel-progress-label">关系积累（+${card.relationGrowthPerMonth}/月，满后解锁交流）</span>
              <span class="rel-progress-val">${card.relationProgress}/${card.relationMax}</span>
            </div>
            <div class="rel-progress-bar">
              <div class="rel-progress-fill relation" style="width:${clampPercent(card.relationProgress / Math.max(1, card.relationMax) * 100)}%"></div>
            </div>
        </div>
      </div>
      <div class="rel-actions">
        <button
          class="btn-sm rel-action-btn"
          type="button"
          ${getDeferredGameplayActionAttributes(state)}
        >${escapeHtml(card.taskUsedThisMonth ? "✓ 本月已用" : `${card.taskLabel}（${card.taskCostLabel}）`)}</button>
        <button
          class="btn-sm rel-action-btn is-chat"
          type="button"
          ${getDeferredGameplayActionAttributes(state)}
        >交流</button>
      </div>
    </div>
  `;
}

function renderRelationshipSection(state: GameState, uiState: PlayRenderUiState = {}): string {
  return renderRelationshipGridSection(state);
  const rel = state.relationshipState;
  const activeRelationshipIndex = getSafeRelationshipSlotIndex(uiState.activeRelationshipIndex);
  const cards = buildRelationshipCards(state);
  const preEnrollment = isGameplayModuleLocked(state);

  return `
    <div class="right-section relationship-section" id="relationship-section">
      <div class="rel-switch-btns" id="rel-switch-btns" ${preEnrollment ? "hidden" : ""}>
        ${preEnrollment ? "" : renderRelationshipSwitchButtons(cards, activeRelationshipIndex, rel.unlockedSlots)}
      </div>
      <div class="rel-current-card" id="rel-current-card">
        ${preEnrollment
          ? `<div class="section-empty play-module-lock-state">入学后开放</div>`
          : renderRelationshipCurrentCard(state, cards, activeRelationshipIndex, rel.unlockedSlots)}
      </div>
    </div>
  `;
}

function renderFellowPaper(state: GameState, profile: FellowProgressProfile): string {
  const paper = getFellowCurrentPaper(state, profile.id);
  return `
    <div class="rel-paper-section">
      ${paper ? `
        <div class="rel-paper-title-block">
          <strong class="paper-title">${escapeHtml(paper.title)}</strong>
          ${renderPaperTopicMeta({ ...paper, ...getFellowResearchTopic(profile) }, false, true)}
        </div>
        ${paper.status === "reviewing" ? renderFellowReviewStatus(paper) : `<div class="paper-score-strip rel-paper-scores" aria-label="idea ${paper.idea}，实验 ${paper.experiment}，写作 ${paper.writing}，总分 ${getPaperTotalScore(paper)}">
          <span><small>idea</small><strong ${animationNumberAttributes(`paper:${paper.id}:fellow:idea:total`, paper.idea)}>${paper.idea}</strong></span>
          <span><small>实验</small><strong ${animationNumberAttributes(`paper:${paper.id}:fellow:experiment:total`, paper.experiment)}>${paper.experiment}</strong></span>
          <span><small>写作</small><strong ${animationNumberAttributes(`paper:${paper.id}:fellow:writing:total`, paper.writing)}>${paper.writing}</strong></span>
          <span class="paper-score-total"><small>总分</small><strong ${animationNumberAttributes(`paper:${paper.id}:fellow:total`, getPaperTotalScore(paper))}>${getPaperTotalScore(paper)}</strong></span>
        </div>`}
      ` : '<span class="rel-progress-note">暂无在研论文</span>'}
    </div>
  `;
}

function renderFellowReviewStatus(paper: Paper): string {
  const conference = getPaperReviewConference(paper);
  return `
    <div class="rel-paper-review-status is-reviewing">
      <span class="paper-card-status is-reviewing">${escapeHtml(`${paper.target ?? "待定"}类 · ${conference?.name ?? "会议"}审稿中`)}</span>
      <span class="paper-review-remaining">剩余 ${renderAnimatedNumber(`paper:${paper.id}:fellow:review-months`, paper.reviewMonthsLeft)} 月</span>
      <span class="rel-paper-review-total">总分 ${renderAnimatedNumber(`paper:${paper.id}:fellow:total`, getPaperTotalScore(paper))}</span>
    </div>
  `;
}

function renderRelationshipIcon(icon: string): string {
  return `<span class="rel-inline-icon" aria-hidden="true">${icon}</span>`;
}

function relationshipTooltip(hint: string, align: "left" | "right" | "auto" = "auto"): string {
  return `data-relationship-tooltip data-tooltip="${escapeHtml(hint)}" data-tooltip-align="${align}" tabindex="0" aria-description="${escapeHtml(hint)}"`;
}

function getFellowCooperationHint(state: GameState, profile: FellowProgressProfile): string {
  const research = Math.max(0, getEffectiveResearch(state));
  const role = getFellowRoleLabel(profile.type, profile.gender);
  const target = profile.type === "senior" ? "idea" : profile.type === "peer" ? "随机项" : "实验";
  const monthlyGain = profile.affinity * ((profile.longTermMentoring ? 2 : 1) + 0.1 * getCaptainLevel(state, profile.id, "chosen"));
  const maximum = getCaptainCooperationMax(state, isCaptain(state) ? { ...profile, taskMax: 100 } : profile);
  const frequency = getCaptainLevel(state, profile.id, "chosen") > 0 ? "月均自动推进" : "每月自动推进";
  return `主动推进+${Math.floor(research)}～${Math.floor(research + 5)}，${frequency}+${formatMoney(monthlyGain)}\n满${maximum}：${role}帮你论文${target}+${getRoleCollaborationScore(state, "fellow", profile.research)}，你帮对方最低项+${Math.floor(research)}`;
}

function getFellowInheritanceHint(): string {
  return "每学年末（8月）科研+2，并参与实验室传承";
}

function getLoverTraitHint(type: LoverTypeId | null): string {
  return type === "beautiful"
    ? "初始亲密+3\n每月玩耍2次、学习1次，每次推进⌊亲密/2⌋"
    : "初始科研+3\n每月学习2次、玩耍1次，每次推进⌊亲密/2⌋";
}

function renderFellowCooperationButton(state: GameState, profile: FellowProgressProfile): string {
  const relationshipId = escapeHtml(profile.id);
  const sanCost = getFellowDiscussionSanCost(state, profile);
  const blocked = isGameplayModuleLocked(state) ? "入学后开放"
    : state.phase !== "playing" ? "本轮已结束" : "";
  const paidReason = blocked || (profile.taskUsedThisMonth ? "本月已协作，下月恢复" : !quoteSanPayment(state, sanCost).allowed ? `SAN不足，需要${sanCost}` : "");
  return `
      <button class="btn-sm rel-action-btn rel-cooperation-btn" type="button" data-action="relationship-task" data-relationship-id="${relationshipId}"${paidReason ? ` disabled aria-disabled="true" aria-label="科研协作：${escapeHtml(paidReason)}"` : ""}>
        <span class="rel-action-label">${renderRelationshipIcon("🤝")}科研协作</span>${profile.taskUsedThisMonth ? "" : `<span class="rel-action-cost">${renderSanPayment(quoteSanPayment(state, sanCost), 0, `person:${profile.id}:cooperation`)}</span>`}
      </button>
  `;
}

function renderAdvisorFundSummary(state: GameState): string {
  const advisor = state.advisorProgressState;
  const calendarYear = getAcademicCalendarYear(state.year, state.month);
  const quotaGrants = getActiveAdvisorGrants(advisor, calendarYear);
  const awards = advisor.awards.map((award) => {
    const grant = ADVISOR_GRANTS.find((definition) => definition.id === award.id);
    if (!grant) return "";
    const active = award.startYear !== null && award.endYear !== null
      && calendarYear >= award.startYear && calendarYear <= award.endYear;
    const period = award.startYear !== null && award.endYear !== null
      ? `${award.startYear}–${award.endYear}年，${active ? "在研" : calendarYear < award.startYear ? "待启动" : "已结题"}`
      : `一次性科研经费+${grant.funding}`;
    return `${grant.name}：${award.awardedYear}年获批；${period}`;
  }).filter(Boolean);
  return `<span class="rel-advisor-grants" title="${escapeHtml(awards.length ? awards.join("\n") : "暂无获批基金")}">${renderRelationshipIcon("📋")}在研基金<strong>${renderAnimatedNumber("person:advisor:grants", quotaGrants.length)}/${renderAnimatedNumber("person:advisor:grant-cap", getAdvisorGrantLimit(advisor))}</strong></span>`;
}

function renderAdvisorStatus(state: GameState): string {
  const advisor = state.advisorProgressState;
  const calendarYear = getAcademicCalendarYear(state.year, state.month);
  const calendarMonth = getAcademicCalendarMonth(state.month);
  const monthsToApplication = (3 - calendarMonth + 12) % 12 || 12;
  const academician = advisor.awards.some((award) => award.id === "academician");
  const score = advisor.researchAccumulation;
  const nextTier = ADVISOR_GRANTS.find((grant) => grant.threshold > score);
  const reachedTier = [...ADVISOR_GRANTS].reverse().find((grant) => grant.threshold <= score);
  const researchMax = (nextTier ?? ADVISOR_GRANTS[ADVISOR_GRANTS.length - 1]!).threshold;
  const pending = advisor.pendingApplication;
  const pendingGrant = pending ? ADVISOR_GRANTS.find((grant) => grant.id === pending.id) : null;
  const applicationYear = calendarYear + Number(calendarMonth >= 3);
  const highestAwardIndex = ADVISOR_GRANTS.reduce((highest, grant, index) => advisor.awards.some((award) => award.id === grant.id) ? index : highest, -1);
  const applicationGrant = pendingGrant ?? getEligibleAdvisorGrant(advisor, applicationYear)
    ?? ADVISOR_GRANTS[Math.min(highestAwardIndex + 1, ADVISOR_GRANTS.length - 1)]!;
  const limited = !academician && !advisor.awards.some((award) => award.id === "distinguished")
    && getActiveAdvisorGrants(advisor, applicationYear).length >= getAdvisorGrantLimit(advisor);
  const applicationText = academician ? "已当选院士"
    : pendingGrant && pending ? calendarYear > pending.calendarYear || (calendarYear === pending.calendarYear && calendarMonth >= 8)
      ? `${pendingGrant.name}结果已公布`
      : `${pendingGrant.name}申请·${(8 - calendarMonth + 12) % 12 || 12}月后公布`
    : `${monthsToApplication}月后可申请${applicationGrant.name}${limited ? "·限项" : ""}`;
  const accumulationHint = `纵向项目满${getCaptainProjectMax(state, "vertical")}，科研积累+10%\n发表论文按科研分提升科研积累`;
  const progressBar = (label: string, value: number, max: number): string => `
    <div class="rel-progress-bar" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${formatMoney(max)}" aria-valuenow="${formatMoney(Math.min(value, max))}" aria-valuetext="${formatMoney(value)}/${formatMoney(max)}">
      <div class="rel-progress-fill task ${label === "科研积累" ? "research" : "funding"}" ${animationBarAttribute(`person:advisor:${label === "科研积累" ? "research" : "funding"}`)} style="width:${clampPercent(value / max * 100)}%"></div>
    </div>`;
  const baseBlocked = state.phase !== "playing" ? "本轮未在进行"
    : !state.selectedAdvisorName || state.relationshipState.advisorCount <= 0 ? "请先选择导师"
    : advisor.lastPlayerProjectTotalMonths === state.totalMonths ? "本月已推进项目，下月恢复"
    : "";
  return `
    <div class="rel-advisor-status">
      <div class="rel-advisor-metric">
        <span class="rel-detail-label" ${relationshipTooltip(accumulationHint)}>${renderRelationshipIcon("💡")}科研积累</span>
        ${progressBar("科研积累", score, researchMax)}
        <strong class="rel-progress-val rel-advisor-thresholds">${renderAnimatedNumber("person:advisor:research:next", score)}/${renderAnimatedNumber("person:advisor:research:next-threshold", researchMax)}${(nextTier ?? reachedTier)!.name}</strong>
        ${!isPreEnrollmentState(state) ? `<span class="rel-advisor-countdown" ${relationshipTooltip("每年3月申请，8月公布", "right")}>${academician ? applicationText : applicationText.replace(/\d+/, (display) => renderAnimatedNumber(`person:advisor:${pendingGrant ? "result" : "application"}:months`, Number(display)))}</span>` : ""}
      </div>
        ${(["vertical", "horizontal"] as const).map((projectType) => {
          const label = projectType === "horizontal" ? "横向项目" : "纵向项目";
          const icon = projectType === "horizontal" ? "🛠️" : "🧪";
          const progress = Math.floor(projectType === "horizontal" ? advisor.horizontalProgress ?? 0 : advisor.verticalProgress ?? 0);
          const projectSanCost = getAdvisorTaskSanCost(state, projectType);
          const blocked = baseBlocked || (!quoteSanPayment(state, projectSanCost).allowed ? `SAN不足，需要${projectSanCost}` : "");
          const research = Math.max(0, getEffectiveResearch(state));
          const fellowGuidance = isCaptain(state) ? state.fellowProgressState.map(profile => `${getFellowName(profile)}+${Math.floor((10 + getCaptainAdvisorGuidanceBonus(state)) * getCaptainGuidanceMultiplier(state, profile))}`).join("、") : "同学论文写作协作+10";
          const reward = projectType === "horizontal" ? `经费+${getAdvisorHorizontalReward(advisor)}，每人发${formatMoney(getAdvisorHorizontalReward(advisor) * 0.05)}金劳务费`
            : `科研积累+10%，你的${getAdvisorGuidanceSummary(state)}${fellowGuidance ? `；${fellowGuidance}` : ""}`;
          const automaticGain = (advisor.nextProject ?? "horizontal") === projectType ? 10 + getCaptainLevel(state, "advisor", "normal") : 0;
          const maximum = getCaptainProjectMax(state, projectType);
          const hint = `主动推进+${Math.floor(research)}～${Math.floor(research + 5)}，导师下月自动推进+${automaticGain}\n满${maximum}：${reward}`;
          return `<div class="rel-advisor-project-row" data-advisor-project="${projectType}">
            <span class="rel-detail-label" ${relationshipTooltip(hint)}>${renderRelationshipIcon(icon)}${label}</span>
            <div class="rel-progress-bar" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${maximum}" aria-valuenow="${formatMoney(Math.min(progress, maximum))}">
              <div class="rel-progress-fill project-${projectType}" ${animationBarAttribute(`person:advisor:${projectType}:progress`)} style="width:${clampPercent(progress / maximum * 100)}%"></div>
            </div>
            <span class="rel-progress-val">${renderAnimatedNumber(`person:advisor:${projectType}:progress`, progress)}/${maximum}</span>
            <button class="btn-sm rel-action-btn rel-cooperation-btn" type="button" data-action="advisor-project" data-project-type="${projectType}" title="不消耗行动点，每月二选一"${blocked ? ` disabled aria-disabled="true" aria-label="推进项目：${escapeHtml(blocked)}"` : ""}>
              <span class="rel-action-label">${renderRelationshipIcon(icon)}${projectType === "vertical" ? "做纵向" : "做横向"}</span>${advisor.lastPlayerProjectTotalMonths === state.totalMonths ? "" : `<span class="rel-action-cost">${renderSanPayment(quoteSanPayment(state, projectSanCost), 0, `person:advisor:${projectType}`)}</span>`}
            </button>
          </div>`;
        }).join("")}
    </div>
  `;
}

function renderLoverRoutes(state: GameState): string {
  const identity = `person:lover:${state.loverState.startTotalMonths}:${getLoverName(state.loverState)}`;
  const passiveGains = getLoverPassiveGains(state);
  const icons = { play: "🎡", study: "📖", shopping: "🛍️" };
  const labels = { play: "玩耍", study: "学习", shopping: "购物" };
  const used = state.loverProgressState.taskUsedThisMonth
    || state.loverProgressState.lastDateTotalMonths === state.totalMonths;
  return `<div class="rel-lover-routes" aria-label="约会每月三选一">
    ${LOVER_ROUTES.map((route) => {
      const label = labels[route];
      const maximum = getCaptainLoverRouteMax(state);
      const progress = Math.max(0, Math.min(maximum, getLoverRouteProgress(state, route)));
      const cost = getLoverRouteCost(state, route);
      const costLabel = [cost.money > 0 ? `金币-${renderAnimatedNumber(`${identity}:${route}:money-cost`, cost.money)}` : "", cost.san > 0 ? renderSanPayment(quoteSanPayment({ ...state, player: { ...state.player, money: state.player.money - cost.money } }, cost.san), 0, `${identity}:${route}`) : ""].filter(Boolean).join(" / ");
  const blocked = isGameplayModuleLocked(state) ? "入学后开放"
        : state.phase !== "playing" ? "本轮已结束"
          : used ? "下月可再次约会"
            : isDevelopmentPreEnrollmentPreview(state) ? null : getLoverDateFailure(state, route);
      const gain = getLoverRouteGain(state, route);
      const reward = getLoverNextReward(state, route).replace("永久idea、实验、写作各+1分", "论文三项分数永久+1");
      const extraAdvances = getCaptainLevel(state, getCaptainLoverId(state), "chosen") * 0.1;
      const passiveGain = route === "shopping" ? 0 : passiveGains[route] * (1 + extraAdvances);
      const frequency = extraAdvances > 0 && route !== "shopping" ? "月均自动推进" : "每月自动推进";
      const hint = `主动推进+${formatMoney(gain)}，${frequency}+${formatMoney(passiveGain)}\n下次满${maximum}：${reward}`;
      return `<div class="rel-lover-route" data-lover-route="${route}">
        <span class="rel-detail-label" ${relationshipTooltip(hint)}>${renderRelationshipIcon(icons[route])}${label}</span>
        <div class="rel-progress-bar" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${maximum}" aria-valuenow="${formatMoney(progress)}">
          <div class="rel-progress-fill task lover-${route}" ${animationBarAttribute(`${identity}:${route}:progress`)} style="width:${clampPercent(progress / maximum * 100)}%"></div>
        </div>
        <span class="rel-progress-val">${renderAnimatedNumber(`${identity}:${route}:progress`, progress)}/${maximum}</span>
        <button class="btn-sm rel-action-btn rel-cooperation-btn" type="button" data-action="lover-${route}"${blocked ? ` disabled aria-disabled="true" aria-label="${label}：${escapeHtml(blocked)}"` : ""}>
          <span class="rel-action-label">${renderRelationshipIcon(icons[route])}${label}</span>${used || !costLabel ? "" : `<span class="rel-action-cost">${costLabel}</span>`}
        </button>
      </div>`;
    }).join("")}
  </div>`;
}

function renderRelationshipMonthlyActivity(state: GameState, card: RelationshipRenderCard, fellow: FellowProgressProfile | undefined): string {
  const activity = fellow ? fellow.monthlyActivity : card.type === "advisor" ? state.advisorProgressState.monthlyActivity : state.loverProgressState.monthlyActivity;
  const support = fellow?.lastSupportTotalMonths === state.totalMonths ? fellow.monthlySupportActivity : undefined;
  const costs = fellow?.monthlyPublicationCosts?.totalMonths === state.totalMonths ? fellow.monthlyPublicationCosts : undefined;
  const feeParts = costs ? [
    ...(costs.registration > 0 ? [`注册经费-${formatMoney(costs.registration)}`] : []),
    ...(costs.journal > 0 ? [`OA经费-${formatMoney(costs.journal)}`] : []),
  ] : [];
  const parts = compactRelationshipActivity(activity ?? "暂无活动");
  const actions = parts.filter((part) => !/^协作[+\-]/u.test(part));
  const cooperation = parts.filter((part) => /^协作[+\-]/u.test(part));
  const activityText = summarizeRelationshipActivity([...feeParts, ...actions, ...(support ? ["论文帮助"] : []), ...cooperation]);
  const fullActivity = getRelationshipActivityDetails(state, fellow ? "fellow" : card.type === "advisor" ? "advisor" : "lover", fellow);
  const history = fellow ? fellow.activityHistory : card.type === "advisor"
    ? state.advisorProgressState.activityHistory : state.loverProgressState.activityHistory;
  return `<div class="rel-monthly-activity">
    <strong>本月</strong><span ${relationshipTooltip(fullActivity)}>${escapeHtml(activityText)}</span>
    <details class="rel-activity-history">
      <summary title="查看历史月份" aria-label="查看历史月份"><i data-lucide="chevron-down" aria-hidden="true"></i></summary>
      <div class="rel-activity-history-panel" aria-label="历史月份活动">
        ${history?.length ? history.map((entry) => {
          const calendar = getCalendarForTotalMonths(entry.totalMonths, state.degree);
          return `<div class="rel-activity-history-row"><strong>第${calendar.year}年${getAcademicCalendarMonth(calendar.month)}月</strong><span>${escapeHtml(entry.text)}</span></div>`;
        }).join("") : '<div class="rel-activity-history-empty">暂无历史月份</div>'}
      </div>
    </details>
  </div>`;
}

function renderRelationshipGridCard(state: GameState, card: RelationshipRenderCard): string {
  const identity = card.type === "lover" ? `person:lover:${state.loverState.startTotalMonths}:${getLoverName(state.loverState)}` : `person:${card.relationshipId}`;
  const fellow = state.fellowProgressState.find((profile) => profile.id === card.relationshipId);
  const advisor = card.type === "advisor";
  const captainTag = getCaptainTag(state, card.type === "lover" ? getCaptainLoverId(state) : card.relationshipId);
  const monthFinance = advisor ? getLabFinanceMonthSummary(state) : undefined;
  const signedMoney = (amount: number): string => `${roundMoney(amount) > 0 ? "+" : ""}${formatMoney(amount)}`;
  const monthFinanceHint = monthFinance?.items.filter((item) => roundMoney(item.amount) !== 0)
    .map((item) => `${item.label} ${signedMoney(item.amount)}`).join("\n") || "本月暂无经费收支";
  const payroll = getNextMonthLabPayroll(state);
  const payrollHint = [
    `下月工资：${formatMoney(payroll.total)}金币；学校配套${formatMoney(payroll.schoolContribution)}金币`,
    "学校每月配套：硕士0.5、博士1；其余由导师承担",
    `你：${formatMoney(payroll.player.payment)}金币`,
    ...payroll.fellows.map((payment) => `${getFellowName(state.fellowProgressState.find((profile) => profile.id === payment.id)!)}：${formatMoney(payment.payment)}金币`),
  ].join("\n");
  const finance = fellow ? state.fellowFinanceAccounts?.[fellow.id] : undefined;
  const fellowAi = finance?.aiSlot && finance.aiSubscribedTotalMonths === state.totalMonths
    ? getAiModelForTotalMonths(state.totalMonths, finance.aiSlot) : undefined;
  const knownHint = fellow ? getFellowInheritanceHint()
    : "每学年末（8月）科研+2";
  const attributes: RelationshipRenderCard["detailItems"] = fellow
    ? [{ label: "科研", value: fellow.research, max: getCaptainResearchCap(state, fellow) }, { label: "默契", value: fellow.affinity, max: getCaptainAffinityCap(state, fellow) }]
    : card.detailItems.map((item) => ({ ...item, label: item.label === "亲密度" ? "亲密" : item.label }));
  const renderAttributes = (): string => attributes.map((item) => {
    const kind = item.label === "科研" ? "research" : card.type === "lover" ? "intimacy" : "affinity";
    const tier = getAttrTier(item.value);
    const tierName = kind === "research" ? getAttrTierName("research", item.value)
      : (kind === "intimacy" ? ["初识", "亲近", "甜蜜", "挚爱"] : ["生疏", "熟悉", "合拍", "无间"])[tier];
    const detailValue = formatAttributeDetail(item.value);
    const hint = [`${item.label}增减抵抗${getTierResistChance(item.value) * 100}%`, detailValue !== formatAttribute(item.value) ? `${item.label} ${detailValue}${item.max === undefined ? "" : `/${formatAttributeDetail(item.max)}`}` : ""].filter(Boolean).join("\n");
    const displayedValue = item.value;
    return `<span class="rel-detail-item" ${relationshipTooltip(hint)}><span class="rel-detail-label">${renderRelationshipIcon(kind === "research" ? "💡" : kind === "intimacy" ? "💕" : "🤝")}${escapeHtml(item.label)}</span> <strong class="rel-detail-value">${renderAnimatedAttributeNumber(`${identity}:${kind}`, displayedValue, item.max === undefined ? undefined : [0, 2, 3, 5, 6, 12, 18, 20, item.max])}${item.max === undefined ? "" : `/${formatAttribute(item.max)}`}</strong><span class="new-attr-level attr-level-${kind} rel-stat-tier">${tierName}</span></span>`;
  }).join("");
  return `
    <article class="rel-card filled rel-card-compact${fellow ? " rel-card-fellow" : card.type === "lover" ? " rel-card-lover" : ""}" data-relationship-type="${card.type}" data-relationship-id="${escapeHtml(card.relationshipId)}">
      <div class="rel-card-identity">
        <div class="rel-card-head rel-card-header paper-card-header">
          <div class="rel-header-main">
            <span class="rel-type" data-rel-type-pill="${card.type}">${escapeHtml(card.displayType)}</span>
            <strong class="rel-name">${escapeHtml(card.displayName)}</strong>
            ${captainTag ? `<span class="rel-type rel-captain-tag" ${relationshipTooltip(getCaptainRelationshipTagHint(captainTag, state.captainState!.levels[captainTag], advisor ? "advisor" : card.type === "lover" ? "lover" : "fellow"))}>${escapeHtml(getRoleDefinition(captainTag).name)} Lv${state.captainState!.levels[captainTag]}</span>` : ""}
            ${fellow?.longTermMentoring ? `<span class="rel-type rel-mentoring-mark" ${relationshipTooltip("长期合作：每月SAN-1，协作额外推进1次。", "left")} aria-label="长期合作">长期合作</span>` : ""}
            ${card.type === "lover" ? `<span class="rel-type rel-lover-trait" ${relationshipTooltip(getLoverTraitHint(state.loverState.type))}>${state.loverState.type === "beautiful" ? "活泼" : "聪慧"}</span>` : ""}
            ${fellow || card.type === "lover" ? `<span class="rel-academic-label" ${relationshipTooltip(knownHint, "right")}>${renderRelationshipIcon("🎓")}${escapeHtml(fellow ? getFellowAcademicLabel(state, fellow) : getStudentAcademicLabel(state.year, state.degree))}</span>` : ""}
            ${fellow ? `<span class="rel-detail-item rel-research-score" ${relationshipTooltip(fellow.degree === "phd" ? "第六年6月毕业，要求科研分≥7" : "第三年6月硕士毕业，要求科研分≥1", "right")}>科研分 <strong class="rel-detail-value">${getFellowResearchScore(state, fellow)}</strong></span>` : ""}
          </div>
          ${advisor ? renderAdvisorFundSummary(state) : `<div class="rel-card-meta">
            <button class="rel-end-compact" data-card-icon-action type="button" title="${fellow ? "停止合作" : "分手"}" aria-label="${fellow ? "停止合作" : "分手"}" data-action="end-relationship" data-relationship-id="${escapeHtml(card.relationshipId)}"><span aria-hidden="true">${fellow ? "✂️" : "💔"}</span></button>
          </div>`}
        </div>
      </div>
      ${card.type === "lover" ? `<div class="rel-fellow-academic-row rel-attributes-row">${renderAttributes()}</div>` : ""}
      ${advisor ? `<div class="rel-fellow-academic-row"><span ${relationshipTooltip(`用于工资、实验、论文和报销，低于0破产\n经费＜${LAB_PROJECT_VERTICAL_FUNDING_THRESHOLD}：同学只做横向，不做纵向\n经费≥${LAB_PROJECT_VERTICAL_FUNDING_THRESHOLD}：硕士工资+0.5、博士+1，可触发导师经费事件`, "left")}>${renderRelationshipIcon("💰")}科研经费 <strong aria-label="科研经费">${renderAnimatedNumber("person:advisor:funding", roundMoney(state.advisorProgressState.funding), formatMoney(state.advisorProgressState.funding))}</strong></span><span class="rel-finance-summary" ${relationshipTooltip(`${monthFinanceHint}\n本局实验室累计支出：${formatMoney(getTotalLabSpending(state))}`)}>${renderRelationshipIcon("📊")}经费收支 <strong>${signedMoney(monthFinance!.net)}</strong></span><span ${relationshipTooltip(payrollHint, "right")}>${renderRelationshipIcon("💸")}工资支出 <strong>${formatMoney(payroll.advisorCost)}</strong></span></div>` : ""}
      ${fellow ? `<div class="rel-fellow-academic-row rel-attributes-row">
        ${renderAttributes()}
        <span class="rel-detail-item rel-wallet" ${relationshipTooltip("用于生活费、自费实验和订阅AI", "right")}>${renderRelationshipIcon("💰")}<strong>${formatMoney(finance?.money ?? 0)}</strong>${fellowAi ? `<span class="rel-type rel-ai-label" ${relationshipTooltip(`本月订阅${fellowAi.name}`, "right")}>AI</span>` : ""}</span>
      </div>${renderFellowPaper(state, fellow)}` : ""}
      ${advisor ? renderAdvisorStatus(state) : card.type === "lover" ? renderLoverRoutes(state) : `<div class="rel-progress-section rel-resource-row">
        <div class="rel-progress-item">
          <div class="rel-progress-header">
            <span class="rel-detail-label" ${fellow ? relationshipTooltip(getFellowCooperationHint(state, fellow)) : ""}>${renderRelationshipIcon("🤝")}协作进度</span><span class="rel-progress-val">${renderAnimatedNumber(`${identity}:cooperation:progress`, card.taskProgress)}/${card.taskMax}</span>
          </div>
          <div class="rel-progress-bar" role="progressbar" aria-label="协作进度" aria-valuemin="0" aria-valuemax="${card.taskMax}" aria-valuenow="${card.taskProgress}">
            <div class="rel-progress-fill task cooperation" ${animationBarAttribute(`${identity}:cooperation:progress`)} style="width:${clampPercent(card.taskProgress / Math.max(1, card.taskMax) * 100)}%"></div>
          </div>
        </div>
        ${fellow ? renderFellowCooperationButton(state, fellow) : ""}
      </div>`}
      ${renderRelationshipMonthlyActivity(state, card, fellow)}
    </article>
  `;
}

function renderRelationshipGridSlot(
  state: GameState,
  card: RelationshipRenderCard | null,
  slotIndex: number,
  unlockedSlots: number,
): string {
  if (slotIndex === 5) {
    if (card) return renderRelationshipGridCard(state, card);
    return `
      <article class="rel-card locked rel-card-lover-locked">
        <div class="rel-card-header rel-card-empty-header"><strong>恋人</strong><span>未解锁</span></div>
        <div class="rel-card-empty-content rel-card-lover-empty-content">
          <div class="rel-lover-lock-icon" aria-hidden="true">💕</div>
          <span class="rel-lover-lock-text">恋爱后解锁</span>
        </div>
      </article>
    `;
  }
  if (slotIndex >= unlockedSlots) {
    const threshold = RELATIONSHIP_SLOT_UNLOCK_THRESHOLDS[slotIndex] ?? 18;
    const tierName = getAttrTierName("social", threshold);
    return `
      <article class="rel-card locked">
        <div class="rel-card-header rel-card-empty-header"><strong>同学位置 ${slotIndex}</strong><span>未解锁</span></div>
        <div class="rel-card-empty-content">
          <div class="paper-card-lock-message relationship-card-lock-message">
            <strong>社交达到${threshold}<span class="new-attr-level attr-level-social relationship-lock-tier">${tierName}</span>解锁</strong>
          </div>
        </div>
      </article>
    `;
  }
  if (!card) {
    return `<article class="rel-card empty"${slotIndex === 0 ? ' data-relationship-type="advisor"' : ""}>
      <div class="rel-card-header rel-card-empty-header"><strong>${slotIndex === 0 ? "导师" : `同学位置 ${slotIndex}`}</strong><span>空位</span></div>
      <div class="rel-card-empty-content"><div class="section-empty">${getRelationshipEmptyText(slotIndex)}</div></div>
    </article>`;
  }
  return renderRelationshipGridCard(state, card);
}

function renderRelationshipGridSection(state: GameState): string {
  const rel = state.relationshipState;
  const cards = buildRelationshipCards(state);
  const preEnrollment = isGameplayModuleLocked(state);
  return `
    <div class="right-section relationship-section" id="relationship-section">
      <div class="rel-card-grid" id="rel-card-grid">
        ${preEnrollment
          ? '<div class="section-empty play-module-lock-state">\u5165\u5b66\u540e\u5f00\u653e</div>'
          : [0, 5, 1, 2, 3, 4].map((slotIndex) => renderRelationshipGridSlot(state, cards[slotIndex] ?? null, slotIndex, rel.unlockedSlots)).join("")}
      </div>
    </div>
  `;
}

function getPublishedPapers(state: GameState): Paper[] {
  return [...state.papers, ...state.externalPublications].filter((paper) => paper.status === "published");
}

const NAME_PINYIN: Readonly<Record<string, string>> = {
  李: "Li", 旭: "Xu", 霖: "Lin", 阳: "Yang", 沁: "Qin", 宏: "Hong", 佳: "Jia", 择: "Ze",
  庄: "Zhuang", 婉: "Wan", 仪: "Yi", 赵: "Zhao", 志: "Zhi", 伟: "Wei", 陆: "Lu", 岩: "Yan",
  刘: "Liu", 斌: "Bin", 储: "Chu", 琪: "Qi", 张: "Zhang", 雅: "Ya", 俞: "Yu", 能: "Neng", 海: "Hai",
  余: "Yu", 涵: "Han", 蕾: "Lei", 徐: "Xu", 寅: "Yin", 虎: "Hu", 罗: "Luo", 子: "Zi", 祥: "Xiang",
  郑: "Zheng", 啟: "Qi", 嘉: "Jia", 马: "Ma", 泽: "Ze", 坤: "Kun", 梦: "Meng", 欣: "Xin", 可: "Ke",
  心: "Xin", 嫣: "Yan", 梁: "Liang", 哲: "Zhe", 铭: "Ming", 明: "Ming", 聪: "Cong", 临: "Lin", 风: "Feng",
  方: "Fang", 婷: "Ting", 长: "Chang", 雷: "Lei", 王: "Wang", 卓: "Zhuo", 丰: "Feng", 魏: "Wei", 叶: "Ye",
  林: "Lin", 谭: "Tan", 杰: "Jie", 森: "Sen", 姚: "Yao", 骏: "Jun", 晨: "Chen", 禹: "Yu", 博: "Bo",
  谢: "Xie", 天: "Tian", 江: "Jiang", 小: "Xiao", 红: "Hong", 丽: "Li", 芳: "Fang", 燕: "Yan", 雪: "Xue",
  刚: "Gang", 强: "Qiang", 龙: "Long",
};

function getNamePinyin(name: string, abbreviated = true): string {
  if (name === "导师") return "Advisor";
  if (name === "合作者") return "Collaborator";
  if (!/^[\p{Script=Han}]+$/u.test(name)) {
    const parts = name.trim().split(/\s+/);
    return abbreviated && parts.length > 1 ? `${parts[0]!.charAt(0).toUpperCase()} ${parts.slice(1).join(" ")}` : name;
  }
  if ([...name].some((char) => !NAME_PINYIN[char])) return name;
  const chars = [...name].map((char) => NAME_PINYIN[char]!);
  if (chars.length <= 1) return chars.join("");
  const givenName = chars.slice(1).join("").toLowerCase();
  return `${abbreviated ? givenName.charAt(0).toUpperCase() : givenName.charAt(0).toUpperCase() + givenName.slice(1)} ${chars[0]}`;
}

function getStableNameSeed(value: string): number {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getPendingStudentName(state: GameState): string | null {
  for (const event of state.eventQueue) {
    for (const choice of event.choices) {
      const resolution = choice.effects.fixedEventResolution;
      if (resolution?.kind === "student-name-confirm") {
        const name = resolution.studentName?.trim();
        if (name) return name;
      }
    }
  }
  return null;
}

function getPendingAdvisorName(state: GameState): string | null {
  const queuedEvents = state.eventQueue.flatMap((event) => [
    event,
    ...event.choices.flatMap((choice) => choice.effects.enqueueEvents ?? []),
  ]);
  for (const event of queuedEvents) {
    for (const choice of event.choices) {
      const resolution = choice.effects.fixedEventResolution;
      if (resolution?.kind === "advisor-confirm" || resolution?.kind === "advisor-reroll") {
        const name = resolution.advisorCandidate?.advisorName?.trim();
        if (name) return name;
      }
    }
  }
  return null;
}

function generatePaperAuthorName(seed: string, excludedNames: ReadonlySet<string>): string {
  const surnames = [...new Set(RANDOM_ADVISOR_SURNAMES)];
  const givenChars = [...new Set(RANDOM_ADVISOR_GIVEN_CHARS)];
  const seedValue = getStableNameSeed(seed);
  const isAvailable = (name: string): boolean => (
    !excludedNames.has(name)
    && !RANDOM_ADVISOR_NAMES.some((knownName) => knownName === name)
  );

  for (let attempt = 0; attempt < 256; attempt += 1) {
    const mixed = (seedValue + Math.imul(attempt, 0x9e3779b9)) >>> 0;
    const surname = surnames[mixed % Math.max(1, surnames.length)] ?? "李";
    const first = givenChars[(mixed >>> 8) % Math.max(1, givenChars.length)] ?? "明";
    const second = givenChars[(mixed >>> 16) % Math.max(1, givenChars.length)] ?? "远";
    const candidate = `${surname}${first}${second}`;
    if (isAvailable(candidate)) return candidate;
  }

  for (const surname of surnames) {
    for (const first of givenChars) {
      for (const second of givenChars) {
        const candidate = `${surname}${first}${second}`;
        if (isAvailable(candidate)) return candidate;
      }
    }
  }

  return "李明远";
}

type ResearchAuthor = { name: string; isPlayer: boolean };

function getPaperAuthors(state: GameState, paper: Paper): ResearchAuthor[] {
  const pendingStudentName = getPendingStudentName(state);
  const pendingAdvisorName = getPendingAdvisorName(state);
  const enrollmentIdentitySeed = `${state.selectedRoleId}:${state.totalMonths}:enrollment`;
  const reservedNames = new Set<string>();
  const playerName = state.playerName?.trim()
    || pendingStudentName
    || generatePaperAuthorName(`${enrollmentIdentitySeed}:player`, reservedNames);
  reservedNames.add(playerName);
  const advisorName = state.selectedAdvisorName?.trim()
    || pendingAdvisorName
    || generatePaperAuthorName(`${enrollmentIdentitySeed}:advisor`, reservedNames);
  reservedNames.add(advisorName);
  if (paper.collaborators !== undefined) {
    const collaboratorNames = [...new Set(paper.collaborators
      .filter((collaborator) => collaborator.id !== "player")
      .map((collaborator) => collaborator.name.trim()))]
      .filter((name) => name && name !== "你" && !reservedNames.has(name));
    const leadName = paper.nonFirstAuthor === true
      ? paper.leadAuthorName?.trim() || collaboratorNames[0] || generatePaperAuthorName(`${paper.id}:lead`, reservedNames)
      : undefined;
    const collaborators = collaboratorNames
      .filter((name) => name !== leadName)
      .map((name) => ({ name, isPlayer: false }));
    return paper.nonFirstAuthor === true
      ? [
        ...(leadName ? [{ name: leadName, isPlayer: false }] : []),
        ...collaborators,
        { name: playerName, isPlayer: true },
        { name: advisorName, isPlayer: false },
      ]
      : [
        { name: playerName, isPlayer: true },
        ...collaborators,
        { name: advisorName, isPlayer: false },
      ];
  }
  const fellows = state.fellowProgressState
    .map(getFellowName)
    .filter((name, index, names) => name && names.indexOf(name) === index)
    .sort((left, right) => getStableNameSeed(`${paper.id}:${left}`) - getStableNameSeed(`${paper.id}:${right}`));

  if (paper.nonFirstAuthor !== true) {
    const visibleFellows = fellows
      .filter((name) => getStableNameSeed(`${paper.id}:show:${name}`) % 3 !== 0)
      .slice(0, 3)
      .map((name) => ({ name, isPlayer: false }));
    return [
      { name: playerName, isPlayer: true },
      ...visibleFellows,
      { name: advisorName, isPlayer: false },
    ];
  }

  const relationLead = paper.leadAuthorName?.trim();
  const fallbackLead = generatePaperAuthorName(`${paper.id}:lead`, new Set([
    ...reservedNames,
    ...fellows,
  ]));
  const leadName = relationLead || fallbackLead;
  const middleFellows = fellows
    .filter((name) => name !== leadName && getStableNameSeed(`${paper.id}:middle:${name}`) % 2 === 0)
    .slice(0, 2);
  const authorsBeforePlayer = middleFellows
    .map((name) => ({ name, isPlayer: false }));
  return [
    { name: leadName, isPlayer: false },
    ...authorsBeforePlayer,
    { name: playerName, isPlayer: true },
    { name: advisorName, isPlayer: false },
  ];
}

const JOURNAL_FULL_NAMES: Readonly<Record<JournalTarget, string>> = {
  nature: "Nature",
  nmi: "Nature Machine Intelligence",
  pami: "IEEE Transactions on Pattern Analysis and Machine Intelligence",
};

function getPaperVenue(state: GameState, paper: Paper): { marker: string; short: string; full: string; year: number; influence: number; journal: boolean } {
  const acceptedCalendar = paper.acceptedTotalMonths === undefined ? state : getCalendarForTotalMonths(paper.acceptedTotalMonths);
  const fallbackYear = getAcademicCalendarYear(acceptedCalendar.year, acceptedCalendar.month);
  if (paper.journalTarget) {
    const journal = getJournalDefinition(paper.journalTarget);
    return {
      marker: "J",
      short: journal.name.replace(/^(?:子刊|顶刊)/u, ""),
      full: JOURNAL_FULL_NAMES[paper.journalTarget],
      year: typeof paper.submittedYear === "number" && typeof paper.submittedMonth === "number"
        ? getAcademicCalendarYear(paper.submittedYear, paper.submittedMonth)
        : fallbackYear,
      influence: paper.publication?.influence ?? journal.citationInfluence,
      journal: true,
    };
  }

  const target = paper.target ?? "C";
  const conference = paper.submittedMonth && paper.submittedYear
    ? getConferenceInfo(paper.submittedMonth, target, paper.submittedYear)
    : null;
  return {
    marker: target,
    short: conference?.name ?? "会议",
    full: conference?.fullName ?? "学术会议",
    year: conference?.year ?? fallbackYear,
    influence: paper.publication?.influence ?? conference?.influence ?? 0,
    journal: false,
  };
}

function renderResearchPromotionActions(state: GameState, paper: Paper): string {
  if (paper.status !== "published" || !paper.publication || paper.nonFirstAuthor === true) return "";

  const promotions = paper.publication.promotions ?? {
    arxiv: false,
    github: false,
    xiaohongshu: false,
  };
  const visiblePromotionIds = getApplicablePaperPromotions(paper);
  if (visiblePromotionIds.length === 0) return "";
  const promotionLabels: Record<PaperPromotionId, string> = {
    arxiv: "arXiv",
    github: "GitHub",
    xiaohongshu: "小红书",
    quantum: "量子位",
  };
  const promotionIcons: Record<PaperPromotionId, string> = {
    arxiv: "▤",
    github: '<i data-lucide="git-fork" aria-hidden="true"></i>',
    xiaohongshu: '<i data-lucide="book-open" aria-hidden="true"></i>',
    quantum: "◇",
  };
  const promotionEffects: Record<PaperPromotionId, string> = {
    arxiv: "提前公开",
    github: "当前分 +25%",
    xiaohongshu: `引用倍率 +${Math.round(getPaperPromotionMultiplierBonus("xiaohongshu") * 100)}%`,
    quantum: `引用倍率 +${Math.round(getPaperPromotionMultiplierBonus("quantum") * 100)}%`,
  };

  return `
    <div class="research-promotion-block">
      <div class="research-promotion-actions">
        ${visiblePromotionIds.map((promotionId) => {
          const cost = getPaperPromotionCost(promotionId, state);
          const moneyCost = getPaperPromotionMoneyCost(promotionId);
          const used = promotions[promotionId] === true;
          const payment = quoteSanPayment(state, cost);
          const affordable = (moneyCost > 0 || payment.allowed) && state.player.money >= moneyCost;
          return `
            <button
              class="research-promotion-btn${used ? " is-used" : ""}"
              type="button"
              data-promotion-id="${promotionId}"
              ${used ? "disabled aria-disabled='true'" : ""}
              ${affordable
                ? `data-action="promote-paper" data-paper-id="${escapeHtml(paper.id)}" data-promotion-id="${promotionId}"`
                : `disabled aria-disabled="true" title="${moneyCost > 0 ? `金币不足，需要 ${moneyCost}` : `SAN 不足，需要 ${cost}`}"`}
            >
              <span class="research-promotion-topline">
                <span>${promotionIcons[promotionId]} ${escapeHtml(promotionLabels[promotionId])}${used ? " ✓" : ""}</span>
                ${used ? "" : `<small>${moneyCost > 0 ? `金币 -${moneyCost}` : renderSanPayment(payment, 0, `paper:${paper.id}:promotion:${promotionId}`, true)}</small>`}
              </span>
              ${used ? "" : `<small class="research-promotion-effect">${promotionEffects[promotionId]}</small>`}
            </button>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

function getCitationAxisMax(maxCitations: number): number {
  const value = Math.max(5, maxCitations);
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function formatCitationAxisValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function renderCitationProfile(state: GameState, publishedPapers: Paper[]): string {
  const currentCalendarYear = getAcademicCalendarYear(state.year, state.month);
  const stats = getCitationStats(
    publishedPapers,
    state.totalCitations,
    state.citationHistoryByYear,
    currentCalendarYear,
  );
  const maxAnnualCitations = Math.max(0, ...stats.annualCitations.map((item) => item.citations));
  const axisMax = getCitationAxisMax(maxAnnualCitations);
  const axisMid = axisMax / 2;
  const chartLabel = stats.annualCitations
    .map((item) => `${item.year} 年 ${item.citations} 次`)
    .join("，");
  return `
    <section class="citation-profile-panel" aria-labelledby="citation-profile-title">
      <div class="citation-chart-wrap">
        <div class="citation-chart${maxAnnualCitations === 0 ? " is-empty" : ""}" role="img" aria-label="年度引用次数：${escapeHtml(chartLabel)}">
          <div class="citation-profile-overlay">
            <h3 class="citation-profile-title" id="citation-profile-title">引用统计</h3>
            <span>${stats.startYear} 年至今</span>
          </div>
          <div class="citation-chart-grid" aria-hidden="true">
            <span class="citation-grid-line is-top"></span>
            <span class="citation-grid-line is-middle"></span>
            <span class="citation-grid-line is-bottom"></span>
          </div>
          <div class="citation-axis-labels" aria-hidden="true">
            <span ${animationNumberAttributes("citations:axis:max", axisMax)}>${formatCitationAxisValue(axisMax)}</span>
            <span ${animationNumberAttributes("citations:axis:mid", axisMid)}>${formatCitationAxisValue(axisMid)}</span>
            <span>0</span>
          </div>
          <div class="citation-bar-columns">
            ${stats.annualCitations.map((item) => {
              const percent = axisMax > 0 ? Math.max(0, Math.min(100, item.citations / axisMax * 100)) : 0;
              return `
                <div class="citation-bar-column">
                  <div class="citation-bar-slot">
                    <span
                      class="citation-bar${item.citations === 0 ? " is-zero" : ""}"
                      ${animationBarAttribute(`citations:year:${item.year}`)}
                      style="height:${percent.toFixed(2)}%"
                      title="${item.year} 年：${item.citations} 次引用"
                    ></span>
                  </div>
                  <span class="citation-bar-year">${item.year}</span>
                </div>
              `;
            }).join("")}
          </div>
          ${maxAnnualCitations === 0 ? '<span class="citation-chart-empty">暂无引用</span>' : ""}
        </div>
      </div>
      <div class="citation-count-strip" aria-label="引用数量统计">
        <span><strong ${animationNumberAttributes("citations:total", stats.totalCitations)}>${stats.totalCitations}</strong><small>引用</small></span>
        <span><strong ${animationNumberAttributes("citations:h-index", stats.hIndex)}>${stats.hIndex}</strong><small>h 指数</small></span>
        <span><strong ${animationNumberAttributes("citations:i10-index", stats.i10Index)}>${stats.i10Index}</strong><small>i10 指数</small></span>
      </div>
    </section>
  `;
}

function renderResearchGlobalSummary(state: GameState, publishedPapers: Paper[]): string {
  const items = [
    ["科研分", state.totalResearchScore, null],
    ["A", publishedPapers.filter((paper) => paper.target === "A").length, SCORE_BY_TARGET.A],
    ["B", publishedPapers.filter((paper) => paper.target === "B").length, SCORE_BY_TARGET.B],
    ["C", publishedPapers.filter((paper) => paper.target === "C").length, SCORE_BY_TARGET.C],
    ["Nature", publishedPapers.filter((paper) => paper.journalTarget === "nature").length, getJournalDefinition("nature").researchScore],
    ["NMI", publishedPapers.filter((paper) => paper.journalTarget === "nmi").length, getJournalDefinition("nmi").researchScore],
    ["PAMI", publishedPapers.filter((paper) => paper.journalTarget === "pami").length, getJournalDefinition("pami").researchScore],
  ] as const;

  return `
    <div class="citation-venue-grid research-global-summary" aria-label="科研分与论文发表统计">
      ${items.map(([label, count, score]) => `
        <span class="citation-venue-cell" data-summary-kind="${score === null ? "score" : ["A", "B", "C"].includes(label) ? "conference" : "journal"}"${count === 0 ? ' data-empty="true"' : ""}>
          <strong ${animationNumberAttributes(`achievements:publication:${label}`, count)}>${count}</strong>
          <small>${label}${score === null ? "" : `<span>（${score}分）</span>`}</small>
        </span>
      `).join("")}
    </div>
  `;
}

function renderResearchPaperRow(
  state: GameState,
  paper: Paper,
  index: number,
  selected: boolean,
): string {
  const venue = getPaperVenue(state, paper);
  const authors = getPaperAuthors(state, paper)
    .map((author) => author.isPlayer
      ? `<strong class="research-paper-author is-player">${escapeHtml(getNamePinyin(author.name))}</strong>`
      : `<span class="research-paper-author">${escapeHtml(getNamePinyin(author.name))}</span>`)
    .join('<span class="research-paper-author-separator">, </span>');
  const citations = paper.publication?.citations ?? 0;
  return `
    <button
      class="research-paper-row${selected ? " active" : ""}"
      type="button"
      data-ui-research-index="${index}"
      data-research-grade="${venue.marker}"
      aria-pressed="${selected ? "true" : "false"}"
      aria-label="${selected ? "收起" : "查看"}第 ${index + 1} 篇论文 ${escapeHtml(paper.title)}"
    >
      <span class="research-paper-row-main">
        <strong class="research-paper-title" title="${escapeHtml(paper.title)}">${escapeHtml(paper.title)}</strong>${paper.publication?.highlyCited === true ? '<span class="research-paper-achievement">🏆ESI高被引</span>' : ""}
        <span class="research-paper-authors">${authors}</span>
        <span class="research-paper-venue" title="${escapeHtml(`${venue.full} (${venue.short})`)}">${escapeHtml(venue.full)} <span>(${escapeHtml(venue.short)})</span></span>
      </span>
      <span class="research-paper-row-meta">
        <span class="research-paper-row-stat" aria-label="引用 ${citations}"><strong ${animationNumberAttributes(`paper:${paper.id}:research-list:citations`, citations)}>${citations}</strong><small>引用</small></span>
        <span class="research-paper-row-stat" aria-label="年份 ${venue.year}"><strong>${venue.year}</strong><small>年份</small></span>
      </span>
    </button>
  `;
}

function renderResearchPaperAuthors(state: GameState, paper: Paper): string {
  return getPaperAuthors(state, paper)
    .map((author) => author.isPlayer
      ? `<strong class="research-paper-author is-player">${escapeHtml(getNamePinyin(author.name, false))}</strong>`
      : `<span class="research-paper-author">${escapeHtml(getNamePinyin(author.name, false))}</span>`)
    .join('<span class="research-paper-author-separator">, </span>');
}

function renderSelectedResearchPaper(state: GameState, paper: Paper | null): string {
  if (!paper) {
    return '<div class="research-detail-empty">选择一篇论文查看详情</div>';
  }

  const venue = getPaperVenue(state, paper);
  const acceptedScore = getAcceptedPaperScore(paper);
  const currentScore = paper.publication?.effectiveScore ?? acceptedScore;
  const citations = paper.publication?.citations ?? 0;
  const citationMultiplier = getPaperCitationMultiplier(state, paper);
  const citationExposurePending = paper.target !== null
    && paper.conferenceHandled !== true
    && paper.publication?.preprintExposed !== true
    && paper.publication?.posterExposed !== true;
  const displayedCitationMultiplier = citationExposurePending ? 0 : citationMultiplier;
  const publicationLabel = venue.journal
    ? "\u671f\u520a"
    : paper.conferenceHandled !== true
      ? paper.publication?.preprintExposed === true ? "arXiv" : paper.publication?.posterExposed === true ? "海报展示" : "\u672a\u5f00\u4f1a"
      : paper.publication?.acceptType ?? "Poster";
  const publicationMultiplier = venue.journal
    ? 1
    : paper.conferenceHandled !== true
      ? citationExposurePending ? 0 : 1
      : getPaperConferencePromotionMultiplier(paper.publication?.acceptType);
  const durationMonths = paper.publication?.monthsSincePublish ?? 0;
  return `
    <section class="research-current-card" data-research-grade="${venue.marker}" aria-labelledby="research-current-title">
      <div class="research-card">
        <div class="research-card-header">
          <div class="research-detail-heading">
            <h3 class="research-title" id="research-current-title">${escapeHtml(paper.title)}</h3>
          </div>
        </div>
        <div class="research-paper-authors">${renderResearchPaperAuthors(state, paper)}</div>
        <div class="research-paper-conference">
          <span>${escapeHtml(venue.full)}</span>
          <strong>(${escapeHtml(`${venue.short} ${venue.year}`)})</strong>
        </div>
        <div class="research-metric-grid research-metric-grid-expanded">
          <div class="research-metric-item"><span>\u5f15\u7528</span><strong ${animationNumberAttributes(`paper:${paper.id}:research-detail:citations`, citations)}>${citations}</strong></div>
          <div class="research-metric-item"><span>\u5f55\u7528\u5206</span><strong>${acceptedScore}</strong></div>
          <div class="research-metric-item"><span>\u5f53\u524d\u5206</span><strong ${animationNumberAttributes(`paper:${paper.id}:research-detail:score`, currentScore)}>${currentScore}</strong></div>
          <div class="research-metric-item"><span>\u5386\u65f6</span><strong>${renderAnimatedNumber(`paper:${paper.id}:research-detail:months`, durationMonths)}\u4e2a\u6708</strong></div>
          <div class="research-metric-item research-metric-item-publication-type">
            <span class="research-publication-label${publicationLabel in PAPER_TERM_TRANSLATIONS ? ' play-tooltip' : ''}"${publicationLabel in PAPER_TERM_TRANSLATIONS ? ` tabindex="0" data-tooltip="${PAPER_TERM_TRANSLATIONS[publicationLabel as keyof typeof PAPER_TERM_TRANSLATIONS]}"` : ''}>${publicationLabel === "Best Paper Candidate"
              ? '<span>Best Paper</span><span>Candidate</span>'
              : escapeHtml(publicationLabel)}</span><strong>\u00d7${renderAnimatedNumber(`paper:${paper.id}:research-detail:publication-multiplier`, publicationMultiplier, venue.journal ? publicationMultiplier.toFixed(1) : formatMoney(publicationMultiplier))}</strong>
          </div>
          <div class="research-metric-item"><span>\u70ed\u5ea6${renderPaperHistoryBadges(paper, false, "research-detail")}</span><strong>\u00d7${renderAnimatedNumber(`paper:${paper.id}:research-detail:heat`, paper.heatMultiplier, paper.heatMultiplier.toFixed(2))}</strong></div>
          <div class="research-metric-item"><span>\u5f71\u54cd\u529b</span><strong>\u00d7${venue.influence.toFixed(2)}</strong></div>
          <div class="research-metric-item"><span>\u603b\u5f15\u7528\u500d\u7387</span><strong>${displayedCitationMultiplier === 0 ? renderAnimatedNumber(`paper:${paper.id}:research-detail:citation-multiplier`, 0) : `\u00d7${renderAnimatedNumber(`paper:${paper.id}:research-detail:citation-multiplier`, displayedCitationMultiplier, displayedCitationMultiplier.toFixed(2))}`}</strong></div>
        </div>
        ${renderResearchPromotionActions(state, paper)}
      </div>
    </section>
  `;
}

function renderResearchSection(state: GameState, uiState: PlayRenderUiState = {}): string {
  const preEnrollment = isGameplayModuleLocked(state);
  if (preEnrollment) {
    return `
      <div class="right-section research-section" id="research-section">
        <div class="section-empty play-module-lock-state">入学后开放</div>
      </div>
    `;
  }

  const publishedPapers = getPublishedPapers(state);
  const authorshipFilter = uiState.researchAuthorshipFilter === "first" || uiState.researchAuthorshipFilter === "coauthor"
    ? uiState.researchAuthorshipFilter
    : "all";
  const filteredPapers = publishedPapers.filter((paper) => authorshipFilter === "all"
    || (authorshipFilter === "first" ? paper.nonFirstAuthor !== true : paper.nonFirstAuthor === true));
  const sortMode: ResearchSortMode = uiState.researchSortMode === "citations" ? "citations" : "year";
  const publicationIndices = new Map(publishedPapers.map((paper, index) => [paper.id, index]));
  const sortedPapers = [...filteredPapers].sort((left, right) => {
    const leftVenue = getPaperVenue(state, left);
    const rightVenue = getPaperVenue(state, right);
    if (sortMode === "citations") {
      return (right.publication?.citations ?? 0) - (left.publication?.citations ?? 0)
        || rightVenue.year - leftVenue.year;
    }
    return rightVenue.year - leftVenue.year
      || (right.acceptedTotalMonths ?? 0) - (left.acceptedTotalMonths ?? 0)
      || (right.acceptedOrder ?? 0) - (left.acceptedOrder ?? 0)
      || publicationIndices.get(right.id)! - publicationIndices.get(left.id)!;
  });
  const currentPaperIndex = sortedPapers.length === 0 || uiState.currentResearchPaperIndex === null
    ? null
    : Math.min(Math.max(uiState.currentResearchPaperIndex ?? 0, 0), sortedPapers.length - 1);
  const researchPageCount = Math.max(1, Math.ceil(sortedPapers.length / RESEARCH_PAGE_SIZE));
  const researchPageIndex = Math.min(Math.max(uiState.researchPageIndex
    ?? (currentPaperIndex === null ? 0 : Math.floor(currentPaperIndex / RESEARCH_PAGE_SIZE)), 0), researchPageCount - 1);
  const researchPageStart = researchPageIndex * RESEARCH_PAGE_SIZE;
  const visiblePapers = sortedPapers.slice(researchPageStart, researchPageStart + RESEARCH_PAGE_SIZE);
  const selectedPaper = currentPaperIndex === null ? null : sortedPapers[currentPaperIndex] ?? null;

  return `
    <div class="right-section research-section" id="research-section">
      ${renderResearchGlobalSummary(state, publishedPapers)}
      <div class="research-compact-layout">
        <section class="research-library" aria-labelledby="research-library-title">
          <div class="research-library-header">
            <div class="research-library-heading"><h3 id="research-library-title">已发表论文</h3></div>
            ${researchPageCount > 1 ? `
              <div class="research-pagination" role="group" aria-label="论文分页">
                <button type="button" data-ui-research-page="${Math.max(0, researchPageStart - RESEARCH_PAGE_SIZE)}"${researchPageIndex === 0 ? " disabled" : ""} aria-label="上一页"><i data-lucide="chevron-left" aria-hidden="true"></i></button>
                <span><strong>${researchPageIndex + 1}</strong> / ${researchPageCount}</span>
                <button type="button" data-ui-research-page="${Math.min((researchPageCount - 1) * RESEARCH_PAGE_SIZE, researchPageStart + RESEARCH_PAGE_SIZE)}"${researchPageIndex >= researchPageCount - 1 ? " disabled" : ""} aria-label="下一页"><i data-lucide="chevron-right" aria-hidden="true"></i></button>
              </div>
            ` : ""}
            <div class="research-sort-controls" role="group" aria-label="论文排序">
              <button class="research-sort-btn${sortMode === "citations" ? " active" : ""}" type="button" data-ui-research-sort="citations" aria-pressed="${sortMode === "citations" ? "true" : "false"}">引用</button>
              <button class="research-sort-btn${sortMode === "year" ? " active" : ""}" type="button" data-ui-research-sort="year" aria-pressed="${sortMode === "year" ? "true" : "false"}">年份</button>
            </div>
          </div>
          <div class="research-switch-btns research-paper-list" id="research-switch-btns">
            ${sortedPapers.length > 0
              ? visiblePapers.map((paper, index) => renderResearchPaperRow(state, paper, researchPageStart + index, researchPageStart + index === currentPaperIndex)).join("")
              : '<div class="no-papers">暂无已发表论文</div>'}
          </div>
        </section>
        <aside class="research-results-primary">
          ${selectedPaper ? renderSelectedResearchPaper(state, selectedPaper) : ""}
          ${renderCitationProfile(state, publishedPapers)}
        </aside>
      </div>
    </div>
  `;
}

function normalizeTalentPanelTab(tabId: TalentPanelTabId | undefined): TalentPanelTabId {
  return tabId === "relation" || tabId === "equip" || tabId === "growth" || tabId === "publication" ? tabId : "character";
}

function renderTalentTabButton(tabId: TalentPanelTabId, icon: string, label: string, active: boolean): string {
  return `
    <button
    class="panel-switch-btn shop-tab-btn${active ? " active" : ""}"
      type="button"
      data-ui-talent-tab="${tabId}"
      aria-pressed="${active ? "true" : "false"}"
      data-tooltip="查看${label}天赋"
    ><span class="talent-tab-icon" aria-hidden="true"><i data-lucide="${icon}"></i></span><span>${label}</span></button>
  `;
}

function renderTalentPanelItem(item: TalentPanelItem, showStatus = true): string {
  const progress = item.progress;
  const progressLabel = progress ? progress.valueLabel.replace(/\d+(?:\.\d+)?/, (display) => renderAnimatedNumber(`talent:${item.id}:progress:value`, progress.displayValue ?? progress.value, display))
    .replace(/(?<=\/)\+?\d+(?:\.\d+)?/, (display) => progress.animateMax ? `${display.startsWith("+") ? "+" : ""}${renderAnimatedNumber(`talent:${item.id}:progress:cap`, progress.max)}` : display) : "";
  const progressPercent = progress
    ? clampPercent(progress.value / Math.max(1, progress.max) * 100)
    : 0;
  return `
    <article
      class="talent-item talent-item-row${item.active ? " is-active" : " is-inactive"}${item.ruleCard ? " talent-rule-card" : ""}"
      data-talent-item-id="${escapeHtml(item.id)}"
    >
      <div class="talent-item-head">
        <span class="talent-item-icon" aria-hidden="true">${escapeHtml(item.icon)}</span>
        <div class="talent-item-heading">
          <strong class="talent-item-title">${escapeHtml(item.name)}</strong>
        </div>
        ${showStatus && !item.hideStatus ? `<span class="talent-item-tag${item.advisorSalaryPager || item.loverRewardPager || item.internshipPager ? " talent-item-status" : ""}${item.active ? " is-active" : " is-inactive"}">${escapeHtml(item.tagLabel ?? (item.active ? "已激活" : "未激活"))}</span>` : ""}
        ${item.advisorSalaryPager ? `<div class="research-pagination" role="group" aria-label="查看导师职称">
          <button type="button" data-ui-advisor-salary-start="${item.advisorSalaryPager.startIndex - 1}"${item.advisorSalaryPager.startIndex === 0 ? " disabled" : ""} title="查看较低职称" aria-label="查看较低职称"><i data-lucide="chevron-left" aria-hidden="true"></i></button>
          <button type="button" data-ui-advisor-salary-start="${item.advisorSalaryPager.startIndex + 1}"${item.advisorSalaryPager.startIndex === item.advisorSalaryPager.lastStartIndex ? " disabled" : ""} title="查看较高职称" aria-label="查看较高职称"><i data-lucide="chevron-right" aria-hidden="true"></i></button>
        </div>` : item.labInheritancePager ? `<div class="research-pagination" role="group" aria-label="查看实验室传承">
          <button type="button" data-ui-lab-inheritance-page="${item.labInheritancePager.page - 1}"${item.labInheritancePager.page === 0 ? " disabled" : ""} title="查看科研传承" aria-label="查看科研传承"><i data-lucide="chevron-left" aria-hidden="true"></i></button>
          <button type="button" data-ui-lab-inheritance-page="${item.labInheritancePager.page + 1}"${item.labInheritancePager.page === 1 ? " disabled" : ""} title="查看社交传承" aria-label="查看社交传承"><i data-lucide="chevron-right" aria-hidden="true"></i></button>
        </div>` : item.loverRewardPager ? `<div class="research-pagination" role="group" aria-label="查看恋人奖励">
          <button type="button" data-ui-lover-reward-page="${item.loverRewardPager.page - 1}"${item.loverRewardPager.page === 0 ? " disabled" : ""} title="上一条奖励" aria-label="上一条奖励"><i data-lucide="chevron-left" aria-hidden="true"></i></button>
          <button type="button" data-ui-lover-reward-page="${item.loverRewardPager.page + 1}"${item.loverRewardPager.page === 2 ? " disabled" : ""} title="下一条奖励" aria-label="下一条奖励"><i data-lucide="chevron-right" aria-hidden="true"></i></button>
        </div>` : item.internshipPager ? `<div class="research-pagination" role="group" aria-label="查看实习类型">
          <button type="button" data-ui-internship-page="${item.internshipPager.page - 1}"${item.internshipPager.page === 0 ? " disabled" : ""} title="查看远程实习" aria-label="查看远程实习"><i data-lucide="chevron-left" aria-hidden="true"></i></button>
          <button type="button" data-ui-internship-page="${item.internshipPager.page + 1}"${item.internshipPager.page === 1 ? " disabled" : ""} title="查看线下实习" aria-label="查看线下实习"><i data-lucide="chevron-right" aria-hidden="true"></i></button>
        </div>` : item.gameGrowthPager ? `<div class="research-pagination" role="group" aria-label="查看游戏成长">
          <button type="button" data-ui-game-growth-page="${item.gameGrowthPager.page - 1}"${item.gameGrowthPager.page === 0 ? " disabled" : ""} aria-label="上一个游戏"><i data-lucide="chevron-left" aria-hidden="true"></i></button>
          <button type="button" data-ui-game-growth-page="${item.gameGrowthPager.page + 1}"${item.gameGrowthPager.page === 2 ? " disabled" : ""} aria-label="下一个游戏"><i data-lucide="chevron-right" aria-hidden="true"></i></button>
        </div>` : ""}
      </div>
      ${item.identity ? `<div class="talent-item-identity"><strong>${escapeHtml(item.identity.name)}</strong><span>${escapeHtml(item.identity.detail)}</span></div>` : ""}
      ${item.metrics ? `
        <div class="talent-item-metrics">
          ${item.metrics.map((metric) => `
            <div class="talent-item-metric${metric.highlight ? " is-current" : ""}">
              <span${metric.tooltip ? ` ${relationshipTooltip(metric.tooltip)}` : ""}>${escapeHtml(metric.label)}</span>
              <strong>${metric.animation ? renderAnimatedTemplate(`talent:${item.id}:metric:${metric.label}`, metric.animation.template, metric.animation.values, metric.animation.displays) : escapeHtml(metric.value)}</strong>
            </div>
          `).join("")}
        </div>
      ` : ""}
      ${item.rewardTable ? `
        <table class="talent-item-rewards" aria-label="${escapeHtml(item.rewardTable.label)}">
          ${item.id === "advisor" || item.id === "lover" || item.id === "fellow-paper-cooperation" ? "" : `<thead><tr>${item.rewardTable.columns.map((column) => `<th scope="col">${escapeHtml(column)}</th>`).join("")}</tr></thead>`}
          <tbody>${item.rewardTable.rows.map((row, rowIndex) => `
            <tr${item.rewardTable?.currentRow === rowIndex ? ' class="is-current" aria-current="true"' : ""}>${row.map((value, index) => index === 0
              ? `<th scope="row">${escapeHtml(value)}</th>`
              : `<td>${escapeHtml(value)}</td>`).join("")}</tr>
          `).join("")}</tbody>
        </table>
      ` : ""}
      ${progress ? `
        <div class="talent-item-progress">
          <div class="talent-item-progress-head">
            ${progress.showLabel ? `<span class="talent-item-progress-label">${escapeHtml(progress.label)}</span>` : ""}
            <div class="talent-item-progress-track" role="progressbar" aria-label="${escapeHtml(`${progress.label} ${progress.valueLabel}`)}" aria-valuemin="0" aria-valuemax="${progress.max}" aria-valuenow="${progress.value}" aria-valuetext="${escapeHtml(progress.valueLabel)}">
              <span ${animationBarAttribute(`talent:${item.id}:progress`)} style="width:${progressPercent.toFixed(1)}%"></span>
            </div>
            <strong>${progressLabel}</strong>
          </div>
        </div>
      ` : ""}
      ${item.description ? `<p class="talent-item-desc"${item.descriptionTooltip ? ` ${relationshipTooltip(item.descriptionTooltip)}` : ""}>${item.descriptionAnimation ? renderAnimatedTemplate(`talent:${item.id}:description`, item.descriptionAnimation.template, item.descriptionAnimation.values, item.descriptionAnimation.displays) : escapeHtml(item.description)}</p>` : ""}
      ${item.rewardRules ? `
        <details class="talent-item-reward-rules">
          <summary>奖励规则</summary>
          <ul>${item.rewardRules.map((rule) => `<li>${escapeHtml(rule)}</li>`).join("")}</ul>
        </details>
      ` : ""}
      ${item.detail ? `<p class="talent-item-note">${escapeHtml(item.detail)}</p>` : ""}
      ${!item.active && item.requirement ? `<p class="talent-item-note is-requirement">${escapeHtml(item.requirement)}</p>` : ""}
    </article>
  `;
}

function buildInternshipTalentItem(state: GameState, requestedPage = 0): TalentPanelItem {
  const page = Number.isFinite(requestedPage) ? Math.min(1, Math.max(0, Math.floor(requestedPage))) : 0;
  const remote = page === 0;
  const kind = remote ? "remote3" : "conference6";
  const status = getInternshipStatus(state);
  const active = status.active && status.kind === kind;
  const pending = status.pending && remote;
  const offer = !remote ? state.internshipState.offer ?? state.conferenceCareerState.lastInternshipOffer : undefined;
  const monthlyStats = getInternshipMonthlyStats(state);
  const experiment = getInternshipExperimentEffect(state);
  const publishedAPapers = getPublishedAPaperCount(state);
  const minimumIncome = getInternshipMonthlyIncome(publishedAPapers, 0);
  const maximumIncome = getInternshipMonthlyIncome(publishedAPapers, 2);
  const expectedIncome = minimumIncome === maximumIncome ? `${minimumIncome}` : `${minimumIncome}～${maximumIncome}`;
  const metrics = [
    { label: active || remote ? "每月工资" : "预计月薪", value: `${active ? formatMoney(getInternshipSalaryPayment(state).payment) : remote ? "1" : expectedIncome}金` },
    { label: "每月 SAN", value: active ? formatSignedAttribute(monthlyStats.san) : remote ? "-2" : "-4～6" },
    { label: active || pending ? "剩余时间" : "持续时间", value: `${active || pending ? status.remainingMonths : remote ? 3 : 6}个月` },
    { label: "实验加分", value: active ? formatSignedNumber(experiment.bonus) : remote ? "+4" : "+4～6" },
    { label: "实验倍率", value: `×${active ? formatMoney(experiment.multiplier) : remote ? "1" : "1.25"}` },
    { label: "实验费用", value: active ? formatSignedNumber(-experiment.moneyDiscount) : remote ? "-1" : "-2" },
  ];
  return {
    id: "internship",
    icon: "💼",
    name: "大厂实习",
    active,
    ruleCard: true,
    internshipPager: { page },
    ...(pending ? { tagLabel: "下月开始" } : {}),
    identity: remote
      ? { name: "远程实习", detail: "导师约谈获准" }
      : offer
        ? { name: offer.company, detail: `${active ? "" : "最近邀约 · "}${offer.position}` }
        : { name: "企业实习", detail: "邀约后确定公司与岗位" },
    metrics,
    description: active ? "剩余时间含本月 · 机制见小提示" : pending ? "次月开始 · 机制见小提示" : "邀约与收益规则见小提示",
  };
}

function buildLoverTalentItem(state: GameState, requestedPage = 0): TalentPanelItem {
  const page = Number.isFinite(requestedPage) ? Math.min(2, Math.max(0, Math.floor(requestedPage))) : 0;
  const route = LOVER_ROUTES[page]!;
  const active = state.loverState.active && state.loverProgressState.active;
  const nextReward = route === "shopping" ? 0 : (state.loverProgressState.routes?.[route].completed ?? 0) % 3;
  const routeName = route === "play" ? "玩耍" : route === "study" ? "学习" : "购物";
  const completed = state.loverProgressState.routes?.[route].completed ?? 0;
  const metrics = route === "play"
    ? [["玩耍奖励", `${completed}次`], ["SAN", "+6"], ["SAN上限", "+1"], ["下月SAN消耗", "-1"]]
    : route === "study"
      ? [["学习奖励", `${completed}次`], ["论文最低项", "+恋人科研"], ["论文三项分数", "永久+1"], ["科研能力", "较低者+1"]]
      : [["购物奖励", `${completed}次`], ["免单券", "+1"], ["亲密度", "+2"]];
  return {
    id: "lover",
    icon: "💕",
    name: "恋人",
    active,
    ruleCard: true,
    loverRewardPager: { page },
    metrics: metrics.map(([label, value], index) => ({ label, value, highlight: active && nextReward + 1 === index })),
    description: route === "shopping" ? "购物进度满100，获得免单券和亲密度" : `${routeName}进度满100，依次获得三种奖励`,
  };
}

function buildRelationTalentItems(state: GameState, requestedSalaryStart?: number | null, labInheritancePage = 0, loverRewardPage = 0, internshipPage = 0): TalentPanelItem[] {
  const academicCounters = state.rewinderState?.academic ? getAcademicDisplayCounters(state) : null;
  const publicationTotals = academicCounters ? { playerLed: academicCounters.playerLedPublications, fellowLed: academicCounters.fellowLedPublications } : getFellowPublicationTotals(state);
  const inheritancePage = labInheritancePage === 1 ? 1 : 0;
  const socialRewards = getAnnualLabSocialRewards(state);
  const jointReward = state.conferenceEncounterState.jointTrainingReward;
  const jointCapMinimum = getJointTrainingCitationCapBonus(state.totalCitations, 0);
  const jointCapMaximum = getJointTrainingCitationCapBonus(state.totalCitations, 2);
  const salaryRows = [null, ...ADVISOR_GRANTS].map((grant) => {
    const advisor = {
      ...state.advisorProgressState,
      awards: grant ? [{ id: grant.id, awardedYear: 0, startYear: null, endYear: null }] : [],
    };
    return [
      getAdvisorRankLabel(advisor),
      grant?.name ?? "—",
      grant ? String(grant.funding) : "30",
      grant ? grant.durationYears > 0 ? `${grant.durationYears}年` : "永久" : "—",
      String(getAdvisorHorizontalReward(advisor)),
      formatMoney(getAdvisorHorizontalReward(advisor) * 0.05),
      `${getAdvisorMeetingAttendancePercent(advisor)}%`,
    ];
  });
  const currentRank = salaryRows.findIndex((row) => row[0] === getAdvisorRankLabel(state.advisorProgressState));
  const lastStartIndex = salaryRows.length - 1;
  const startIndex = Math.max(0, Math.min(lastStartIndex, Math.floor(
    typeof requestedSalaryStart === "number" && Number.isFinite(requestedSalaryStart) ? requestedSalaryStart : currentRank,
  )));
  return [
    {
      id: "advisor",
      icon: "👨‍🏫",
      name: "导师晋升",
      active: state.relationshipState.advisorCount > 0,
      ruleCard: true,
      advisorSalaryPager: { startIndex, lastStartIndex },
      metrics: (() => {
        const row = salaryRows[startIndex]!;
        return [
          { label: "职称", value: row[0] },
          { label: "横向经费", value: row[4] },
          { label: "劳务费", value: `${row[5]}金`, tooltip: "横向结项经费的5%，你和在组同学各领一份" },
          { label: "条件", value: row[1] },
          { label: startIndex === 0 ? "启动经费" : "基金经费", value: row[2] },
          { label: "组会/团建到场", value: row[6] },
        ];
      })(),
      description: startIndex > 0
        ? `科研积累${ADVISOR_GRANTS[startIndex - 1]!.threshold}可晋升`
        : "初始职称",
    },
    {
      id: "lab-mutual-growth",
      icon: "🧪",
      name: "实验室传承",
      active: true,
      hideStatus: true,
      ruleCard: true,
      labInheritancePager: { page: inheritancePage },
      metrics: inheritancePage === 0 ? [
        { label: "你的当前奖励", value: `+${formatAttributeDetail(getPlayerAnnualResearchGrowth(state))}` },
        { label: academicCounters ? "同学成长累计" : "当前同学累计", value: "+" + formatMoney(academicCounters?.labResearchGrowth ?? state.fellowProgressState.reduce((total, profile) => total + (profile.annualResearchGrowthTotal ?? 0), 0)), tooltip: academicCounters ? "历年归档保留的科研成长与本学年新增成长" : "当前同学每学年科研成长的累计值" },
      ] : [
        { label: "同学默契原始", value: `+${socialRewards.fellowAffinity}/人` },
        { label: "你的社交原始", value: `+${socialRewards.playerSocial}` },
      ],
      description: inheritancePage === 0
        ? "每学年末科研+⌊n/2⌋，n为科研更高人数\n含导师、不含恋人；详见人际提示"
        : "8月默契+你的社交档位／人\n你的社交+⌊同学人数/2⌋；均抵抗",
    },
    {
      id: "fellow-paper-cooperation",
      icon: "🤝",
      name: "论文合作",
      active: true,
      hideStatus: true,
      ruleCard: true,
      metrics: [
        { label: "你带同学发表", value: `+${publicationTotals.playerLed}人次` },
        { label: "同学带你发表", value: `+${publicationTotals.fellowLed}人次` },
      ],
      description: "每篇合作论文，参与同学的默契+1",
    },
    buildLoverTalentItem(state, loverRewardPage),
    ...[
      {
        id: "joint-training",
        icon: "🧠",
        name: "大牛联培",
        active: state.conferenceEncounterState.bigBullCooperation || !!jointReward,
        ruleCard: true,
        ...(jointReward ? { identity: { name: jointReward.mentorName, detail: "联培导师" } } : {}),
        metrics: [
          { label: "想 idea", value: jointReward ? formatSignedNumber(jointReward.ideaBonus) : "+4～6" },
          { label: "写论文", value: jointReward ? formatSignedNumber(jointReward.writingBonus) : "+4～6" },
          { label: jointReward ? "科研上限" : "预计上限", value: jointReward
            ? formatSignedAttribute(jointReward.capBonus)
            : `+${jointCapMinimum}${jointCapMinimum === jointCapMaximum ? "" : `～${jointCapMaximum}`}` },
        ],
        description: jointReward ? "接受时奖励已固定 · 永久生效" : "会场合作获邀 · 范围按当前引用预计",
      },
      buildInternshipTalentItem(state, internshipPage),
    ],
  ];
}

function getChairTalentItem(state: GameState): TalentPanelItem | null {
  if (!state.shopState.chairOwned) return null;

  const chairSanRecovered = Math.max(0, state.shopState.chairSanRecovered ?? 0);
  const recoveryMetrics = (effect: string): NonNullable<TalentPanelItem["metrics"]> => [
    { label: "累计回复 SAN", value: `+${formatAttribute(chairSanRecovered)}`, animation: { template: "+{recovered}", values: { recovered: chairSanRecovered }, displays: { recovered: formatAttribute(chairSanRecovered) } } },
    { label: "当前效果", value: effect, ...(state.shopState.chairUpgrade === "massage" || state.shopState.chairUpgrade === "torture"
      ? { animation: { template: "每月 +{recovery}", values: { recovery: getChairMonthlyRecovery(state.shopState, state.player.san, state.sanCap) }, displays: { recovery: formatAttribute(getChairMonthlyRecovery(state.shopState, state.player.san, state.sanCap)) } } } : {}) },
  ];
  const currentRecovery = getChairMonthlyRecovery(state.shopState, state.player.san, state.sanCap);
  if (state.shopState.chairUpgrade === "advanced") {
    return {
      id: "chair",
      icon: "🪑",
      name: "人体工学椅",
      active: true,
      description: "效果：每月 SAN +2。",
      metrics: recoveryMetrics("每月 +2"),
    };
  }
  if (state.shopState.chairUpgrade === "massage") {
    return {
      id: "chair",
      icon: "🪑",
      name: "电动按摩椅",
      active: true,
      description: `效果：每月恢复已损 SAN 的 20%（当前 +${formatAttributeDetail(currentRecovery)}）。`,
      descriptionAnimation: { template: "效果：每月恢复已损 SAN 的 20%（当前 +{recovery}）。", values: { recovery: currentRecovery }, displays: { recovery: formatAttributeDetail(currentRecovery) } },
      metrics: recoveryMetrics(`每月 +${formatAttribute(currentRecovery)}`),
    };
  }
  if (state.shopState.chairUpgrade === "torture") {
    return {
      id: "chair",
      icon: "🪑",
      name: "沙发",
      active: true,
      description: `效果：每月恢复当前 SAN 的 20%（当前 +${formatAttributeDetail(currentRecovery)}）。`,
      descriptionAnimation: { template: "效果：每月恢复当前 SAN 的 20%（当前 +{recovery}）。", values: { recovery: currentRecovery }, displays: { recovery: formatAttributeDetail(currentRecovery) } },
      metrics: recoveryMetrics(`每月 +${formatAttribute(currentRecovery)}`),
    };
  }
  if (state.shopState.chairUpgrade === "spike") {
    return {
      id: "chair",
      icon: "🪑",
      name: "锥刺股椅",
      active: true,
      description: "效果：SAN 小于等于 0 时恢复到 3。",
      metrics: recoveryMetrics("SAN≤0 → +3"),
    };
  }
  if (state.shopState.chairUpgrade === "hammock") {
    return {
      id: "chair",
      icon: "🪑",
      name: "吊床",
      active: true,
      description: "效果：休息效果 +3。",
      metrics: recoveryMetrics("休息效果 +3"),
    };
  }

  return {
    id: "chair",
    icon: "🪑",
    name: "办公椅",
    active: true,
    description: "效果：每月 SAN +1。",
    metrics: recoveryMetrics("每月 +1"),
  };
}

function getBikeTalentItem(state: GameState): TalentPanelItem | null {
  if (!state.shopState.bikeOwned) return null;
  const tier = getBikeTierDefinition(state.shopState.bikeLevel);
  const capLimit = getBikeSanCapLimit(state.shopState);
  const sanSpent = Math.max(0, Math.floor(state.shopState.bikeSanSpent ?? 0));
  const capGains = Math.max(0, Math.min(capLimit, Math.floor(state.shopState.bikeSanCapGains ?? 0)));
  const capReached = capLimit > 0 && capGains >= capLimit;
  return {
    id: "bike",
    icon: "🚲",
    name: tier?.name ?? "自行车",
    active: true,
    description: tier
      ? capReached
        ? "效果：SAN 上限已满，后续每月不再消耗 SAN。"
        : `效果：每月 SAN -${tier.monthlySanCost}；每 -${getBikeGrowthThreshold()} SAN，上限 +1（最多 +${capLimit}）。`
      : "效果：购入后逐级提升骑行消耗与 SAN 上限成长。",
    metrics: tier
      ? [
          { label: "累计消耗 SAN", value: `${sanSpent}`, animation: { template: "{spent}", values: { spent: sanSpent } } },
          { label: "每月消耗", value: capReached ? "0" : `-${tier.monthlySanCost}`, animation: { template: capReached ? "{cost}" : "-{cost}", values: { cost: capReached ? 0 : tier.monthlySanCost } } },
        ]
      : undefined,
    progress: tier
      ? {
          label: "SAN 上限成长",
          value: capGains,
          max: Math.max(1, capLimit),
          valueLabel: `+${capGains}/+${capLimit}`,
          animateMax: true,
        }
      : undefined,
  };
}

function renderPublicationTalentReward(reward: ReturnType<typeof getPublicationTalentChecklist>[number]["reward"]): string {
  const rewards = [
    { label: "SAN", value: reward.san },
    { label: "好感", value: reward.favor },
    { label: "社交", value: reward.social },
    { label: "科研", value: reward.research },
    { label: "科研上限", value: reward.researchCap },
  ].filter((entry) => entry.value !== 0);
  return `<div class="publication-talent-reward">${rewards.map((entry) =>
    `<span class="publication-reward-item"><span>${entry.label}</span><strong>+${entry.value}</strong></span>`).join("")}</div>`;
}

function renderPublicationTalentCards(state: GameState): string {
  return getPublicationTalentChecklist(state).map((item) => `
    <article class="talent-item talent-item-row publication-talent-card${item.completed ? " is-completed" : ""}" data-talent-item-id="publication-talent-${item.id}">
      <div class="publication-talent-heading">
        <span class="publication-talent-icon" aria-hidden="true">${escapeHtml(item.icon)}</span>
        <strong>${escapeHtml(item.name)}</strong>
        <span class="talent-item-tag ${item.completed ? "is-active" : "is-inactive"}">${item.completed ? "已达成" : "未达成"}</span>
      </div>
      ${renderPublicationTalentReward(item.reward)}
      <p class="talent-item-desc publication-talent-condition">${escapeHtml(item.description)}</p>
    </article>
  `).join("");
}

function buildGameGrowthTalentItem(state: GameState, requestedPage = 0): TalentPanelItem {
  const page = Number.isFinite(requestedPage) ? Math.max(0, Math.min(2, Math.floor(requestedPage))) : 0;
  const growth = getEntertainmentGrowth(state.eventCounters);
  const games = [
    { name: "泰拉瑞亚", count: state.eventCounters.terrariaCount, cost: growth.terrariaCost, max: 4 },
    { name: "魔塔50层", count: state.eventCounters.magicTowerCount, cost: growth.magicTowerCost, max: 6 },
    { name: "洛克王国世界", count: state.eventCounters.rocoCount, cost: 5, max: 5 },
  ];
  const game = games[page]!;
  return {
    id: "game-growth", icon: "🎮", name: "游戏熟练", active: true,
    gameGrowthPager: { page },
    metrics: [
      { label: game.name, value: `${game.count} 次` },
      page === 2 ? { label: "异色概率", value: `${growth.shinyPercent}%` }
        : { label: "基础 SAN", value: `-${game.cost}` },
    ],
    progress: { label: "熟练度", showLabel: true, value: Math.min(game.count, game.max), max: game.max, valueLabel: `${Math.min(game.count, game.max)}/${game.max}` },
    description: page === 2 ? "每次游玩，异色概率+10个百分点，最高100%" : "每次游玩，基础SAN消耗-1，最低0",
  };
}

function buildGrowthTalentItems(state: GameState, gameGrowthPage = 0): TalentPanelItem[] {
  const readCount = Math.max(0, Math.floor(state.readingState.readCount));
  const workCount = Math.max(0, Math.floor(state.partTimeWorkCount));
  const workPreview = previewPartTimeWork(state);
  const nextReadingIdeaBonus = getReadingIdeaBonus(readCount + 1);
  const badmintonCount = Math.max(0, Math.floor(state.eventCounters.badmintonCount));
  const pokerCount = Math.max(0, Math.floor(state.eventCounters.pokerCount));
  const pokerProfit = state.eventCounters.pokerProfit ?? 0;
  const badmintonStrength = getBadmintonStrength(
    state.player.san,
    badmintonCount,
    state.eventSupport.hasBadmintonRacket,
  );
  const pokerRate = getPokerWinRate(pokerCount);
  const masteryCount = getPaperMasteryCount(state);
  const masteryBonuses = getPaperMasteryBonuses(state);
  const nextMastery = PAPER_MASTERY_LABELS[PAPER_MASTERY_ACTIONS[masteryCount % 3]!];
  return [
    {
      id: "reading-growth",
      icon: "📖",
      name: "阅读积累",
      active: true,
      description: "每 10 次阅读，科研 +1；idea buff 效果 +1",
      metrics: [
        { label: "看论文", value: `${readCount} 次`, animation: { template: "{count} 次", values: { count: readCount } } },
        { label: "下次想 idea", value: `+${nextReadingIdeaBonus}`, animation: { template: "+{bonus}", values: { bonus: nextReadingIdeaBonus } } },
      ],
      progress: {
        label: "升档进度",
        value: readCount % 10,
        max: 10,
        valueLabel: `${readCount % 10}/10`,
      },
    },
    {
      id: "part-time-growth",
      icon: "💼",
      name: "熟练打工",
      active: true,
      description: getPartTimeGrowthInterval() === 5 ? "每 5 次打工，金币收入 +0.5；基础 SAN 消耗保持 5" : "每 8 次打工，金币收入 +1，SAN 消耗 +1",
      metrics: [
        { label: "打工", value: `${workCount} 次`, animation: { template: "{count} 次", values: { count: workCount } } },
        { label: "下次金币", value: `+${workPreview.moneyReward}`, animation: { template: "+{reward}", values: { reward: workPreview.moneyReward } } },
        { label: "下次 SAN", value: `-${workPreview.sanCost}`, animation: { template: "-{cost}", values: { cost: workPreview.sanCost } } },
      ],
      progress: {
        label: "升档进度",
        value: workCount % getPartTimeGrowthInterval(),
        max: getPartTimeGrowthInterval(),
        valueLabel: `${workCount % getPartTimeGrowthInterval()}/${getPartTimeGrowthInterval()}`,
      },
    },
    {
      id: "badminton-growth",
      icon: "🏸",
      name: "羽毛球水平",
      active: true,
      description: `实力：SAN×（参加次数+3）+球拍40，达${BADMINTON_VICTORY_THRESHOLD}获胜`,
      metrics: [
        { label: "每月 SAN +1", value: `获胜 ${state.eventSupport.hasStrongBodyTalent ? "✅" : "—"}` },
        { label: "参加", value: `${badmintonCount} 次`, animation: { template: "{count} 次", values: { count: badmintonCount } } },
      ],
      progress: {
        label: "实力",
        showLabel: true,
        value: Math.min(badmintonStrength, BADMINTON_VICTORY_THRESHOLD),
        max: BADMINTON_VICTORY_THRESHOLD,
        valueLabel: `${badmintonStrength}/${BADMINTON_VICTORY_THRESHOLD}`,
        displayValue: badmintonStrength,
      },
    },
    {
      id: "poker-growth",
      icon: "🃏",
      name: "牌局策略",
      active: true,
      description: "胜率 = 40% + 参加次数 × 10%，最高100%",
      metrics: [
        { label: "赚取金币", value: formatSignedNumber(roundMoney(pokerProfit)), animation: { template: "{profit}", values: { profit: roundMoney(pokerProfit) }, displays: { profit: formatSignedNumber(roundMoney(pokerProfit)) } } },
        { label: "参加", value: `${pokerCount} 次`, animation: { template: "{count} 次", values: { count: pokerCount } } },
      ],
      progress: {
        label: "胜率",
        showLabel: true,
        value: pokerRate,
        max: ACTIVITY_WIN_RATE_CAP,
        valueLabel: `${pokerRate}%`,
      },
    },
    buildGameGrowthTalentItem(state, gameGrowthPage),
    {
      id: "paper-mastery", icon: "📝", name: "论文熟手", active: true,
      metrics: [
        { label: "论文积累", value: `${masteryCount} 次` },
        ...PAPER_MASTERY_ACTIONS.map(action => ({ label: PAPER_MASTERY_LABELS[action], value: `+${masteryBonuses[action]}分` })),
      ],
      detail: `下一篇一作：永久${nextMastery} +1分`,
      description: "每发表一篇一作论文，依次永久获得想idea、做实验、写论文 +1分，循环累加。",
    },
  ];
}

function buildEquipTalentItems(state: GameState): TalentPanelItem[] {
  const aiCollaboration = getAiCollaborationStatus(state.aiShopState);
  const fullGearActive = hasFullGear(state.shopState, state.eventSupport);
  const perfectWorkstationActive = state.buffs.some((buff) => buff.id === "perfect-workstation")
    || hasPerfectWorkstation(state.shopState, state.coffeeState);
  const items: TalentPanelItem[] = [
    {
      id: "full-gear",
      icon: "🎒",
      name: "整装待发",
      active: fullGearActive,
      description: "激活后小电驴效果改为春夏秋冬 SAN +1",
      detail: undefined,
      metrics: [
        { label: "小电驴", value: state.shopState.ebikeOwned ? "✅" : "—" },
        { label: "遮阳伞", value: state.eventSupport.hasParasol ? "✅" : "—" },
        { label: "羽绒服", value: state.eventSupport.hasDownJacket ? "✅" : "—" },
      ],
    },
    {
      id: "perfect-workstation",
      icon: "🖥️",
      name: "完美工位",
      active: perfectWorkstationActive,
      description: "集齐机械键盘、2K显示器、办公椅和咖啡机后，idea、实验、论文永久+2分",
      metrics: [
        { label: "机械键盘", value: state.shopState.keyboardOwned ? "✅" : "—" },
        { label: "2K显示器", value: state.shopState.monitorOwned ? "✅" : "—" },
        { label: "办公椅", value: state.shopState.chairOwned ? "✅" : "—" },
        { label: "咖啡机", value: state.coffeeState.machineOwned ? "✅" : "—" },
      ],
    },
    {
      id: "ai-collaboration",
      icon: "🤖",
      name: "AI 协作",
      active: aiCollaboration.active,
      description: "激活后可额外进行 1 次科研操作，额外操作不消耗行动点，但 SAN 消耗 +2",
      metrics: [
        { label: "GPT / Claude", value: aiCollaboration.hasCoreModel ? "✅" : "—" },
      ],
      progress: {
        label: "AI数量",
        value: Math.min(3, aiCollaboration.activeAiCount),
        max: 3,
        valueLabel: `${Math.min(3, aiCollaboration.activeAiCount)}/3`,
        showLabel: true,
      },
    },
  ];

  const chairItem = getChairTalentItem(state);
  if (chairItem) items.push(chairItem);

  const bikeItem = getBikeTalentItem(state);
  if (bikeItem) items.push(bikeItem);

  if (state.shopState.ebikeOwned) {
    items.push({
      id: "ebike",
      icon: "🛵",
      name: "小电驴",
      active: true,
      description: "效果：春季、秋季每月 SAN +1；整装待发后四季每月 SAN +1。",
      detail: hasFullGear(state.shopState, state.eventSupport) ? "当前四季每月 SAN +1。" : "当前春、秋每月 SAN +1。",
    });
  }

  if (state.coffeeState.machineOwned) {
    const coffeeUpgrade = state.coffeeState.machineUpgrade;
    const coffeeBonus = getCurrentCoffeeBonus(state.coffeeState);
    const trackedCoffeeCount = Math.max(0, Math.floor(state.coffeeState.machineTrackedCoffeeCount ?? 0));
    const detail = coffeeUpgrade === "manual"
      ? "冰美式价格降低 1 金币"
      : coffeeUpgrade === "automatic"
        ? "每月初额外生产一杯冰美式"
        : coffeeUpgrade === "advanced"
          ? undefined
          : coffeeUpgrade === "unlimited"
            ? "每月可无限生产冰美式，价格逐杯递增"
            : "可以生产冰美式，每月 1 杯";
    items.push({
      id: "coffee-machine",
      icon: "☕",
      name: "咖啡机",
      active: true,
      description: coffeeUpgrade === "advanced"
        ? `效果：每累计生产 ${getCoffeeGrowthInterval()} 杯冰美式，额外 SAN +1，最多 +5。`
        : `${getCoffeeMachineOwnedText(state.coffeeState)}。`,
      detail: detail ? `${detail}。` : undefined,
      metrics: coffeeUpgrade === "advanced"
        ? [
            { label: "累计生产", value: `${trackedCoffeeCount} 杯`, animation: { template: "{count} 杯", values: { count: trackedCoffeeCount } } },
            { label: "当前额外 SAN", value: `+${coffeeBonus}`, animation: { template: "+{bonus}", values: { bonus: coffeeBonus } } },
          ]
        : undefined,
      progress: coffeeUpgrade === "advanced"
        ? {
            label: "效果提升",
            value: Math.min(getCoffeeGrowthInterval() * 5, trackedCoffeeCount),
            max: getCoffeeGrowthInterval() * 5,
            valueLabel: `${Math.min(getCoffeeGrowthInterval() * 5, trackedCoffeeCount)}/${getCoffeeGrowthInterval() * 5} 杯`,
          }
        : undefined,
    });
  }

  if (state.shopState.gpuLevel > 0) {
    const experimentModifier = getShopPaperActionModifier(state.shopState, "experiment");
    const gpuTier = getGpuTierDefinition(state.shopState.gpuLevel);
    items.push({
      id: "gpu",
      icon: "🖥️",
      name: gpuTier?.name ?? "显卡",
      active: true,
      description: `效果：做实验 +${experimentModifier.extraActions} 次，做实验 +${experimentModifier.bonus} 分。`,
      descriptionAnimation: { template: "效果：做实验 +{actions} 次，做实验 +{bonus} 分。", values: { actions: experimentModifier.extraActions, bonus: experimentModifier.bonus } },
    });
  }

  return items;
}

export function renderRelationTalentCard(
  state: GameState,
  cardId: "advisor" | "lab-mutual-growth" | "lover" | "internship" | "game-growth",
  uiState: PlayRenderUiState = {},
): string {
  if (cardId === "game-growth") return renderTalentPanelItem(buildGameGrowthTalentItem(state, uiState.gameGrowthPage), false);
  const item = buildRelationTalentItems(state, uiState.advisorSalaryStartIndex, uiState.labInheritancePage, uiState.loverRewardPage, uiState.internshipPage)
    .find((entry) => entry.id === cardId);
  return item ? renderTalentPanelItem(item) : "";
}

function renderTalentSection(
  state: GameState,
  activeTalentTab: TalentPanelTabId | undefined,
  advisorSalaryStartIndex?: number | null,
  labInheritancePage?: number,
  loverRewardPage?: number,
  internshipPage?: number,
  gameGrowthPage?: number,
  characterSelectedNodeIndex = 0,
  roleLevel = 0,
  talentAllocation: Record<string, number> = {},
  _captainTagRoleProgress?: PlayRenderUiState["captainTagRoleProgress"],
): string {
  const tabId = normalizeTalentPanelTab(activeTalentTab);
  const items = tabId === "relation"
    ? buildRelationTalentItems(state, advisorSalaryStartIndex, labInheritancePage, loverRewardPage, internshipPage)
    : tabId === "equip"
      ? buildEquipTalentItems(state)
      : tabId === "publication"
        ? []
      : tabId === "growth"
        ? buildGrowthTalentItems(state, gameGrowthPage)
        : [];

  return `
    <div class="talent-panel" data-talent-tab="${tabId}">
      <div class="talent-header-row">
        <div class="panel-switch-btns shop-tab-btns talent-tab-switches">
          ${renderTalentTabButton("character", "user-round", "角色", tabId === "character")}
          ${renderTalentTabButton("relation", "users-round", "关系", tabId === "relation")}
          ${renderTalentTabButton("equip", "backpack", "装备", tabId === "equip")}
          ${renderTalentTabButton("growth", "trending-up", "成长", tabId === "growth")}
          ${renderTalentTabButton("publication", "file-text", "发表", tabId === "publication")}
        </div>
      </div>
      <div class="talent-items-list" id="talent-items-list" data-talent-panel-tab="${tabId}">
        ${tabId === "publication" ? renderPublicationTalentCards(state) : tabId === "character" ? (state.selectedRoleId === "rewinder" ? renderRewinderPreview(characterSelectedNodeIndex, state.rewinderState?.cycleNumber, state.rewinderState?.academic?.startYear ?? state.year) : state.selectedRoleId === "research-captain" ? renderCaptainTags({}, characterSelectedNodeIndex, state.captainState?.levels) : getDesignedTalentNodes(state.selectedRoleId) ? renderDesignedGrowthBoard(state.selectedRoleId as Parameters<typeof renderDesignedGrowthBoard>[0], state.curseState ? state.curseState.difficulty - 1 : characterSelectedNodeIndex, talentAllocation, roleLevel, false, 0, state.curseState ? { unlockedDifficulty: state.curseState.difficulty, readOnly: true } : undefined) : '<p class="talent-panel-empty">暂无角色天赋树</p>') : items.map((item) => renderTalentPanelItem(item, tabId !== "growth")).join("")}
      </div>
    </div>
  `;
}


function renderQuitConfirmationOverlay(): string {
  return `
    <div class="game-confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="quit-confirm-title" aria-describedby="quit-confirm-description">
      <button class="game-confirm-backdrop" type="button" data-ui-cancel-quit tabindex="-1" aria-label="取消退学"></button>
      <section class="game-confirm-dialog">
        <header class="game-confirm-heading">
          <h2 id="quit-confirm-title"><i data-lucide="log-out" aria-hidden="true"></i>主动退学</h2>
          <button class="game-confirm-close" type="button" data-ui-cancel-quit aria-label="关闭">
            <i data-lucide="x" aria-hidden="true"></i>
          </button>
        </header>
        <div class="game-confirm-copy" id="quit-confirm-description">
          <p>确定结束这段读研生活吗？</p>
          <p>确认后将进入<strong>主动退学</strong>结局，可在结局页点击“结算并返回”</p>
        </div>
        <div class="game-confirm-actions">
          <button class="game-confirm-button" type="button" data-ui-cancel-quit data-quit-initial-focus>继续游戏</button>
          <button class="game-confirm-button is-quit" type="button" data-ui-confirm-quit>确认退学</button>
        </div>
      </section>
    </div>
  `;
}

function renderCenterShell(state: GameState, uiState: PlayRenderUiState = {}): string {
  const blockingEventCount = state.eventQueue.filter((event) => isEventBlocking(state, event)).length;
  const showBlockingShortcut = state.phase === "playing" && blockingEventCount > 0 && !uiState.isReplay && !uiState.replayTransport;
  const researchActionsAvailable = state.phase === "playing" && !isGameplayModuleLocked(state);
  const remainingResearchActions = researchActionsAvailable
    ? Math.max(0, state.actionState.limit - state.actionState.used) : 0;
  const aiResearchActionAvailable = researchActionsAvailable
    && getActiveOperationAllowance(state, "idea").usesAiResearchBonus;
  const aiResearchActionCount = aiResearchActionAvailable ? 1 : 0;
  const submittablePaperCount = getSubmittablePaperCount(state);
  const alphaAvailable = researchActionsAvailable && getActiveOperationAllowance(state, "rest").usesTalentAction;
  const researchActionCount = remainingResearchActions + aiResearchActionCount + Number(alphaAvailable) + submittablePaperCount;
  const researchActionLabel = `行动点 ${remainingResearchActions} · AI行动 ${aiResearchActionCount} 次${alphaAvailable ? " · 燃烧生命α 1 次" : ""} · 可投稿 ${submittablePaperCount} 篇`;
  const relationshipActionCount = getAvailableRelationshipActionCount(state);
  const availablePromotionCount = getAvailablePromotionCount(state);
  const activeEventId = uiState.isEventContentOpen ? (uiState.activeEventId ?? null) : null;
  const activeEventHistoryId = uiState.isEventContentOpen ? (uiState.activeEventHistoryId ?? null) : null;
  const dateDisplayMode = getDateDisplayMode(uiState);
  const openEvent = activeEventId ? getCurrentEvent(state.eventQueue, activeEventId) : null;
  const openHistoryEvent = activeEventHistoryId
    ? state.eventHistory.find((event) => event.id === activeEventHistoryId && !event.stages.some((stage) => stage.talentTrigger)) ?? null
    : null;
  const logPages = buildLogPages(state.log, state.degree, dateDisplayMode, state.totalMonths);
  if (state.phase === "finished") {
    logPages.push({ kind: "ending", monthKey: state.totalMonths, label: "结局", entries: [] });
  }
  const latestLogPageIndex = Math.max(0, logPages.length - 1);
  const currentLogPageIndex = logPages.findIndex((logPage) => logPage.monthKey === state.totalMonths);
  const hasFutureLogEntriesAtInitialMonth = state.totalMonths === 0 && logPages.some((logPage) => (
    logPage.monthKey > state.totalMonths && logPage.entries.length > 0
  ));
  const defaultLogPageIndex = state.phase === "finished" || hasFutureLogEntriesAtInitialMonth
    ? latestLogPageIndex
    : currentLogPageIndex >= 0 ? currentLogPageIndex : latestLogPageIndex;
  const resolvedLogPageIndex = logPages.length === 0
    ? 0
    : Math.min(Math.max(uiState.activeLogPage ?? defaultLogPageIndex, 0), latestLogPageIndex);
  const activeLogPage = logPages[resolvedLogPageIndex] ?? null;
  const activePlayTab = uiState.activePlayTab ?? "events";
  const getTabActiveClass = (tabId: PlayTabId): string => activePlayTab === tabId ? " active" : "";
  const getTabAriaPressed = (tabId: PlayTabId): string => activePlayTab === tabId ? "true" : "false";
  const getTabPanelHidden = (tabId: PlayTabId): string => activePlayTab === tabId ? "" : " hidden";
  const lockedModule = isGameplayModuleLocked(state)
    ? '<div class="section-empty play-module-lock-state">入学后开放</div>'
    : null;

  const renderTabBadge = (count: number, tone: "blocking" | "available", label: string): string => (
    count > 0
      ? `<span class="center-tab-badge is-${tone}" aria-label="${escapeHtml(label)}">${count}</span>`
      : ""
  );
  const shopUpgradeBadge = uiState.showShopUpgradeNotice
    ? '<span class="center-tab-badge is-available shop-upgrade-badge" aria-label="商店内有提升">↑</span>'
    : "";
  return `
    <section class="play-center-column game-main-area">
      <div class="center-shell" id="center-shell">
        <div class="center-main-tabs" id="center-main-tabs">
          <button class="center-tab-btn${getTabActiveClass("events")}" type="button" aria-pressed="${getTabAriaPressed("events")}" data-ui-play-tab="events" data-tooltip="查看事件、待办和游戏日志">
            <span class="center-tab-icon" aria-hidden="true"><i data-lucide="bell"></i></span>
            <span>事件</span>
          </button>
          <button class="center-tab-btn${getTabActiveClass("workstation")}" type="button" aria-pressed="${getTabAriaPressed("workstation")}" data-ui-play-tab="workstation" data-tooltip="管理论文、科研操作和投稿"><span class="center-tab-icon" aria-hidden="true"><i data-lucide="microscope"></i></span><span>科研</span>${renderTabBadge(researchActionCount, "available", researchActionLabel)}</button>
          <button class="center-tab-btn${getTabActiveClass("relationship")}" type="button" aria-pressed="${getTabAriaPressed("relationship")}" data-ui-play-tab="relationship" data-tooltip="查看导师、同学和恋人"><span class="center-tab-icon" aria-hidden="true"><i data-lucide="users-round"></i></span><span>人际</span>${renderTabBadge(relationshipActionCount, "available", `${relationshipActionCount} 个可用操作`)}</button>
          <button class="center-tab-btn${getTabActiveClass("shop")}" type="button" aria-pressed="${getTabAriaPressed("shop")}" data-ui-play-tab="shop" data-tooltip="购买装备、咖啡和 AI"><span class="center-tab-icon" aria-hidden="true"><i data-lucide="shopping-cart"></i></span><span>商店</span>${shopUpgradeBadge}</button>
          <button class="center-tab-btn${getTabActiveClass("research")}" type="button" aria-pressed="${getTabAriaPressed("research")}" data-ui-play-tab="research" data-tooltip="查看论文成果、引用和宣传"><span class="center-tab-icon" aria-hidden="true"><i data-lucide="trophy"></i></span><span>成果</span>${renderTabBadge(availablePromotionCount, "available", `${availablePromotionCount} 个可推广操作`)}</button>
          <button class="center-tab-btn${getTabActiveClass("talent")}" type="button" aria-pressed="${getTabAriaPressed("talent")}" data-ui-play-tab="talent" data-tooltip="查看角色、关系、装备和成长"><span class="center-tab-icon" aria-hidden="true"><i data-lucide="sprout"></i></span><span>天赋</span></button>
          <button class="center-tab-btn${getTabActiveClass("settings")}" type="button" aria-pressed="${getTabAriaPressed("settings")}" data-ui-play-tab="settings" data-tooltip="调整游戏设置"><span class="center-tab-icon" aria-hidden="true"><i data-lucide="settings"></i></span><span>设置</span></button>
          ${showBlockingShortcut ? '<div class="center-month-gate">' : ""}
          <button
            class="center-tab-btn center-tab-btn-next"
            type="button"
            data-action="next-month"
            ${state.phase === "finished" ? 'disabled aria-disabled="true" title="本轮已结束，可继续查看各栏目"' : blockingEventCount > 0 ? 'disabled aria-disabled="true" title="请先处理本月事件"' : ""}
          >
            ${showBlockingShortcut ? '<i data-lucide="lock" aria-hidden="true"></i>' : ""}
            <span class="center-tab-next-label">下一月</span>
            <span class="center-tab-next-arrow" aria-hidden="true">→</span>
          </button>
          ${showBlockingShortcut ? `
            <button type="button" class="month-blocker-link" data-ui-locate-blocking
              aria-label="先办 ${blockingEventCount} 件，定位本月必须处理的事件">先办 ${blockingEventCount} 件</button>
          </div>` : ""}
        </div>

        <div class="center-main-panels" id="center-main-panels">
          <section class="center-main-panel${getTabActiveClass("events")}" data-tab-panel="events"${getTabPanelHidden("events")}>
            <div class="event-panel${openEvent || openHistoryEvent ? " showing-content" : ""}" id="event-panel">
              ${renderEventLogSection(
                state,
                activeLogPage,
                resolvedLogPageIndex,
                state.eventHistory,
                logPages,
                uiState.isSanChartOpen === true,
                openEvent || openHistoryEvent
                  ? renderEventContentBox(openEvent, openHistoryEvent, uiState.activeEventHistoryIndex ?? null, state.debugEventReplayEnabled === true, state, uiState.activeRewinderAct)
                  : activeLogPage?.kind === "ending"
                    ? uiState.isEndingContentOpen === false ? renderEndingLog(state) : renderEndingScreen(state, uiState.roleExperienceAward, uiState.saveStatus)
                    : "",
              )}
            </div>
          </section>

          <section class="center-main-panel${getTabActiveClass("workstation")}" data-tab-panel="workstation"${getTabPanelHidden("workstation")}>
            ${lockedModule ?? renderEnhancedWorkstationSection(state)}
          </section>

          <section class="center-main-panel${getTabActiveClass("relationship")}" data-tab-panel="relationship"${getTabPanelHidden("relationship")}>
            ${lockedModule ?? renderRelationshipSection(state, uiState)}
          </section>

          <section class="center-main-panel${getTabActiveClass("shop")}" data-tab-panel="shop"${getTabPanelHidden("shop")}>
            ${lockedModule ?? renderInteractiveShopSection(
              state,
              uiState.activeShopTab,
              uiState.selectedChairUpgradeId,
              uiState.selectedCoffeeUpgradeId,
              uiState.shopUpgradeNoticeTabs,
            )}
          </section>

          <section class="center-main-panel${getTabActiveClass("research")}" data-tab-panel="research"${getTabPanelHidden("research")}>
            ${lockedModule ?? renderResearchSection(state, uiState)}
          </section>

          <section class="center-main-panel${getTabActiveClass("talent")}" data-tab-panel="talent"${getTabPanelHidden("talent")}>
            ${lockedModule ?? renderTalentSection(state, uiState.activeTalentTab, uiState.advisorSalaryStartIndex, uiState.labInheritancePage, uiState.loverRewardPage, uiState.internshipPage, uiState.gameGrowthPage, uiState.talentTreeSelectedNodeByPage?.[0] ?? 0, uiState.roleLevel ?? 0, state.roleTalents?.levels ?? {}, uiState.captainTagRoleProgress)}
          </section>

          <section class="center-main-panel${getTabActiveClass("settings")}" data-tab-panel="settings"${getTabPanelHidden("settings")}>
            ${renderSettingsSection(state, uiState)}
          </section>
        </div>
      </div>
    </section>
  `;
}

function sortTodoPreviewItems(items: TodoPreviewItem[]): TodoPreviewItem[] {
  return [...items].sort((left, right) => {
    if (left.monthsLater !== right.monthsLater) {
      return left.monthsLater - right.monthsLater;
    }
    return left.sortOrder - right.sortOrder;
  });
}

function renderTodoPreviewRow(item: TodoPreviewItem): string {
  return `
    <article class="todo-item todo-preview-item todo-preview-future">
      <div class="todo-preview-name"><strong class="todo-title">${escapeHtml(item.title)}</strong></div>
      <div class="event-row-status">
        <span class="todo-deadline" data-deadline="future">${escapeHtml(item.timeText).replace(" 发生", '<span class="event-deadline-context"> 发生</span>')}</span>
      </div>
    </article>
  `;
}

type PendingAgendaItem =
  | { kind: "pending"; event: GameState["eventQueue"][number] }
  | { kind: "future"; preview: TodoPreviewItem };

type PendingAgendaPage = {
  items: PendingAgendaItem[];
  pageIndex: number;
  pageCount: number;
  reviewTitles: Map<string, string>;
};

function sortedAgendaEvents(state: GameState) {
  return getSortedEventQueue(state.eventQueue)
    .map((event) => ({ kind: "pending" as const, event, linear: isLinearEvent(state, event) }))
    .sort((left, right) => getEventQueuePriority(left.event) - getEventQueuePriority(right.event)
      || left.event.deadlineMonths - right.event.deadlineMonths || Number(left.linear) - Number(right.linear));
}

export function getFirstBlockingTodo(state: GameState): { eventId: string; page: number } | null {
  if (state.phase !== "playing") return null;
  const pending = sortedAgendaEvents(state);
  const index = pending.findIndex(({ event }) => isEventBlocking(state, event));
  return index < 0 ? null : { eventId: pending[index]!.event.id, page: Math.floor(index / PENDING_PAGE_SIZE) };
}

function buildPendingAgendaPage(state: GameState, requestedPageIndex = 0): PendingAgendaPage {
  const pendingItems = sortedAgendaEvents(state);
  const reviewTitles = getAgendaReviewTitles(state);
  const futureItems: PendingAgendaItem[] = sortTodoPreviewItems(buildFutureTodoPreviewItems(state, reviewTitles))
    .map((preview) => ({ kind: "future" as const, preview }));
  const allItems = [...pendingItems, ...futureItems];
  const pageCount = Math.max(1, Math.ceil(allItems.length / PENDING_PAGE_SIZE));
  const pageIndex = Math.max(0, Math.min(Math.floor(requestedPageIndex), pageCount - 1));

  return {
    items: allItems.slice(pageIndex * PENDING_PAGE_SIZE, (pageIndex + 1) * PENDING_PAGE_SIZE),
    pageIndex,
    pageCount,
    reviewTitles,
  };
}

function renderPendingAgendaList(state: GameState, page: PendingAgendaPage, activeEventId?: string | null): string {
  if (page.items.length === 0) {
    return `<div class="todo-empty">暂无待办事件</div>`;
  }

  return `
    <div class="new-todo-list">
      <div class="todo-group">${page.items.map((item) => {
        if (item.kind !== "pending") return renderTodoPreviewRow(item.preview);
        const automatic = canAutoResolveLinearEvent(state, item.event);
        const active = item.event.id === activeEventId;
        const title = page.reviewTitles.get(item.event.chainId) ?? getEventRootTitle(item.event.title);
        const subject = item.event.paperReviewPresentation?.paperTitle;
        const label = [title, subject, automatic ? "下一月自动处理" : ""].filter(Boolean).join("，");
        return `
          <article class="pending-event-row">
            <button class="event-card${automatic ? " is-auto" : ""}${active ? " is-active" : ""}" type="button" data-ui-open-event-id="${escapeHtml(item.event.id)}" aria-describedby="agenda-status-${escapeHtml(item.event.id)}" aria-label="${escapeHtml(label)}"${active ? ' aria-current="true"' : ""}${automatic ? ' title="下一月自动处理"' : ""}>
              <span class="event-title">${escapeHtml(title)}</span>
              ${automatic ? '<span class="event-auto-indicator" aria-hidden="true"><i data-lucide="fast-forward"></i></span>' : ""}
            </button>
            <div class="event-row-status" id="agenda-status-${escapeHtml(item.event.id)}">
              <span class="event-ddl-badge" data-deadline="${getEventDeadlineTone(state, item.event)}"><span class="event-deadline-context">期限 </span>${item.event.deadlineMonths > 0 ? `${renderAnimatedNumber(`event:${item.event.id}:agenda:deadline-months`, item.event.deadlineMonths)}月后` : renderAnimatedNumber(`event:${item.event.id}:agenda:deadline-months`, item.event.deadlineMonths, "本月")}</span>
            </div>
          </article>
        `;
      }).join("")}</div>
    </div>
  `;
}

function getLogPageLabel(
  totalMonths: number,
  degree: GameState["degree"],
  dateDisplayMode: DateDisplayMode,
): string {
  if (totalMonths <= 0) {
    return "入学前";
  }
  const calendar = getCalendarForTotalMonths(totalMonths, degree);
  return formatGameDate(calendar.year, calendar.month, dateDisplayMode);
}

const MONTH_ADVANCE_LOG_TITLE_PATTERN = /^\u8FDB\u5165\u7B2C\s*\d+\s*\u5E74\s*\d+\s*\u6708[\u3002.]?$/u;

function isEmptyMonthAdvanceLog(text: string): boolean {
  const parsed = splitLogEntryText(text);
  return MONTH_ADVANCE_LOG_TITLE_PATTERN.test(parsed.title) && parsed.result.length === 0;
}

function buildLogPages(
  logEntries: GameLogEntry[],
  degree: GameState["degree"],
  dateDisplayMode: DateDisplayMode,
  currentTotalMonths = 0,
): LogPage[] {
  const visibleEntries = logEntries.filter((entry) => (
    !isTransientUiHintLog(entry.text) && !isEmptyMonthAdvanceLog(entry.text) && !isEndingSystemLog(entry.text)
    && !/^(?:测试|调试)/u.test(entry.text.trim())
    && !/^(?:科研：在论文槽\s*\d+\s*开启|丢弃论文：|论文时效：)/u.test(entry.text.trim())
  ));

  const pageMap = new Map<number, LogPage>();
  for (const entry of [...visibleEntries].reverse()) {
    const monthKey = Math.max(0, entry.month);
    const existing = pageMap.get(monthKey);
    if (existing) {
      existing.entries.push(entry);
    } else {
      pageMap.set(monthKey, {
        monthKey,
        label: getLogPageLabel(monthKey, degree, dateDisplayMode),
        entries: [entry],
      });
    }
  }

  const highestLoggedMonth = [...pageMap.keys()].reduce((highest, monthKey) => Math.max(highest, monthKey), 0);
  const highestMonth = Math.max(0, currentTotalMonths, highestLoggedMonth);
  for (let monthKey = 0; monthKey <= highestMonth; monthKey += 1) {
    if (!pageMap.has(monthKey)) {
      pageMap.set(monthKey, {
        monthKey,
        label: getLogPageLabel(monthKey, degree, dateDisplayMode),
        entries: [],
      });
    }
  }

  return [...pageMap.values()].sort((left, right) => left.monthKey - right.monthKey);
}

function getLogEntryClassName(text: string): string {
  const normalized = text.trim();
  const isAcademicYear = /^第 \d+ 学年 · 九月开学：/u.test(normalized);
  const isAchievement = /^(?:成就|角色解锁|通关|Nature(?:论文)?)\s*[：:]/u.test(normalized);
  const isNegative = !isAcademicYear && /(?:拒稿|拒绝|失败|落选|不足|无法|不能|未能|未达到|暂停|SAN -\d|金币 -\d|好感 -\d|社交 -\d)/u.test(normalized);
  const isSystem = isAcademicYear || /^(?:进入第|正式入学|月初结算|系统|论文时效|测试)/u.test(normalized);
  return [
    "log-entry",
    isAchievement ? "achievement" : "",
    isNegative ? "is-negative" : "",
    isSystem ? "is-system" : "",
  ].filter(Boolean).join(" ");
}

const LOG_VALUE_CHANGE_PATTERN = /(?:(?:SAN\s*(?:值|上限)?)|金币|导师好感(?:度)?|好感(?:度)?|默契(?:度)?|亲密(?:度)?|亲和度|社交(?:能力)?|科研(?:能力|积累|经费|上限|分)?|生病概率|每月实验次数|参加次数|(?:论文)?(?:idea|实验|写作)协作|(?:横向|纵向|协作)进度|idea|实验|写作|引用)\s*[+＋\-−]\s*\d+(?:\.\d+)?%?/giu;

function renderLogLineHtml(text: string): string {
  let cursor = 0;
  let html = "";

  for (const match of text.matchAll(LOG_VALUE_CHANGE_PATTERN)) {
    const index = match.index;
    if (index === undefined) continue;
    html += escapeHtml(text.slice(cursor, index));
    const valueChange = match[0];
    const tone = /[\-−]/u.test(valueChange) ? "is-negative" : "is-positive";
    html += `<span class="log-value-change ${tone}">${escapeHtml(valueChange)}</span>`;
    cursor = index + valueChange.length;
  }

  return html + escapeHtml(text.slice(cursor));
}

function renderLogResultHtml(text: string): string {
  const lines = text.split(/\r?\n|[｜；]/u).map((line) => line.trim()).filter(Boolean);
  if (lines.length <= 1) {
    return renderLogLineHtml(lines[0] ?? "");
  }
  return lines
    .map((line) => `<span class="log-result-line">${renderLogLineHtml(line)}</span>`)
    .join('<span class="log-result-divider" aria-hidden="true">|</span>');
}

function splitLogEntryText(text: string): { title: string; result: string } {
  const separatorIndex = text.indexOf("：");
  const firstLineBreak = text.search(/\r?\n/u);
  if (separatorIndex < 0 && firstLineBreak < 0) {
    return { title: text, result: "" };
  }
  if (separatorIndex < 0 || (firstLineBreak >= 0 && firstLineBreak < separatorIndex)) {
    return {
      title: text.slice(0, firstLineBreak).trim(),
      result: text.slice(firstLineBreak + (text[firstLineBreak] === "\r" ? 2 : 1)).trim(),
    };
  }
  return {
    title: text.slice(0, separatorIndex).trim(),
    result: text.slice(separatorIndex + 1).trim(),
  };
}

const GENERIC_EVENT_CHOICE_LABELS = new Set([
  "继续",
  "确定",
  "确认",
  "完成",
  "知道了",
  "准备报到",
]);

function getEventLogPresentation(
  entry: GameLogEntry,
  eventHistory: readonly GameState["eventHistory"][number][],
): { title: string; result: string } {
  const parsed = splitLogEntryText(entry.text);
  const monthAdvancePresentation = MONTH_ADVANCE_LOG_TITLE_PATTERN.test(parsed.title)
    ? {
      title: parsed.result ? "\u6708\u521D\u7ED3\u7B97" : parsed.title,
      result: parsed.result,
    }
    : parsed;
  if (!entry.eventHistoryId) return monthAdvancePresentation;
  const record = eventHistory.find((event) => event.id === entry.eventHistoryId);
  if (!record) return monthAdvancePresentation;
  const talentTrigger = getTalentTriggerDisplay(record, eventHistory);
  if (talentTrigger) {
    return {
      title: parsed.title,
      result: [talentTrigger.recipient, talentTrigger.reason, ...talentTrigger.effects, ...(talentTrigger.details ?? [])].filter(Boolean).join("；"),
    };
  }

  const selectedChoices = record.stages.flatMap((stage) => {
    const selected = stage.choices.find((choice) => choice.id === stage.selectedChoiceId);
    return selected ? [{ label: normalizeGameDisplayText(selected.label), optionCount: stage.choices.length }] : [];
  });
  const decisionChoices = selectedChoices.filter((choice) => choice.optionCount > 1);
  const visibleChoices = (decisionChoices.length > 0
    ? decisionChoices
    : selectedChoices.filter((choice) => !GENERIC_EVENT_CHOICE_LABELS.has(choice.label)))
    .map((choice) => choice.label)
    .filter((label, index, labels) => labels.indexOf(label) === index);
  let result = monthAdvancePresentation.result;
  for (const choice of [...visibleChoices].reverse()) {
    const prefix = `${choice}：`;
    if (result.startsWith(prefix)) {
      result = result.slice(prefix.length).trim();
      break;
    }
  }
  return {
    title: visibleChoices.length > 0
      ? `${monthAdvancePresentation.title}：${visibleChoices.join(" · ")}`
      : monthAdvancePresentation.title,
    result,
  };
}

function renderLogList(
  page: LogPage | null,
  eventHistory: readonly GameState["eventHistory"][number][],
  roleId?: GameState["selectedRoleId"],
): string {
  if (!page || page.entries.length === 0) {
    return `<div class="no-logs">暂无日志</div>`;
  }

  return [...page.entries]
    .reverse()
    .map((entry) => {
      const { title, result } = getEventLogPresentation(entry, eventHistory);
      const record = eventHistory.find((event) => event.id === entry.eventHistoryId);
      const canReplay = Boolean(entry.eventHistoryId) && !record?.stages.some((stage) => stage.talentTrigger);
      const eventHistoryAttributes = canReplay && entry.eventHistoryId
        ? ` data-ui-open-event-history-id="${escapeHtml(entry.eventHistoryId)}" aria-label="回看${escapeHtml(normalizeGameDisplayText(title))}"`
        : "";
      const entryTag = canReplay ? "button" : "div";
      const entryTypeAttributes = canReplay ? ' type="button"' : "";
      return `
        <${entryTag} class="${getLogEntryClassName(entry.text)}${canReplay ? " event-history-log-entry" : ""}"${entryTypeAttributes}${eventHistoryAttributes}>
          <div class="event"><span class="log-entry-title${result ? "" : " log-entry-title-only"}">${escapeHtml(normalizeGameDisplayText(title))}</span></div>
          ${result ? `<div class="result">${renderLogResultHtml(formatEventRecoveryDisplay(result, roleId))}</div>` : ""}
        </${entryTag}>
      `;
    })
    .join("");
}

function renderSanChart(
  logPages: readonly LogPage[],
  pageIndex: number,
  sanByMonth: ReadonlyMap<number, { san: number; sanCap: number }>,
  domainMin: number,
  domainMax: number,
): string {
  const months = logPages.map((page, index) => ({ ...page, index })).filter((page) => page.kind !== "ending");
  const chartWidth = 1000;
  const chartHeight = 218;
  const x = (index: number): number => 48 + index / Math.max(1, months.length - 1) * 920;
  const y = (san: number): number => 24 + (domainMax - san) / (domainMax - domainMin) * 140;
  const getTicks = (maxLabels: number): Set<number> => {
    const lastIndex = months.length - 1;
    if (lastIndex < 0) return new Set();
    const step = [1, 2, 3, 4, 6, 12, 24, 36, 48, 72]
      .find((candidate) => Math.ceil(lastIndex / candidate) + 1 <= maxLabels)
      ?? Math.ceil(lastIndex / (maxLabels - 1));
    const ticks = Array.from({ length: Math.floor(lastIndex / step) + 1 }, (_, index) => index * step);
    if (ticks.at(-1) !== lastIndex) {
      if (lastIndex - ticks[ticks.length - 1] < step / 2) ticks.pop();
      ticks.push(lastIndex);
    }
    return new Set(ticks);
  };
  const wideTicks = getTicks(7);
  const narrowTicks = getTicks(4);
  const selected = logPages[pageIndex];
  const selectedSan = selected ? sanByMonth.get(selected.monthKey) : undefined;
  let previousMonth: number | null = null;
  const path = months.map((month, index) => {
    const point = sanByMonth.get(month.monthKey);
    if (!point) {
      previousMonth = null;
      return "";
    }
    const command = previousMonth === month.monthKey - 1 ? "L" : "M";
    previousMonth = month.monthKey;
    return `${command}${x(index).toFixed(1)} ${y(point.san).toFixed(1)}`;
  }).join(" ");
  return `
    <div class="san-chart-panel" id="san-chart-panel" aria-label="SAN月度走势">
      <div class="san-chart-heading"><strong>SAN走势</strong><span>${escapeHtml(selected?.label ?? "本月")} · ${selectedSan ? `${formatAttribute(selectedSan.san)}/${formatAttribute(selectedSan.sanCap)}` : "暂无记录"}</span></div>
      <div class="san-chart-scroll">
        <div class="san-chart-plot" style="--san-chart-hit-width:${(92 / Math.max(1, months.length - 1)).toFixed(3)}%;--san-chart-dot-size:${months.length > 48 ? 5 : months.length > 24 ? 7 : 10}px">
          <svg class="san-chart-svg" viewBox="0 0 ${chartWidth} ${chartHeight}" preserveAspectRatio="none" aria-hidden="true">
            <line class="san-chart-gridline" x1="48" y1="24" x2="968" y2="24" />
            <line class="san-chart-gridline" x1="48" y1="94" x2="968" y2="94" />
            <line class="san-chart-gridline" x1="48" y1="164" x2="968" y2="164" />
            <path class="san-chart-line" d="${path.trim()}" />
            ${months.map((_, index) => wideTicks.has(index) || narrowTicks.has(index)
              ? `<line class="san-chart-tick${wideTicks.has(index) ? " is-wide-tick" : ""}${narrowTicks.has(index) ? " is-narrow-tick" : ""}" x1="${x(index).toFixed(1)}" y1="175" x2="${x(index).toFixed(1)}" y2="182" />`
              : "").join("")}
          </svg>
          <span class="san-chart-axis is-max">${formatAttribute(domainMax)}</span>
          <span class="san-chart-axis is-min">${formatAttribute(domainMin)}</span>
          ${months.map((month, index) => {
            const point = sanByMonth.get(month.monthKey);
            const left = (x(index) / chartWidth * 100).toFixed(3);
            const label = escapeHtml(month.label);
            return `
              ${point ? `<button class="san-chart-point${month.index === pageIndex ? " is-current" : ""}" type="button" data-ui-log-page-index="${month.index}" title="${label} · SAN ${formatAttributeDetail(point.san)}/${formatAttributeDetail(point.sanCap)}" aria-label="查看${label}日志，SAN ${formatAttributeDetail(point.san)}/${formatAttributeDetail(point.sanCap)}" style="left:${left}%;top:${(y(point.san) / chartHeight * 100).toFixed(3)}%"></button>` : ""}
              ${wideTicks.has(index) || narrowTicks.has(index) ? `<span class="san-chart-month${wideTicks.has(index) ? " is-wide-tick" : ""}${narrowTicks.has(index) ? " is-narrow-tick" : ""}${index === 0 ? " is-first" : ""}${index === months.length - 1 ? " is-last" : ""}" style="left:${left}%">${label}</span>` : ""}`;
          }).join("")}
        </div>
      </div>
    </div>`;
}

function renderEventLogSection(
  state: GameState,
  page: LogPage | null,
  pageIndex: number,
  eventHistory: readonly GameState["eventHistory"][number][],
  logPages: readonly LogPage[],
  isSanChartOpen = false,
  eventContentHtml = "",
): string {
  const sanTimeline = getSanTimeline(state);
  const sanByMonth = new Map<number, (typeof sanTimeline)[number]>();
  let recordedIndex = 0;
  let lastRecorded = sanTimeline[0]!;
  // Debug time jumps skip monthly settlement, so carry the last known SAN across display-only gaps.
  for (const timelinePage of logPages) {
    if (timelinePage.kind === "ending") continue;
    while (recordedIndex < sanTimeline.length && sanTimeline[recordedIndex]!.totalMonths <= timelinePage.monthKey) {
      lastRecorded = sanTimeline[recordedIndex++]!;
    }
    sanByMonth.set(timelinePage.monthKey, { ...lastRecorded, totalMonths: timelinePage.monthKey });
  }
  const domainMin = Math.min(0, ...sanTimeline.map((entry) => entry.san));
  const domainMax = Math.max(20, ...sanTimeline.flatMap((entry) => [entry.san, entry.sanCap]));
  const observedMin = Math.min(...sanTimeline.map((entry) => entry.san));
  const observedMax = Math.max(...sanTimeline.map((entry) => entry.san));
  const compactRange = Math.max(8, observedMax - observedMin + 4);
  const compactMax = (observedMax + observedMin + compactRange) / 2;
  const compactY = (san: number): number => 7 + (compactMax - san) / compactRange * 20;
  return `
    <div class="event-log-panel log-panel" id="event-log-panel" data-log-page-index="${pageIndex}" data-log-page-count="${logPages.length}">
      <div class="event-timeline-shell">
      <div class="event-timeline-track" role="list" aria-label="日志月份与SAN走势时间轴">
        ${(logPages.length > 0 ? logPages : [{ monthKey: 0, label: page?.label ?? "暂无日志", entries: [] } satisfies LogPage]).map((timelinePage, index) => {
          const isCurrent = index === pageIndex;
          const firstEntry = timelinePage.entries[0];
          const markerTitle = firstEntry ? getEventLogPresentation(firstEntry, eventHistory).title : "暂无记录";
          const sanPoint = timelinePage.kind === "ending" ? undefined : sanByMonth.get(timelinePage.monthKey);
          const nextPage = logPages[index + 1];
          const nextPoint = nextPage?.kind === "ending" ? undefined : sanByMonth.get(nextPage?.monthKey ?? -1);
          const segment = sanPoint && nextPoint && nextPage?.monthKey === timelinePage.monthKey + 1
            ? `<svg class="event-timeline-san-segment" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${compactY(sanPoint.san).toFixed(1)} L100 ${compactY(nextPoint.san).toFixed(1)}" /></svg>` : "";
          return `
            <button
              class="event-timeline-marker${isCurrent ? " is-current" : ""}"
              type="button"
              role="listitem"
              data-ui-log-page-index="${index}"
              ${timelinePage.kind === "ending" ? 'data-ui-ending-page aria-label="结局"' : `aria-label="${escapeHtml(`${timelinePage.label}：${markerTitle}${sanPoint ? `；SAN ${formatAttributeDetail(sanPoint.san)}/${formatAttributeDetail(sanPoint.sanCap)}` : ""}`)}"`}
              aria-pressed="${isCurrent ? "true" : "false"}"
              >
                ${segment}
                <span class="event-timeline-node" style="--san-shift:${sanPoint ? (compactY(sanPoint.san) - 7).toFixed(1) : 0}px" aria-hidden="true"></span>
                <span class="event-timeline-marker-label">${escapeHtml(timelinePage.label)}</span>
              </button>
          `;
        }).join("")}
      </div>
      <button class="event-san-chart-toggle${isSanChartOpen ? " is-active" : ""}" type="button" data-ui-san-chart-toggle aria-expanded="${isSanChartOpen}" title="${isSanChartOpen ? "收起" : "展开"}SAN走势" aria-label="${isSanChartOpen ? "收起" : "展开"}SAN走势"><i data-lucide="chart-no-axes-combined" aria-hidden="true"></i><span>SAN</span></button>
      ${isSanChartOpen ? renderSanChart(logPages, pageIndex, sanByMonth, domainMin, domainMax) : ""}
      </div>
      ${eventContentHtml}
      ${page?.kind === "ending" ? "" : `<div class="log-content event-log-content" id="log-content">
        ${renderLogList(page, eventHistory, state.selectedRoleId)}
      </div>`}
    </div>
  `;
}


function renderRightRail(state: GameState, uiState: PlayRenderUiState = {}): string {
  const dateDisplayMode = getDateDisplayMode(uiState);
  const preEnrollment = isPreEnrollmentState(state);
  const pendingEvents = getSortedEventQueue(state.eventQueue);
  const pendingBlockingCount = pendingEvents.filter((event) => isEventBlocking(state, event)).length;
  const pendingPage = buildPendingAgendaPage(state, uiState.activePendingPage ?? 0);
  const atFirstPendingPage = pendingPage.pageIndex <= 0;
  const atLastPendingPage = pendingPage.pageIndex >= pendingPage.pageCount - 1;
  const seasonLabel = getSeasonLabel(state);
  const blockLinearEvents = state.blockLinearEvents !== false;
  const skipBranchEventIntro = state.skipBranchEventIntro === true;
  const eventBlockingHint = `跳过无分支事件 · ${blockLinearEvents ? "未开启" : "已开启"}\n到期自动处理，危险事件仍需确认`;
  const eventIntroHint = `跳过有分支事件第一幕 · ${skipBranchEventIntro ? "已开启" : "未开启"}\n打开直接进入选择，第一幕仍可回看`;

  return `
    <aside class="play-right-rail new-right-container" id="new-right-container">
      <div class="new-time-panel" id="new-time-panel">
        <div class="new-time-row">
          ${preEnrollment
            ? '<span class="new-time-item new-time-enrollment" id="new-time-month">入学前</span>'
            : `
              <span class="new-time-item" id="new-time-year">${getYearText(state, dateDisplayMode)}</span>
              <span class="new-time-item" id="new-time-month">${getMonthText(state, dateDisplayMode)}</span>
              <button
                class="new-time-display-toggle"
                data-card-icon-action
                type="button"
                data-action="set-date-display-mode"
                data-date-display-mode="${dateDisplayMode === "academic" ? "calendar" : "academic"}"
                aria-label="切换为${dateDisplayMode === "academic" ? "公历日期" : "学年月份"}"
                title="切换为${dateDisplayMode === "academic" ? "公历日期" : "学年月份"}"
              ><i data-lucide="refresh-cw" aria-hidden="true"></i></button>
              ${seasonLabel ? `<span class="new-time-item new-time-season play-tooltip" id="new-time-season" tabindex="0" aria-label="${escapeHtml(getSeasonEffectText(state))}" data-tooltip="${escapeHtml(getSeasonEffectText(state))}">${seasonLabel}</span>` : ""}
            `}
          ${uiState.isReplay || uiState.replayTransport ? "" : renderPlayHelpInlineToggle(uiState)}
          ${preEnrollment ? "" : `<span class="new-time-item new-time-remaining" id="new-time-remaining">${getRemainingMonthsText(state)}</span>`}
        </div>
        <div
          class="new-calendar-section new-pending-event-section"
          data-pending-page-index="${pendingPage.pageIndex}"
          data-pending-page-count="${pendingPage.pageCount}"
        >
          <div class="new-calendar-header">
            <span class="new-calendar-title">
              <span class="new-calendar-title-icon" aria-hidden="true">🔔</span>
              <span>待办事件</span>
              ${pendingEvents.length > 0
                ? `<span class="center-tab-badge is-${pendingBlockingCount > 0 ? "blocking" : "available"}" aria-label="${pendingEvents.length} 个待办事件">${pendingEvents.length}</span>`
                : ""}
            </span>
            <div class="todo-nav-btns" aria-label="待办事件操作">
              <button
                class="pending-event-blocking-toggle"
                data-card-tooltip
                data-card-icon-action
                type="button"
                data-action="set-linear-event-blocking"
                data-ui-event-blocking="linear"
                data-block-linear-events="${!blockLinearEvents}"
                aria-label="跳过无分支事件"
                aria-pressed="${!blockLinearEvents}"
                data-tooltip="${eventBlockingHint}"
              ><i data-lucide="fast-forward" aria-hidden="true"></i><span class="event-toggle-check" aria-hidden="true">✓</span></button>
              <button
                class="pending-event-blocking-toggle"
                data-card-tooltip
                data-card-icon-action
                type="button"
                data-action="set-event-intro-skipping"
                data-skip-branch-event-intro="${!skipBranchEventIntro}"
                aria-label="跳过有分支事件第一幕"
                aria-pressed="${skipBranchEventIntro}"
                data-tooltip="${eventIntroHint}"
              ><i data-lucide="git-fork" aria-hidden="true"></i><span class="event-toggle-check" aria-hidden="true">✓</span></button>
              <nav class="compact-pagination" aria-label="待办事件分页">
              <button class="todo-nav-btn pager-arrow" id="pending-nav-prev" type="button" data-ui-pending-nav="prev" aria-label="上一页" ${atFirstPendingPage ? "disabled" : ""}><i data-lucide="chevron-left" aria-hidden="true"></i></button>
              <span class="pagination-count" aria-live="polite" aria-atomic="true">${pendingPage.pageIndex + 1}/${pendingPage.pageCount}</span>
              <button class="todo-nav-btn pager-arrow" id="pending-nav-next" type="button" data-ui-pending-nav="next" aria-label="下一页" ${atLastPendingPage ? "disabled" : ""}><i data-lucide="chevron-right" aria-hidden="true"></i></button>
              </nav>
            </div>
          </div>
          <div class="new-calendar-content new-pending-event-content event-queue" id="pending-event-list">
            ${renderPendingAgendaList(state, pendingPage, uiState.isEventContentOpen ? uiState.activeEventId : null)}
          </div>
        </div>
      </div>
      ${uiState.replayTransport ? renderReplayTransportControls(uiState.replayTransport) : uiState.isReplay ? "" : renderPlayHelpPanel(uiState)}
    </aside>
  `;
}

function renderReplayTransportControls(transport: ReplayTransportUiState): string {
  const atStart = transport.currentStep <= 1;
  const atEnd = transport.currentStep >= transport.totalSteps;
  return `<div class="replay-inline-controls" aria-label="回放控制" data-replay-inline-controls>
    <div class="replay-inline-heading">
      <button class="replay-inline-icon" type="button" data-replay-library aria-label="返回本地回放" title="返回本地回放"><i data-lucide="arrow-left" aria-hidden="true"></i></button>
      <span class="replay-inline-title"><strong>${escapeHtml(transport.roleName)} · 本地回放</strong><small>${escapeHtml(transport.monthLabel)}${transport.busy ? " · 正在定位…" : ""}</small></span>
    </div>
    <div class="replay-inline-actions">
      <button class="replay-inline-icon" type="button" data-replay-step="-1" aria-label="上一步" title="上一步"${atStart || transport.busy ? " disabled" : ""}><i data-lucide="skip-back" aria-hidden="true"></i></button>
      <button class="replay-inline-play" type="button" data-replay-play aria-label="${transport.playing ? "暂停" : "播放"}" title="${transport.playing ? "暂停" : "播放"}"><i data-lucide="${transport.playing ? "pause" : "play"}" aria-hidden="true"></i><span>${transport.playing ? "暂停" : "播放"}</span></button>
      <button class="replay-inline-icon" type="button" data-replay-step="1" aria-label="下一步" title="演示下一步（含点击动画与天赋说明）"${atEnd || transport.busy ? " disabled" : ""}><i data-lucide="skip-forward" aria-hidden="true"></i></button>
      <select class="replay-inline-speed" data-replay-speed aria-label="播放速度" title="播放速度">${[.5, 1, 2, 4, 8].map(value => `<option value="${value}"${value === transport.speed ? " selected" : ""}>${value}×</option>`).join("")}</select>
      <select class="replay-inline-month" data-replay-month aria-label="跳转月份" title="跳转月份">${transport.monthOptions}</select>
      <button class="replay-inline-icon" type="button" data-replay-export aria-label="导出回放" title="导出回放"><i data-lucide="download" aria-hidden="true"></i></button>
    </div>
    <button class="replay-inline-single-step" type="button" data-replay-single-step aria-label="单步" title="暂停自动播放，只推进一条录像操作"${atEnd || transport.busy ? " disabled" : ""}><i data-lucide="step-forward" aria-hidden="true"></i><span>单步</span><small>点一下，走一步</small></button>
    <div class="replay-inline-progress"><input type="range" min="1" max="${transport.totalSteps}" value="${transport.currentStep}" step="1" data-replay-seek aria-label="回放进度"><output>${transport.currentStep} / ${transport.totalSteps} 步</output></div>
  </div>`;
}

export function renderPlayScreen(state: GameState, uiState: PlayRenderUiState = {}): string {
  const showQuitConfirmation = state.phase === "playing" && uiState.isQuitConfirmationOpen;
  const showAcademicArchive = isAcademicArchivePending(state);
  return `
    <main class="play-page" data-phase="${state.phase}" data-scale-mode="fixed">
      <section class="play-stage-shell"${showQuitConfirmation || showAcademicArchive ? " inert" : ""}>
        <div class="play-stage-scale">
          <section class="play-stage">
            <section class="play-workbench">
              <div class="play-workbench-body">
                ${renderLeftRail(state)}
                ${renderCenterShell(state, uiState)}
                ${renderRightRail(state, uiState)}
              </div>
            </section>
          </section>
        </div>
      </section>
      ${uiState.isFeedbackOpen ? renderGameFeedbackOverlay() : ""}
      ${showQuitConfirmation ? renderQuitConfirmationOverlay() : ""}
      ${showAcademicArchive ? renderAcademicArchive(state, uiState.academicArchiveAct, uiState.saveStatus) : ""}
    </main>
  `;
}
