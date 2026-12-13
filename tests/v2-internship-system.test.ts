import { describe, expect, it } from "vitest";

import {
  activateInternship,
  activateRemoteInternship,
  advanceInternshipMonth,
  createInternshipOffer,
  createInternshipState,
  getInternshipExperimentEffect,
  getInternshipMonthlyIncome,
  getInternshipMonthlyStats,
  getInternshipSalaryPayment,
  getInternshipStatus,
  getPublishedAPaperCount,
  hasOngoingInternship,
} from "../src/core/v2-internship-system";
import { createInitialState, dispatchAction } from "../src/core/v2-engine";
import { applyChoiceEffectsToState } from "../src/core/v2-engine-event-resolution-state";
import { buildInternshipInviteContext, createInternshipInviteAct1 } from "../src/core/v2-internship-events";
import { createAdvisorTalkRandomEvent } from "../src/core/v2-random-events-lab-advisor-talk";
import { createEventQueueItem } from "../src/core/v2-event-queue";
import { createDraftPaper } from "../src/core/v2-paper-rules";
import { withGameplayRuleset } from "../src/core/v2-rule-context";
import type { GameState, PendingEvent } from "../src/core/v2-types";

function playingState(): GameState {
  const initial = createInitialState();
  return { ...initial, phase: "playing", totalMonths: 11, month: 11, year: 1, totalResearchScore: 2,
    player: { ...initial.player, favor: 6, san: 20, money: 20 }, eventQueue: [] };
}

function queueEvent(state: GameState, event: PendingEvent): GameState {
  return { ...state, eventQueue: [createEventQueueItem(event, 1)] };
}

function resolveFirst(state: GameState, choiceId?: string): GameState {
  const event = state.eventQueue[0]!;
  return dispatchAction(state, "resolve-event", { eventId: event.id, eventChoiceId: choiceId ?? event.choices[0]!.id });
}

describe("v2 internship system", () => {
  it("preserves the six-month conference internship", () => {
    const state = activateInternship();

    expect(state).toEqual({
      offer: createInternshipOffer(() => 0.5),
      active: true,
      kind: "conference6",
      remainingMonths: 6,
      experimentMultiplier: 1.25,
      experimentBonus: 5,
      experimentMoneyDiscount: 2,
    });
  });

  it.each([0, 1, 2, 100])("allows future invitations after rejection %s", (rejectedInternshipCount) => {
    const context = { ...buildInternshipInviteContext(playingState()), rejectedInternshipCount };
    const decision = createInternshipInviteAct1(context).choices[0]!.effects.enqueueEvents![0]!;
    const decline = decision.choices.find((choice) => choice.id === "decline")!;
    const result = decline.effects.enqueueEvents![0]!;
    expect(decline.effects.conferenceCareerUpdates).toBeUndefined();
    expect(result.choices[0]!.effects.conferenceCareerUpdates).toMatchObject({
      rejectedInternshipCount: rejectedInternshipCount + 1,
      permanentlyBlockedInternship: false,
    });
    expect(result.description.split("机制结算")[1]?.trim()).toBe(
      "结果：婉拒实习",
    );
  });

  it.each([0, 0.5, 0.999])("gives each internship scene a concrete choice and keeps emoji inside prose at roll %s", (roll) => {
    const context = { ...buildInternshipInviteContext(playingState(), () => roll), origin: "企业交流" };
    const root = createInternshipInviteAct1(context);
    const decision = root.choices[0]!.effects.enqueueEvents![0]!;
    const accepted = decision.choices.find((choice) => choice.id === "accept")!.effects.enqueueEvents![0]!;
    const declined = decision.choices.find((choice) => choice.id === "decline")!.effects.enqueueEvents![0]!;
    for (const event of [root, decision, accepted, declined]) {
      const narrative = event.description.split(/机制结算|小提示：/u)[0]!.trim();
      const paragraphs = narrative.split("\n\n");
      expect(paragraphs.length).toBeGreaterThanOrEqual(2);
      expect(paragraphs.length).toBeLessThanOrEqual(3);
      expect(narrative.length).toBeLessThan(220);
      for (const paragraph of paragraphs) {
        expect(paragraph).not.toMatch(/[。！？]\s*\p{Extended_Pictographic}/u);
        expect(paragraph).not.toMatch(/\p{Extended_Pictographic}[\uFE0F\u200D\s]*$/u);
      }
    }
    expect(root.description).toContain("企业交流结束后");
    expect(decision.description).toContain("组会、实验和项目交付");
    expect(accepted.description).toContain("不同的数据和交付要求");
    expect(declined.description).toContain("无法兼顾");
    expect(declined.title).toContain("婉拒实习");
    expect(declined.completionLog).toContain("婉拒");
    expect(declined.choices[0]!.outcome).toBe("婉拒实习");
    expect(declined.description).not.toMatch(/暂不实习|重置|清零|拒绝次数|合作学者|合作对象/u);
    expect(declined.choices[0]!.effects).toEqual({ conferenceCareerUpdates: {
      rejectedInternshipCount: context.rejectedInternshipCount + 1,
      permanentlyBlockedInternship: false,
    } });
  });

  it.each([1, 2])("keeps the advisor's invitation consistent with scheduled and active internships at score %i", (totalResearchScore) => {
    const initial = { ...playingState(), totalResearchScore };
    const decision = (state: GameState) =>
      createAdvisorTalkRandomEvent(state, () => 0).choices[0]!.effects.enqueueEvents![0]!;
    const free = decision(initial);
    expect(free.description).toContain(totalResearchScore >= 2 ? "时间表也大致排了一遍" : "又犹豫了一下");
    for (const internshipState of [activateRemoteInternship(11), activateRemoteInternship(10), activateInternship()]) {
      const state = { ...initial, internshipState };
      const occupied = decision(state);
      expect(occupied.choices[2]?.disabledReason).toContain("已有实习安排");
      expect(occupied.description).toContain("已经有了实习安排");
      expect(occupied.description).not.toMatch(/远程机会|提一提|又犹豫了一下/);
      expect(withGameplayRuleset("20261213-r70", () => decision(state)).description).toContain("三个月的远程机会");
    }
  });

  it("shows a shared internship duration while distinguishing monthly settlement from each experiment", () => {
    const state = playingState();
    const remoteDecision = createAdvisorTalkRandomEvent(state, () => 0).choices[0]!.effects.enqueueEvents![0]!;
    const remote = remoteDecision.choices.find((choice) => choice.label === "提出远程实习")!;
    expect(remote.outcome.match(/持续3个月/gu)).toHaveLength(1);
    expect(remote.outcome).toContain("远程实习（下月起，持续3个月）");
    expect(remote.outcome).toContain("SAN -2（每月）｜金币 +1（每月）");
    expect(remote.outcome).toContain("个人实验费用 -1");
    expect(remote.outcome).toContain("实验 +4");
    expect(remote.outcome).not.toContain("每次");
    expect(getInternshipExperimentEffect({ ...state, totalMonths: state.totalMonths + 1,
      internshipState: activateRemoteInternship(state.totalMonths) })).toEqual({ bonus: 4, multiplier: 1, moneyDiscount: 1 });
    const context = buildInternshipInviteContext(state, () => 0.5);
    const decision = createInternshipInviteAct1(context).choices[0]!.effects.enqueueEvents![0]!;
    const result = decision.choices.find((choice) => choice.id === "accept")!.effects.enqueueEvents![0]!;
    expect(result.description.match(/企业实习（6个月）/gu)).toHaveLength(1);
    expect(result.description).toContain("每月SAN -5｜每月金币 +1");
    expect(result.description).toContain("实验 ×1.25、+5");
    expect(result.description).toContain("实验费用 -2");
    expect(result.description.split("机制结算")[1]).not.toContain("每次");
    expect(result.choices[0]!.effects.internshipStateUpdates).toEqual(activateInternship(context.offer));
  });

  it.each([[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [100, 6]])("calculates salary for %s first-author A papers", (papers, salary) => {
    expect(getInternshipMonthlyIncome(papers)).toBe(salary);
  });

  it("counts only published first-author A papers in salary and ignores citations", () => {
    const publication = { ...createDraftPaper(1, 0, () => 0), status: "published" as const, target: "A" as const };
    const state = {
      ...playingState(),
      internshipState: activateInternship(),
      papers: [publication, { ...publication, id: "coauthor-a", nonFirstAuthor: true }],
      externalPublications: [
        { ...publication, id: "archived-first-author-a", nonFirstAuthor: false },
        { ...publication, id: "archived-coauthor-a", nonFirstAuthor: true },
        { ...publication, id: "first-author-b", target: "B" as const },
        { ...publication, id: "reviewing-a", status: "reviewing" as const },
      ],
    };
    expect(getPublishedAPaperCount(state)).toBe(2);
    for (const totalCitations of [0, 100000]) {
      const current = { ...state, totalCitations };
      expect(getInternshipMonthlyStats(current).money).toBe(3);
      expect(buildInternshipInviteContext(current, () => 0.5).currentMonthlyIncome).toBe(3);
    }
  });

  it.each(["remote3", "conference6"] as const)("pays a new %s placement directly without a fractional wage accumulator", (kind) => {
    const initial = { ...playingState(), internshipState: createInternshipState() };
    const next = applyChoiceEffectsToState(initial, { id: "internship", label: "实习", outcome: "", effects: {
      internshipStateUpdates: kind === "remote3" ? activateRemoteInternship(initial.totalMonths) : activateInternship(),
    } }).nextState;
    const effective = { ...next, totalMonths: next.totalMonths + 1 };
    expect(getInternshipSalaryPayment(effective)).toEqual({ payment: 1 });
  });

  it("records remote internship arrangement, start, and monthly settlement separately", () => {
    const initial = playingState();
    const accepted = applyChoiceEffectsToState(initial, {
      id: "remote-internship",
      label: "提出远程实习",
      outcome: "科研分 ≥ 2｜下三个月 SAN -2、金币 +1、实验金币 -1、实验 +4。",
      effects: { internshipStateUpdates: activateRemoteInternship(initial.totalMonths) },
    }).nextState;
    expect(accepted.log[0]?.text).toBe("远程实习安排已确认：下月开始，持续3个月");

    const next = dispatchAction({ ...accepted, eventQueue: [] }, "next-month");
    expect(next.log.some((entry) => entry.text === "远程实习开始：本月起生效。")).toBe(true);
    const settlement = next.log.find((entry) => entry.text.startsWith("远程实习结算："));
    expect(settlement?.text).toContain("远程实习结算：SAN -2、金币 +1");
    expect(settlement?.text).not.toContain("实验");
    expect(next.log.find((entry) => entry.text.startsWith("进入第"))?.text).not.toContain("远程实习");
  });

  it("exposes pure scheduled, three effective months and expired remote benefits", () => {
    const state = { ...playingState(), internshipState: activateRemoteInternship(11) };
    const before = structuredClone(state);
    expect(getInternshipStatus(state)).toEqual({ kind: "remote3", pending: true, active: false, remainingMonths: 3 });
    expect(hasOngoingInternship(state)).toBe(true);
    for (const totalMonths of [11, 12, 13, 14, 15]) {
      const current = { ...state, totalMonths };
      const effective = totalMonths >= 12 && totalMonths <= 14;
      expect(getInternshipStatus(current).active).toBe(effective);
      expect(getInternshipExperimentEffect(current)).toEqual(effective
        ? { bonus: 4, multiplier: 1, moneyDiscount: 1 }
        : { bonus: 0, multiplier: 1, moneyDiscount: 0 });
      expect(getInternshipMonthlyStats(current)).toEqual(effective ? { san: -2, money: 1 } : { san: 0, money: 0 });
      expect(advanceInternshipMonth(current).active).toBe(totalMonths <= 14);
    }
    expect(advanceInternshipMonth({ ...state, totalMonths: 14 }).remainingMonths).toBe(1);
    expect(advanceInternshipMonth({ ...state, totalMonths: 15 })).toEqual(createInternshipState());
    expect(state).toEqual(before);
  });

  it.each([
    [0, 20, 20, false],
    [1, 20, 20, false],
    [2, 0, 1, true],
    [2, 5, 20, true],
    [3, 0, 1, true],
  ] as const)("gates advisor internship by score=%s, not favor=%s or research=%s", (score, favor, research, accepted) => {
    const initial = playingState();
    let state: GameState = { ...initial, totalResearchScore: score, player: { ...initial.player, favor, research } };
    state = resolveFirst(queueEvent(state, createAdvisorTalkRandomEvent(state, () => 0)));
    const choice = state.eventQueue[0]!.choices.find((entry) => entry.label === "提出远程实习")!;
    expect(choice.outcome).toContain(accepted ? "科研分 ≥ 2" : "科研分 < 2");
    expect(choice.outcome).not.toMatch(/导师好感 [≥<] 6/);
    expect(state.eventQueue[0]!.description).toContain(accepted ? "已经有些论文成果" : "论文成果还不多");
    state = resolveFirst(state, choice.id);
    expect(state.internshipState.active).toBe(false);
    state = resolveFirst(state);
    expect(hasOngoingInternship(state)).toBe(accepted);
    if (accepted) {
      expect(state.internshipState).toEqual(activateRemoteInternship(initial.totalMonths));
      expect(state.player.favor).toBe(favor);
    }
  });

  it.each([0, 1, 2, 3])("rechecks score %s when applying a stale remote internship approval", (score) => {
    const initial = playingState();
    const current = { ...initial, totalResearchScore: score, player: { ...initial.player, favor: score < 2 ? 20 : 0 } };
    const next = applyChoiceEffectsToState(current, {
      id: "approved-internship", label: "确认远程实习", outcome: "科研分 ≥ 2", effects: {
        internshipStateUpdates: activateRemoteInternship(initial.totalMonths),
      },
    }).nextState;
    expect(hasOngoingInternship(next)).toBe(score >= 2);
    expect(next.player.san).toBe(current.player.san);
    expect(next.player.money).toBe(current.player.money);
  });

  it.each([false, true])("starts remote only on final confirmation with replay=%s", (replay) => {
    let state = playingState();
    const event = createAdvisorTalkRandomEvent(state, () => 0);
    if (replay) event.randomReplay = { eventId: 5, serial: state.totalRandomEventCount, rolls: Array(10).fill(0) };
    state = resolveFirst(queueEvent(state, event));
    const choice = state.eventQueue[0]!.choices.find((entry) => entry.label === "提出远程实习")!;
    state = resolveFirst(state, choice.id);
    expect(state.internshipState.active).toBe(false);
    expect(state.eventQueue[0]?.deferredStatePatch).toBeUndefined();
    const before = state.player;
    const result = state.eventQueue[0]!;
    state = resolveFirst(state);
    expect(state.internshipState).toEqual(activateRemoteInternship(11));
    expect(state.player).toEqual(before);
    const repeated = dispatchAction(state, "resolve-event", { eventId: result.id, eventChoiceId: result.choices[0]!.id });
    expect(repeated.internshipState).toEqual(state.internshipState);
  });

  it.each(["scheduled", "remote", "conference"] as const)("rejects stale approvals over %s internships", (kind) => {
    const initial = playingState();
    const ongoing = kind === "conference"
      ? { ...activateInternship(), remainingMonths: 2, experimentMultiplier: 1.4 }
      : activateRemoteInternship(kind === "scheduled" ? 11 : 10);
    for (const replay of [false, true]) {
      for (const source of ["advisor", "conference"]) {
        const event = source === "advisor"
          ? createAdvisorTalkRandomEvent(initial, () => 0)
          : createInternshipInviteAct1(buildInternshipInviteContext(initial));
        if (replay && source === "advisor") event.randomReplay = { eventId: 5, serial: 0, rolls: Array(10).fill(0) };
        let state = resolveFirst(queueEvent(initial, event));
        const choice = state.eventQueue[0]!.choices.find((entry) => source === "advisor" ? entry.label === "提出远程实习" : entry.id === "accept")!;
        state = resolveFirst(state, choice.id);
        state = resolveFirst({ ...state, internshipState: ongoing });
        expect(state.internshipState).toEqual(ongoing);
        if (source === "advisor") {
          expect(state.eventQueue[0]?.description).toContain("已有实习安排，本次不新增、不延期");
          state = resolveFirst(state);
        } else {
          expect(state.eventQueue).toHaveLength(0);
        }
        expect(state.log[0]?.text).toContain("原实习保持不变");
        expect(state.log[0]?.text).not.toMatch(/每月金币|未来3个月/);
        expect(state.internshipState).toEqual(ongoing);
        const talk = createAdvisorTalkRandomEvent(state, () => 0);
        expect(talk.choices[0]!.effects.enqueueEvents![0]!.choices[2]?.disabledReason).toBeDefined();
      }
    }
  });

  it("rebases a delayed approval and rechecks research score instead of favor", () => {
    const initial = playingState();
    let state = resolveFirst(queueEvent(initial, createAdvisorTalkRandomEvent(initial, () => 0)));
    state = resolveFirst(state, state.eventQueue[0]!.choices[2]!.id);
    expect(resolveFirst({ ...state, totalMonths: 13, month: 1, year: 2 }).internshipState).toEqual(activateRemoteInternship(13));
    expect(resolveFirst({ ...state, player: { ...state.player, favor: 0 } }).internshipState).toEqual(activateRemoteInternship(initial.totalMonths));
    const denied = resolveFirst({ ...state, totalResearchScore: 1, player: { ...state.player, favor: 20 } });
    expect(denied.internshipState.active).toBe(false);
    expect(denied.eventQueue[0]?.description).toContain("条件：科研分 < 2｜结果：无事发生");
    expect(resolveFirst(denied).log[0]?.text).toContain("条件：科研分 < 2");
  });

  it("keeps an occupied internship in its own chain when another result has the same close choice", () => {
    const initial = playingState();
    let state = resolveFirst(queueEvent(initial, createInternshipInviteAct1(buildInternshipInviteContext(initial))));
    state = resolveFirst(state, "accept");
    const approval = state.eventQueue[0]!;
    expect(approval.choices[0]?.id).toBe("close");
    const unrelated = createEventQueueItem({
      id: "unrelated-result",
      title: "其他事件",
      description: "其他事件的结果。",
      source: "fixed",
      blocking: true,
      deadlineMonths: 0,
      chainId: "unrelated",
      stage: "result",
      completionLog: "其他事件已完成。",
      choices: [{ id: "close", label: "继续", outcome: "其他事件已完成。", effects: {} }],
    }, 1);
    state = {
      ...state,
      eventQueue: [unrelated, { ...approval, queueOrder: 2 }],
      internshipState: activateRemoteInternship(state.totalMonths),
    };
    const expectedOutcome = "已有实习安排，本次不新增、不延期，原实习保持不变。";
    const completed = dispatchAction(state, "resolve-event", { eventId: approval.id, eventChoiceId: "close" });
    expect(completed.eventQueue).toEqual([unrelated]);
    expect(completed.internshipState).toEqual(state.internshipState);
    expect(completed.log[0]?.text).toContain(expectedOutcome);
    expect(completed.log[0]?.text).not.toContain("你接受了");
    const history = completed.eventHistory.at(-1)!;
    expect(history.chainId).toBe(approval.chainId);
    expect(completed.eventHistory).toHaveLength(state.eventHistory.length + 1);
    const resultStages = history.stages.slice(approval.history!.length);
    expect(resultStages).toHaveLength(1);
    for (const stage of resultStages) {
      expect(stage.description.split("机制结算")[1]?.trim()).toBe("结果：原实习保持不变");
      expect(stage.title).not.toContain("实习已确认");
      expect(stage.choices.find((choice) => choice.id === stage.selectedChoiceId)?.outcome).toBe("原实习保持不变");
    }
    const repeated = dispatchAction(completed, "resolve-event", { eventId: approval.id, eventChoiceId: "close" });
    expect(repeated.eventHistory).toEqual(completed.eventHistory);
    expect(repeated.internshipState).toEqual(completed.internshipState);
    const unrelatedCompleted = resolveFirst(completed);
    expect(unrelatedCompleted.eventHistory.at(-1)?.chainId).toBe(unrelated.chainId);
    expect(unrelatedCompleted.log[0]?.text).toContain("其他事件已完成。");
  });

  it("blocks a fresh approval at a year boundary without extending the existing placement", () => {
    const initial = playingState();
    const ongoing = activateRemoteInternship(11);
    const state = { ...initial, totalMonths: 13, month: 1, year: 2, internshipState: ongoing };
    const event = createAdvisorTalkRandomEvent(state, () => 0);
    const decisionState = resolveFirst(queueEvent(state, event));
    const choice = decisionState.eventQueue[0]!.choices.find((entry) => entry.label === "提出远程实习")!;
    expect(choice.disabledReason).toBeDefined();
    const unchanged = resolveFirst(decisionState, choice.id);
    expect(unchanged.internshipState).toEqual(ongoing);
    expect(unchanged.eventQueue[0]?.stage).toBe("act2");
    const accepted = applyChoiceEffectsToState(state, { id: "stale", label: "实习", outcome: "", effects: {
      internshipStateUpdates: activateRemoteInternship(13),
    } }).nextState;
    expect(accepted.internshipState).toEqual(ongoing);
  });

  it("preserves the selected offer and ignores the obsolete blocked flag", () => {
    const initial = playingState();
    const context = buildInternshipInviteContext(initial, () => 0.5);
    const event = createInternshipInviteAct1(context);
    let state = resolveFirst(queueEvent(initial, event));
    const lead = state.eventQueue[0]!.internshipInvitePreview!.context.lead!;
    expect(lead.company).not.toBe("企业");
    expect(state.eventQueue[0]!.description).toContain(lead.company);
    expect(state.eventQueue[0]!.description).toContain(lead.direction);
    expect(state.eventQueue[0]!.internshipInvitePreview!.context.offer.id).toBe("pending");
    expect(state.eventQueue[0]!.choices.find((choice) => choice.id === "accept")?.outcome).toContain("企业实习（6个月）");
    state = resolveFirst(state, "accept");
    expect(state.internshipState.active).toBe(false);
    const revealedOffer = state.eventQueue[0]!.internshipInvitePreview!.context.offer;
    expect(revealedOffer.id).not.toBe("pending");
    expect(revealedOffer.company).toBe(lead.company);
    expect(state.eventQueue[0]!.description).toContain(revealedOffer.company);
    expect(resolveFirst(state).internshipState).toEqual(activateInternship(revealedOffer));
    const blocked = { ...state, conferenceCareerState: { ...state.conferenceCareerState, permanentlyBlockedInternship: true } };
    const accepted = resolveFirst(blocked);
    expect(accepted.internshipState).toEqual(activateInternship(revealedOffer));
    expect(accepted.conferenceCareerState.hasInternshipExperience).toBe(true);
    expect(accepted.conferenceCareerState.lastInternshipOffer).toEqual(revealedOffer);
  });

  it("does not restore an expired placement from stale networking effects", () => {
    const initial = playingState();
    const choice = { id: "enterprise", label: "企业交流", outcome: "", effects: {
      triggerInternshipInvite: true,
      internshipStateUpdates: activateInternship(),
    } };
    const resolved = applyChoiceEffectsToState(initial, choice).nextState;
    expect(resolved.internshipState).toEqual(initial.internshipState);
    const current = { ...initial, internshipState: { ...activateInternship(), remainingMonths: 2, experimentMultiplier: 1.4 } };
    expect(applyChoiceEffectsToState(current, choice).nextState.internshipState).toEqual(current.internshipState);
  });
});
