import { withGameRandomPreview } from "./v2-game-random";
import { prepareEventReplay, withEventChoiceRandom } from "./v2-event-replay";
import { usesGameplayRulesFrom } from "./v2-rule-context";
import { hasRandomOutcome } from "./v2-event-choice-random";
import { getEffectiveResearch, getEffectiveSocial } from "./v2-effective-attributes";
import {
  pushLog,
  pushNoOpLog,
} from "./v2-engine-helpers";
import { removeBuffs } from "./v2-buffs";
import {
  removeEventQueueItem,
} from "./v2-event-queue";
import { enqueueResolvedEventFollowUps } from "./v2-engine-event-resolution-followups";
import { getPlayerAttributeCap } from "./v2-player-attributes";
import { getActiveOperationAllowance } from "./v2-ai-shop";
import { getRoleRestSanGain } from "./v2-role-talent-rest";
import { formatEventSanPaymentText } from "./v2-event-player-effects";
import { settleGreedCoinGames } from "./v2-role-talent-greed";
import { applyChoiceEffectsToState } from "./v2-engine-event-resolution-state";
import { createRandomEventById } from "./v2-random-event-router";
import { refreshPaperCompetitionEvent } from "./v2-paper-competition-preview";
import { refreshPaperReviewEvent } from "./v2-publication-system";
import { refreshScholarshipEvent } from "./v2-fixed-events-scholarship";
import { refreshSummerVacationEvent } from "./v2-fixed-events-summer";
import { applyFixedEventResolution } from "./v2-fixed-events";
import { refreshWinterVacationPlan } from "./v2-fixed-events-winter";
import { createPhdDecisionEvent } from "./v2-phd-decision-event";
import { createMentorAssignEvent } from "./v2-fixed-events-mentor-assign";
import { refreshConferenceDecision } from "./v2-conference-events";
import { refreshCcigActivityEvent } from "./v2-fixed-events-ccig-refresh";
import { refreshConferenceActivityEvent } from "./v2-conference-activity-refresh";
import { createConferenceActivityEvent } from "./v2-conference-activity-events";
import { getRoleDefinition } from "./v2-progression";
import { getEventNarrativeNames } from "./v2-event-narrative";
import { refreshTeachersDayEvent } from "./v2-fixed-events-teachers-day-refresh";
import { refreshJournalFeeEvent } from "./v2-journal-fee-events";
import { refreshInternshipInviteEvent, revealInternshipInviteLead, revealInternshipInviteResult } from "./v2-internship-events";
import { refreshJointTrainingEvent, revealJointTrainingResult } from "./v2-joint-training-events";
import { refreshLoverDevelopmentEvent } from "./v2-lover-events";
import { refreshCareerRecruitmentEvent } from "./v2-monthly-career-events";
import { hasScholarshipDisqualification } from "./v2-academic-integrity";
import { createLoverSetAsideChoice, LOVER_OCCUPIED_TEXT } from "./v2-lover-events";
import { hasRecruitLeft } from "./v2-recruitment-eligibility";
import { applyPaperMastery } from "./v2-paper-mastery";
import type {
  DeferredEventStatePatch,
  EventChoice,
  EventQueueItem,
  GameState,
  PendingEvent,
  ResolvedEventStage,
} from "./v2-types";

interface EventResolutionCallbacks {
  evaluateImmediateEndings: (state: GameState) => GameState;
  runPostQueuePipeline: (state: GameState) => GameState;
}

function getPublishedFirstAuthorPaperIds(state: GameState): Set<string> {
  return new Set([...state.papers, ...state.externalPublications]
    .filter((paper) => paper.status === "published"
      && paper.nonFirstAuthor !== true
      && (!paper.leadAuthorId || paper.leadAuthorId === "player"))
    .map((paper) => paper.id));
}

function hasNewPaperMasteryPublication(before: GameState, after: GameState): boolean {
  const previous = getPublishedFirstAuthorPaperIds(before);
  return [...getPublishedFirstAuthorPaperIds(after)].some((id) => !previous.has(id));
}

function buildCompletedEventLog(
  queuedEvent: EventQueueItem,
  history: ResolvedEventStage[],
  resolvedOutcome: string,
): string {
  const firstTitle = history[0]?.title ?? "事件";
  const eventTitle = firstTitle.split("➜", 1)[0]?.trim() || firstTitle.trim();
  const summary = queuedEvent.completionLog?.trim() || resolvedOutcome.trim() || "事件结束。";
  return `${eventTitle}：${summary}`;
}

const DEFERRED_STATE_EXCLUDED_KEYS: ReadonlySet<keyof GameState> = new Set([
  "phase",
  "randomState",
  "ending",
  "log",
  "eventQueue",
  "eventHistory",
  "debugEventReplayEnabled",
]);

function stateValuesMatch(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  // Previews often copy the publication list without changing any paper.
  if (Array.isArray(left) && Array.isArray(right) && left.length === right.length) {
    let i = 0;
    while (i < left.length && left[i] === right[i]) i++;
    if (i === left.length) return true;
  }
  return JSON.stringify(left) === JSON.stringify(right);
}

function isPlainStateRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function createDeferredStatePatch(previous: GameState, current: GameState): DeferredEventStatePatch | undefined {
  const patch: DeferredEventStatePatch = [];
  const collectChanges = (path: string[], previousValue: unknown, currentValue: unknown): void => {
    if (previousValue === currentValue) return;

    if (isPlainStateRecord(previousValue) && isPlainStateRecord(currentValue)) {
      const keys = new Set([...Object.keys(previousValue), ...Object.keys(currentValue)]);
      for (const key of keys) {
        collectChanges([...path, key], previousValue[key], currentValue[key]);
      }
      return;
    }

    if (stateValuesMatch(previousValue, currentValue)) return;
    patch.push({
      path,
      previousValue: structuredClone(previousValue),
      value: structuredClone(currentValue),
    });
  };

  for (const key of Object.keys(current) as Array<keyof GameState>) {
    if (DEFERRED_STATE_EXCLUDED_KEYS.has(key)) continue;
    collectChanges([key], previous[key], current[key]);
  }

  return patch.length > 0 ? patch : undefined;
}

function getDeferredArrayItemKey(value: unknown): string | null {
  if (isPlainStateRecord(value) && typeof value.id === "string") return `id:${value.id}`;
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return `value:${JSON.stringify(value)}`;
  }
  return null;
}

function mergeDeferredArray(previous: unknown[], intended: unknown[], current: unknown[]): unknown[] {
  const previousKeys = previous.map(getDeferredArrayItemKey);
  const intendedKeys = intended.map(getDeferredArrayItemKey);
  const currentKeys = current.map(getDeferredArrayItemKey);
  if ([...previousKeys, ...intendedKeys, ...currentKeys].some((key) => key === null)) {
    return stateValuesMatch(current, previous) ? structuredClone(intended) : current;
  }

  const previousByKey = new Map(previousKeys.map((key, index) => [key!, previous[index]]));
  const intendedByKey = new Map(intendedKeys.map((key, index) => [key!, intended[index]]));
  const next = current.filter((_, index) => {
    const key = currentKeys[index]!;
    return !previousByKey.has(key) || intendedByKey.has(key);
  });

  for (const [key, intendedItem] of intendedByKey) {
    const previousItem = previousByKey.get(key);
    const index = next.findIndex((item) => getDeferredArrayItemKey(item) === key);
    if (previousItem === undefined) {
      if (index < 0) next.push(structuredClone(intendedItem));
      continue;
    }
    if (!stateValuesMatch(previousItem, intendedItem) && index >= 0) {
      next[index] = rebaseDeferredValue(next[index], previousItem, intendedItem);
    }
  }

  return next;
}

function rebaseDeferredValue(currentValue: unknown, previousValue: unknown, intendedValue: unknown): unknown {
  if (stateValuesMatch(previousValue, intendedValue)) return currentValue;
  if (
    typeof currentValue === "number"
    && typeof previousValue === "number"
    && typeof intendedValue === "number"
  ) {
    return currentValue + (intendedValue - previousValue);
  }
  if (Array.isArray(currentValue) && Array.isArray(previousValue) && Array.isArray(intendedValue)) {
    return mergeDeferredArray(previousValue, intendedValue, currentValue);
  }
  if (isPlainStateRecord(currentValue) && isPlainStateRecord(previousValue) && isPlainStateRecord(intendedValue)) {
    const merged = structuredClone(currentValue);
    const keys = new Set([...Object.keys(previousValue), ...Object.keys(intendedValue)]);
    for (const key of keys) {
      merged[key] = rebaseDeferredValue(currentValue[key], previousValue[key], intendedValue[key]);
    }
    return merged;
  }
  return stateValuesMatch(currentValue, previousValue) ? structuredClone(intendedValue) : currentValue;
}

const RELATIONSHIP_COUNT_KEYS = ["seniorCount", "juniorCount", "peerCount"] as const;

function enforceDeferredRelationshipCapacity(
  nextState: GameState,
  patch: DeferredEventStatePatch,
): void {
  const overflow = nextState.relationshipState.occupiedSlots - Math.max(0, nextState.relationshipState.unlockedSlots - 1);
  if (overflow <= 0) return;

  let remaining = overflow;
  for (const key of RELATIONSHIP_COUNT_KEYS) {
    if (remaining <= 0) break;
    const change = patch.find((item) => item.path.join(".") === `relationshipState.${key}`);
    if (!change || typeof change.previousValue !== "number" || typeof change.value !== "number") continue;
    const requested = Math.max(0, change.value - change.previousValue);
    const removed = Math.min(requested, remaining);
    if (removed === 0) continue;
    nextState.relationshipState = {
      ...nextState.relationshipState,
      [key]: Math.max(0, nextState.relationshipState[key] - removed),
      occupiedSlots: nextState.relationshipState.occupiedSlots - removed,
    };
    remaining -= removed;
  }

  if (remaining > 0) {
    nextState.relationshipState = {
      ...nextState.relationshipState,
      occupiedSlots: Math.max(0, nextState.relationshipState.unlockedSlots - 1),
    };
  }

  const fellowPatch = patch.find((item) => item.path.join(".") === "fellowProgressState");
  if (!fellowPatch || !Array.isArray(fellowPatch.previousValue) || !Array.isArray(fellowPatch.value)) return;
  const existingIds = new Set(
    fellowPatch.previousValue
      .filter(isPlainStateRecord)
      .map((profile) => profile.id)
      .filter((id): id is string => typeof id === "string"),
  );
  const addedIds = fellowPatch.value
    .filter(isPlainStateRecord)
    .map((profile) => profile.id)
    .filter((id): id is string => typeof id === "string" && !existingIds.has(id));
  if (addedIds.length === 0) return;
  const retainedCount = Math.max(0, addedIds.length - overflow);
  const retainedIds = new Set(addedIds.slice(0, retainedCount));
  nextState.fellowProgressState = nextState.fellowProgressState.filter((profile) => (
    existingIds.has(profile.id) || !addedIds.includes(profile.id) || retainedIds.has(profile.id)
  ));
}

function applyDeferredStatePatch(state: GameState, patch: DeferredEventStatePatch | undefined): GameState {
  if (!patch) return state;
  const nextState = structuredClone(state);
  for (const change of patch) {
    if (change.path.length === 0) continue;
    let target = nextState as unknown as Record<string, unknown>;
    for (const segment of change.path.slice(0, -1)) {
      const child = target[segment];
      if (!isPlainStateRecord(child)) break;
      target = child;
    }
    const finalSegment = change.path.at(-1);
    if (finalSegment !== undefined) {
      target[finalSegment] = rebaseDeferredValue(target[finalSegment], change.previousValue, change.value);
    }
  }
  nextState.player = {
    ...nextState.player,
    san: Math.min(nextState.sanCap < state.sanCap ? nextState.sanCap : Math.max(nextState.sanCap, state.player.san), nextState.player.san),
    research: Math.min(Math.max(getPlayerAttributeCap(nextState, "research"), state.player.research), nextState.player.research),
    social: Math.min(Math.max(getPlayerAttributeCap(nextState, "social"), state.player.social), nextState.player.social),
    favor: Math.min(Math.max(getPlayerAttributeCap(nextState, "favor"), state.player.favor), nextState.player.favor),
  };
  if (state.selectedRoleId === "special-finite-life") nextState.player.san = Math.min(state.player.san, nextState.player.san);
  enforceDeferredRelationshipCapacity(nextState, patch);
  nextState.phase = state.phase;
  nextState.ending = state.ending;
  nextState.log = state.log;
  nextState.eventQueue = state.eventQueue;
  nextState.eventHistory = state.eventHistory;
  return nextState;
}

export function rebaseGeneratedEventIds<T>(value: T, generatedEventId: string, queuedEventId: string): T {
  if (generatedEventId === queuedEventId) return value;
  if (typeof value === "string") {
    return value.replaceAll(generatedEventId, queuedEventId) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => rebaseGeneratedEventIds(item, generatedEventId, queuedEventId)) as T;
  }
  if (!isPlainStateRecord(value)) return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      rebaseGeneratedEventIds(item, generatedEventId, queuedEventId),
    ]),
  ) as T;
}

function rebuildEventFromCurrentState(
  state: GameState,
  queuedEvent: EventQueueItem,
): EventQueueItem {
  if (queuedEvent.fixedTreePreview && (queuedEvent.stage === "act1" || queuedEvent.stage === "act2")) {
    const context = queuedEvent.fixedTreePreview;
    const current = { ...state, year: context.year, month: context.month, totalMonths: context.totalMonths };
    let rollIndex = 0;
    let rebuilt = context.kind === "phd-decision"
      ? createPhdDecisionEvent(current, context.year)
      : createMentorAssignEvent(current, () => context.rolls[rollIndex++] ?? 0);
    if (queuedEvent.stage === "act2") rebuilt = rebuilt.choices[0]!.effects.enqueueEvents![0]!;
    return { ...queuedEvent, title: rebuilt.title, description: rebuilt.description, narrativeNames: rebuilt.narrativeNames, choices: rebuilt.choices };
  }
  const replay = queuedEvent.randomReplay;
  if (!replay || queuedEvent.source !== "random" || (queuedEvent.stage !== "act1" && queuedEvent.stage !== "act2")) {
    return queuedEvent;
  }

  let rollIndex = 0;
  const getReplayRoll = (): number => {
    const roll = replay.rolls[rollIndex] ?? 0;
    rollIndex += 1;
    return roll;
  };
  const rootEvent = queuedEvent.replayContext?.rootEvent ?? queuedEvent;
  const recruitmentCalendar = [1, 10, 11, 14].includes(replay.eventId)
    ? /-y(\d+)-m(\d+)-n/u.exec(rootEvent.id)
    : undefined;
  const rebuilt = createRandomEventById(
    replay.eventId,
    {
      ...state,
      totalRandomEventCount: replay.serial,
      ...(queuedEvent.paperCompetitionTargetId ? {
        papers: state.papers.filter((paper) => paper.id === queuedEvent.paperCompetitionTargetId),
      } : {}),
    },
    getReplayRoll,
    recruitmentCalendar ? { year: Number(recruitmentCalendar[1]), month: Number(recruitmentCalendar[2]) } : undefined,
  ).event;
  if (!rebuilt) {
    return queuedEvent;
  }

  const rootEventId = queuedEvent.replayContext?.rootEvent.id
    ?? queuedEvent.debugRootEventId
    ?? /^(.*?)(?:-choice|-result-.*)$/u.exec(queuedEvent.id)?.[1]
    ?? queuedEvent.id;
  const rebuiltRoot = rebaseGeneratedEventIds(rebuilt, rebuilt.id, rootEventId);
  let rebuiltCurrent: PendingEvent = rebuiltRoot;
  for (const stage of queuedEvent.history ?? []) {
    const selectedChoice = rebuiltCurrent.choices.find((choice) => choice.id === stage.selectedChoiceId);
    const nextEvent = selectedChoice?.effects.enqueueEvents?.find((event) => event.chainId === queuedEvent.chainId)
      ?? selectedChoice?.effects.enqueueEvents?.[0];
    if (!nextEvent) return queuedEvent;
    rebuiltCurrent = nextEvent;
  }
  const rebuiltWithStableIds = rebaseGeneratedEventIds(rebuiltCurrent, rebuiltCurrent.id, queuedEvent.id);

  return {
    ...rebuiltWithStableIds,
    ...(usesGameplayRulesFrom("20261020-r12") ? { deadlineMonths: queuedEvent.deadlineMonths } : {}),
    id: queuedEvent.id,
    continuationSourceId: queuedEvent.continuationSourceId,
    queueOrder: queuedEvent.queueOrder,
    history: queuedEvent.history,
    randomReplay: replay,
    replayContext: queuedEvent.replayContext,
    ...(queuedEvent.rewinderReplay ? { rewinderReplay: queuedEvent.rewinderReplay } : {}),
    deferredStatePatch: queuedEvent.deferredStatePatch,
    deferredChoices: queuedEvent.deferredChoices,
    debugRootEventId: queuedEvent.debugRootEventId,
    ...(queuedEvent.debugReplayable ? {
      debugReplayable: true,
      debugRootEventId: queuedEvent.debugRootEventId ?? queuedEvent.id,
    } : {}),
  };
}

function suppressDepartedRecruitment<Event extends PendingEvent>(state: GameState, event: Event): Event {
  const outcome = "条件：同学已离校｜结果：无事发生。";
  const clearResult = (result: PendingEvent): PendingEvent => ({
    ...result,
    description: `对方已经结束学业离校，这次不再开始新的合作。\n\n机制结算\n${outcome}`,
    completionLog: "同学已离校，无事发生。",
    deferredStatePatch: undefined,
    deferredChoices: undefined,
    choices: result.choices.map((choice) => ({ ...choice, outcome, effects: {} })),
  });
  const choices = event.choices.map((choice) => {
      if ([...(choice.effects.fellowAdditions ?? []), ...(choice.effects.fellowOverflowCandidates ?? [])]
        .some((candidate) => hasRecruitLeft(state, candidate))) {
        return {
          ...choice, outcome,
          effects: { enqueueEvents: choice.effects.enqueueEvents?.map(clearResult) },
        };
      }
      const followUps = choice.effects.enqueueEvents;
      if (!followUps) return choice;
      const updated = followUps.map((next) => suppressDepartedRecruitment(state, next));
      return updated.every((next, index) => next === followUps[index]) ? choice
        : { ...choice, effects: { ...choice.effects, enqueueEvents: updated } };
    });
  return choices.every((choice, index) => choice === event.choices[index]) ? event : { ...event, choices };
}

export function getResolvableQueuedEvent(state: GameState, queuedEvent: EventQueueItem): EventQueueItem {
  return withGameRandomPreview(state, () => getResolvableQueuedEventInternal(state, queuedEvent));
}

const EVENT_REST_UNAVAILABLE = "本月行动点已用尽，无法休息";

function hasPendingRestAction(event: EventQueueItem): boolean {
  return event.choices.some(choice => choice.effects.restAction)
    || !!event.deferredChoices?.some(entry => entry.choice.effects.restAction);
}

export function refreshEventRestAvailability(state: GameState, event: EventQueueItem): EventQueueItem {
  if (!usesGameplayRulesFrom("20261022-r18") || !hasPendingRestAction(event)) return event;
  const allowed = getActiveOperationAllowance(state, "rest").allowed;
  const deferredRest = event.deferredChoices?.some(entry => entry.choice.effects.restAction);
  const refreshRecovery = usesGameplayRulesFrom("20261022-r19") && event.chainId.startsWith("illness-");
  const recoveryText = (text: string) => refreshRecovery
    ? text.replace(/SAN\s*\+\s*\d+(?:\.\d+)?/gu, `SAN +${getRoleRestSanGain(state)}`) : text;
  const choices = event.choices.map(choice => {
    const outcome = choice.effects.restAction ? recoveryText(choice.outcome) : choice.outcome;
    if (outcome !== choice.outcome) choice = { ...choice, outcome };
    if (!(choice.effects.restAction || deferredRest)
      || (choice.disabledReason && choice.disabledReason !== EVENT_REST_UNAVAILABLE)) return choice;
    if (!allowed) return choice.disabledReason === EVENT_REST_UNAVAILABLE ? choice
      : { ...choice, disabledReason: EVENT_REST_UNAVAILABLE };
    if (!choice.disabledReason) return choice;
    const { disabledReason: _reason, ...available } = choice;
    return available;
  });
  const description = deferredRest ? recoveryText(event.description) : event.description;
  const completionLog = deferredRest && event.completionLog ? recoveryText(event.completionLog) : event.completionLog;
  return choices.every((choice, index) => choice === event.choices[index])
    && description === event.description && completionLog === event.completionLog ? event : { ...event, choices, description, completionLog };
}

function getResolvableQueuedEventInternal(state: GameState, queuedEvent: EventQueueItem): EventQueueItem {
  const resolved = refreshEventRestAvailability(state, suppressDepartedRecruitment(state, resolveQueuedEventPreview(state, queuedEvent)));
  const choices = resolved.choices.map((choice) => {
    const outcome = formatEventSanPaymentText(choice.outcome, state, choice.effects);
    return outcome === choice.outcome ? choice : { ...choice, outcome };
  });
  const effects = choices.length === 1 && resolved.stage === "result" ? choices[0]!.effects : {};
  const description = formatEventSanPaymentText(resolved.description, state, effects);
  const completionLog = resolved.completionLog ? formatEventSanPaymentText(resolved.completionLog, state, effects) : resolved.completionLog;
  return description === resolved.description && completionLog === resolved.completionLog
    && choices.every((choice, index) => choice === resolved.choices[index]) ? resolved
    : { ...resolved, choices, description, completionLog };
}

function resolveQueuedEventPreview(state: GameState, queuedEvent: EventQueueItem): EventQueueItem {
  queuedEvent = refreshCareerRecruitmentEvent(state, queuedEvent);
  if (queuedEvent.fixedResultPreview) {
    const context = queuedEvent.fixedResultPreview;
    let rollIndex = 0;
    const resolved = applyFixedEventResolution(state, context.resolution, () => context.rolls[rollIndex++] ?? context.rolls.at(-1)!);
    const result = resolved.enqueueEvents?.find((entry) => entry.stage === queuedEvent.stage);
    if (result) return {
      ...queuedEvent,
      title: result.title,
      description: result.description,
      narrativeNames: result.narrativeNames,
      completionLog: result.completionLog,
      choices: result.choices.map((choice, index) => ({ ...choice, id: queuedEvent.choices[index]?.id ?? choice.id })),
      deferredStatePatch: createDeferredStatePatch(state, resolved.nextState),
    };
  }
  queuedEvent = refreshCcigActivityEvent(state, queuedEvent);
  queuedEvent = refreshConferenceActivityEvent(state, queuedEvent);
  queuedEvent = refreshTeachersDayEvent(state, queuedEvent);
  queuedEvent = refreshInternshipInviteEvent(state, queuedEvent);
  queuedEvent = refreshJointTrainingEvent(state, queuedEvent);
  queuedEvent = refreshLoverDevelopmentEvent(state, queuedEvent);
  queuedEvent = refreshJournalFeeEvent(state, refreshConferenceDecision(state, refreshWinterVacationPlan(state, queuedEvent)));
  return refreshSummerVacationEvent(state, refreshScholarshipEvent(state, refreshOccupiedLoverEvent(state, refreshPaperReviewEvent(state, refreshPaperCompetitionEvent(state,
    refreshRandomResultPreview(state, rebuildEventFromCurrentState(state, queuedEvent)))))));
}

function refreshOccupiedLoverEvent(state: GameState, event: EventQueueItem): EventQueueItem {
  if (event.loverDevelopmentPreview) return event;
  if (event.chainId !== "lover-development" || !(state.loverState.active || state.relationshipState.loverCount > 0)) return event;
  if (event.stage === "act2") {
    // The confession may have been queued before the player found a lover:
    // swap "尝试在一起" for the no-penalty "暂时放下" instead of disabling it.
    const accept = event.choices.find((choice) => choice.id === "accept");
    const type = accept?.effects.activateLoverProgress;
    const startTotalMonths = accept?.effects.loverStateUpdates?.startTotalMonths;
    if (!type || typeof startTotalMonths !== "number") return event;
    const [confession] = event.description.split("\n\n");
    return {
      ...event,
      description: [confession, LOVER_OCCUPIED_TEXT].join("\n\n"),
      choices: event.choices.map((choice) => choice.id === "accept" ? createLoverSetAsideChoice(type, startTotalMonths) : choice),
    };
  }
  if (event.stage !== "result" || event.history?.at(-1)?.selectedChoiceId !== "accept"
    || !event.id.startsWith("lover-development-result-accept-")) return event;
  return {
    ...event,
    description: "你已经有了恋人，决定放下这段尚未确认的关系。\n\n机制结算\n已有恋人，本次不新增关系。",
    deferredStatePatch: undefined,
    deferredChoices: undefined,
    completionLog: "已有恋人，本次不新增关系。",
  };
}

function refreshRandomResultPreview(state: GameState, event: EventQueueItem): EventQueueItem {
  const previousScene = event.history?.at(-1);
  const source = previousScene?.replayEvent;
  if (event.stage !== "result" || !(event.randomReplay || event.fixedTreePreview) || !source || source.stage !== "act2") return event;
  const decision: EventQueueItem = {
    ...source,
    ...(usesGameplayRulesFrom("20261020-r12") ? { deadlineMonths: event.deadlineMonths } : {}),
    queueOrder: event.queueOrder,
    history: event.history?.slice(0, -1),
    replayContext: event.replayContext,
    randomReplay: event.randomReplay,
    fixedTreePreview: event.fixedTreePreview,
  };
  // Recalculate the pending preview from today's relationships/modifiers.
  // applyQueuedEventEffects defers every same-chain effect, so this never
  // settles the event. Only its replacement result is kept.
  const preview = applyQueuedEventEffects({
    ...state,
    eventQueue: state.eventQueue.filter((item) => item.id !== event.id),
  }, decision, previousScene.selectedChoiceId, {
    evaluateImmediateEndings: (nextState) => nextState,
    runPostQueuePipeline: (nextState) => nextState,
  });
  const result = preview.eventQueue.find((item) => item.chainId === event.chainId
    && !state.eventQueue.some((existing) => existing.id !== event.id && existing.id === item.id)
    && (item.id === event.id || item.id === event.continuationSourceId
      || (event.continuationSourceId !== undefined && item.continuationSourceId === event.continuationSourceId)));
  return result ? { ...result, id: event.id, continuationSourceId: event.continuationSourceId, queueOrder: event.queueOrder } : event;
}

export function refreshPendingEventDecisions(state: GameState): GameState {
  const eventQueue = state.eventQueue.map((event) => (usesGameplayRulesFrom("20261022-r18") && hasPendingRestAction(event)) || event.internshipInvitePreview || event.jointTrainingPreview || event.loverDevelopmentPreview || event.fixedResultPreview || event.fixedTreePreview || event.ccigActivityPreview || event.conferenceActivityPreview || event.teachersDayPreview || event.conferencePreview || event.journalFeePreview || event.chainId === "winter-vacation" || event.chainId === "scholarship" || event.chainId === "summer-vacation" || ((event.stage === "act2" || event.stage === "result")
    && (event.randomReplay || event.chainId === "lover-development")) || (usesGameplayRulesFrom("20261110-r63") && event.source === "career")
    ? getResolvableQueuedEvent(state, event) : event);
  return eventQueue.every((event, index) => event === state.eventQueue[index]) ? state : { ...state, eventQueue };
}

export function applyQueuedEventEffects(
  state: GameState,
  queuedEvent: EventQueueItem,
  choiceId: string | undefined,
  callbacks: EventResolutionCallbacks,
): GameState {
  if (queuedEvent.chainId === "scholarship" && !state.eventQueue.some((event) => event.id === queuedEvent.id)) {
    return state;
  }
  queuedEvent = prepareEventReplay(state, queuedEvent);
  const activityPreview = queuedEvent.conferenceActivityPreview;
  if (state.debugEventReplayEnabled && queuedEvent.debugReplayable && queuedEvent.stage === "act1"
    && activityPreview && queuedEvent.choices.some((choice) => choice.id === choiceId && !choice.disabledReason)) {
    const rootEvent = createConferenceActivityEvent(activityPreview.context, {
      ...state, playerAttributeState: state, research: getEffectiveResearch(state), social: getEffectiveSocial(state),
      playerGender: getRoleDefinition(state.selectedRoleId).gender,
    }, [activityPreview.attendanceSummary]);
    queuedEvent = {
      ...queuedEvent,
      choices: rootEvent.choices,
      conferenceActivityPreview: rootEvent.conferenceActivityPreview,
      replayContext: { ...queuedEvent.replayContext, rootEvent },
    };
  }
  const resolvedEvent = getResolvableQueuedEvent(state, queuedEvent);
  let choice = resolvedEvent.choices.find((item) => item.id === choiceId);
  if (!choice) {
    return pushNoOpLog(state, "当前事件选择无效。");
  }
  if (choice.disabledReason) {
    return state;
  }
  if ((choice.effects.restAction || resolvedEvent.deferredChoices?.some((entry) => entry.choice.effects.restAction))
    && !getActiveOperationAllowance(state, "rest").allowed) return state;

  choice = deferResearchChoiceEffects(resolvedEvent, choice);

  const scholarshipContext = resolvedEvent.scholarshipContext;
  const blockScholarshipAward = resolvedEvent.chainId === "scholarship" && scholarshipContext?.success
    && (hasScholarshipDisqualification(state)
      || (state.scholarshipState.lastAwardYear ?? 0) >= scholarshipContext.year);
  const pendingPatch = blockScholarshipAward
    ? resolvedEvent.deferredStatePatch?.filter((change) => change.path[0] !== "scholarshipState"
      && change.path.join(".") !== "player.money")
    : resolvedEvent.deferredStatePatch;
  const stateWithDeferredResolution = resolvedEvent.deferredChoices?.length
    ? replayDeferredEventChoices(state, resolvedEvent.deferredChoices)
    : applyDeferredStatePatch(state, pendingPatch);
  const sourceTitle = resolvedEvent.history?.[0]?.title ?? resolvedEvent.title.split(" ➜ ")[0] ?? "事件";
  const previousScene = resolvedEvent.history?.at(-1);
  const activityChoice = resolvedEvent.chainId.endsWith("-activity")
    ? previousScene?.choices.find((entry) => entry.id === previousScene.selectedChoiceId)?.label
      ?? resolvedEvent.title.split(" ➜ ").at(-1)
    : undefined;
  const {
    nextState: resolvedState,
    resolvedOutcome,
    resolvedEnqueueEvents,
    resolvedPresentation,
    resolvedFixedRolls,
  } = applyChoiceEffectsToState(
    stateWithDeferredResolution,
    choice,
    activityChoice && activityChoice !== sourceTitle ? `${sourceTitle} · ${activityChoice}` : sourceTitle,
    resolvedEvent,
  );

  if (choice.effects.stayOnEvent === true) {
    const pendingPatch = createDeferredStatePatch(state, resolvedState);
    return {
      ...state,
      eventQueue: resolvedState.eventQueue.map((event) => event.id !== resolvedEvent.id ? event : {
        ...event,
        deferredStatePatch: pendingPatch,
        replayContext: event.replayContext ?? resolvedEvent.replayContext,
        ...(resolvedEvent.rewinderReplay ? { rewinderReplay: {
          ...resolvedEvent.rewinderReplay,
          ...(hasRandomOutcome(choice) && usesGameplayRulesFrom("20261022-r21")
            ? { barrierHistoryIndex: resolvedEvent.history?.length ?? 0 } : {}),
        } } : {}),
      }),
    };
  }

  const followUpEvents = withEventChoiceRandom(state, resolvedEvent, choice.id, () => [...resolvedEnqueueEvents, ...(choice.effects.enqueueEvents ?? [])].map((event) => {
    if (resolvedEvent.stage === "act1" && resolvedEvent.chainId === "internship-invite") {
      return revealInternshipInviteLead(event);
    }
    if (resolvedEvent.stage !== "act2") return event;
    if (resolvedEvent.chainId === "internship-invite") return revealInternshipInviteResult(event);
    if (resolvedEvent.chainId === "joint-training") return revealJointTrainingResult(event);
    return event;
  }), "reveal");
  // Every intermediate scene is a preview. Carry its cumulative effects
  // forward, and commit only when the final confirmation closes this chain.
  const hasSameChainFollowUp = followUpEvents.some((event) => event.chainId === resolvedEvent.chainId);
  const deferredStatePatch = hasSameChainFollowUp
    ? createDeferredStatePatch(state, resolvedState)
    : undefined;
  const { enqueueEvents: _enqueued, stayOnEvent: _stay, ...deferredEffects } = choice.effects;
  const frozenFixedRolls = resolvedFixedRolls;
  const deferredChoices: PendingEvent["deferredChoices"] = hasSameChainFollowUp ? [
    ...(resolvedEvent.deferredChoices ?? []),
    {
      choice: { ...choice, effects: { ...deferredEffects,
        ...(frozenFixedRolls ? { fixedEventResolutionRolls: frozenFixedRolls } : {}) } },
      source: activityChoice && activityChoice !== sourceTitle ? `${sourceTitle} · ${activityChoice}` : sourceTitle,
      event: { id: resolvedEvent.id, source: resolvedEvent.source, chainId: resolvedEvent.chainId, stage: resolvedEvent.stage,
        randomReplay: resolvedEvent.randomReplay, fixedTreePreview: resolvedEvent.fixedTreePreview, replayContext: resolvedEvent.replayContext,
        ...(resolvedEvent.rewinderReplay ? { rewinderReplay: resolvedEvent.rewinderReplay } : {}) },
    },
  ] : undefined;
  const committedState = hasSameChainFollowUp ? state : resolvedState;
  const recordedEvent = resolvedPresentation ? {
    ...resolvedEvent,
    ...resolvedPresentation,
    choices: resolvedEvent.choices.map((entry) => entry.id === choice.id ? { ...entry, outcome: resolvedOutcome } : entry),
  } : resolvedEvent;
  const { history: _history, replayContext: _context, ...sceneSource } = resolvedEvent;
  let nextState: GameState = {
    ...committedState,
    eventQueue: removeEventQueueItem(committedState.eventQueue, resolvedEvent.id),
  };
  const resolvedHistory: ResolvedEventStage[] = [
    ...(resolvedEvent.history ?? []),
    {
      title: recordedEvent.title,
      description: recordedEvent.description,
      narrativeNames: getEventNarrativeNames(recordedEvent, state),
      paperReviewPresentation: resolvedEvent.paperReviewPresentation,
      journalAcceptancePresentation: resolvedEvent.journalAcceptancePresentation,
      thesisReviewPresentation: resolvedEvent.thesisReviewPresentation,
      rewinderPresentation: resolvedEvent.rewinderPresentation,
      choices: recordedEvent.choices.map(({ id, label, outcome, disabledReason, outcomeRandom }) => ({ id, label, outcome, disabledReason,
        ...(hasRandomOutcome({ id, outcomeRandom }) && usesGameplayRulesFrom("20261022-r21") ? { outcomeRandom: true } : {}),
      })),
      selectedChoiceId: choice.id,
      replayEvent: sceneSource,
    },
  ];
  const followUpResult = enqueueResolvedEventFollowUps(
    nextState,
    { ...choice, effects: { ...choice.effects, enqueueEvents: followUpEvents } },
    [],
    resolvedEvent.chainId,
    resolvedHistory,
    deferredStatePatch,
    resolvedEvent.debugReplayable || state.debugEventReplayEnabled
      ? resolvedEvent.replayContext?.rootEvent.id ?? resolvedEvent.debugRootEventId ?? resolvedEvent.id : undefined,
    resolvedEvent.replayContext ?? (resolvedEvent.stage === "act1" ? { rootEvent: resolvedEvent } : undefined),
    resolvedEvent.randomReplay,
    deferredChoices,
    resolvedEvent.rewinderReplay,
    resolvedEvent.stage === "act1" || resolvedEvent.stage === "act2" ? resolvedEvent.deadlineMonths : undefined,
  );
  nextState = followUpResult.nextState;
  if (!followUpResult.hasSameChainFollowUp) {
    nextState = settleGreedCoinGames(nextState);
    const eventHistoryId = `${resolvedEvent.id}@${state.totalMonths}@${nextState.eventHistory.length}`;
    nextState = {
      ...nextState,
      buffs: removeBuffs(nextState.buffs, resolvedEvent.removeBuffIdsOnCompletion ?? []),
      eventHistory: [
        ...nextState.eventHistory,
        {
          id: eventHistoryId,
          chainId: resolvedEvent.chainId,
          source: resolvedEvent.source,
          completedAtTotalMonths: state.totalMonths,
          completedAtYear: state.year,
          completedAtMonth: state.month,
          stages: resolvedHistory.map(({ replayEvent: _source, ...stage }) => stage),
          ...(resolvedEvent.debugReplayable ? {
            debugReplayable: true,
            debugRootEventId: resolvedEvent.debugRootEventId ?? resolvedEvent.id,
          } : {}),
        },
      ],
    };
    nextState = pushLog(nextState, buildCompletedEventLog(
      recordedEvent,
      resolvedHistory,
      resolvedOutcome,
    ), { eventHistoryId });
    if (choice.effects.labProjectProgress) {
      const previousLogIds = new Set(state.log.map((entry) => entry.id));
      const [eventLog, ...remainingLogs] = nextState.log;
      nextState = {
        ...nextState,
        log: [
          ...remainingLogs.filter((entry) => !previousLogIds.has(entry.id)),
          eventLog!,
          ...remainingLogs.filter((entry) => previousLogIds.has(entry.id)),
        ],
      };
    }

    // Paper mastery is a final settlement reward. Intermediate scenes keep
    // their deferred paper changes and cannot create buffs or talent logs.
    if (hasNewPaperMasteryPublication(state, nextState)) {
      nextState = applyPaperMastery(nextState);
    }
  }
  nextState = callbacks.evaluateImmediateEndings(nextState);
  if (nextState.phase !== "playing") return nextState;
  return callbacks.runPostQueuePipeline(nextState);
}

/** Re-evaluate original requests on the latest state; never reuse old caps, resistance or monthly talent usage. */
export function replayDeferredEventChoices(state: GameState, choices: NonNullable<PendingEvent["deferredChoices"]>): GameState {
  return choices.reduce((current, entry) => applyChoiceEffectsToState(current, entry.choice, entry.source, {
    ...entry.event, title: entry.source, description: "", blocking: true, deadlineMonths: 0, choices: [],
  }).nextState, state);
}

function deferResearchChoiceEffects(event: EventQueueItem, choice: EventChoice): EventChoice {
  if (event.stage === "result") return choice;
  const { clearDraftProgress, paperCollaborations, paperUpdates, labProjectProgress, ...otherEffects } = choice.effects;
  if (!clearDraftProgress && !paperCollaborations?.length && !paperUpdates?.length && !labProjectProgress) return choice;
  const followUps = choice.effects.enqueueEvents ?? [];
  const resultIndex = followUps.findIndex((followUp) => followUp.chainId === event.chainId
    && (followUp.stage === "result" || followUp.description.includes("机制结算")));
  if (resultIndex < 0) return choice;
  return {
    ...choice,
    effects: {
      ...otherEffects,
      enqueueEvents: followUps.map((followUp, index) => index !== resultIndex ? followUp : {
        ...followUp,
        choices: followUp.choices.map((resultChoice) => ({
          ...resultChoice,
          effects: {
            ...resultChoice.effects,
            labProjectProgress: labProjectProgress ?? resultChoice.effects.labProjectProgress,
            clearDraftProgress: clearDraftProgress || resultChoice.effects.clearDraftProgress,
            paperUpdates: [...(paperUpdates ?? []), ...(resultChoice.effects.paperUpdates ?? [])],
            paperCollaborations: [...(paperCollaborations ?? []), ...(resultChoice.effects.paperCollaborations ?? [])],
          },
        })),
      }),
    },
  };
}
