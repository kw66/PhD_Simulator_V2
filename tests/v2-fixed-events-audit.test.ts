import { describe, expect, it, vi } from "vitest";

import { createInitialState, dispatchAction } from "../src/core/v2-engine";
import { createCcigActivityEvent } from "../src/core/v2-fixed-events-ccig-activity-events";
import { createCcigAttendResultEvent } from "../src/core/v2-fixed-events-ccig-decision-events";
import { createCcigEvent } from "../src/core/v2-fixed-events-ccig-decision-events";
import { resolveCcigFixedEvent } from "../src/core/v2-fixed-events-ccig-resolution";
import { createEventQueueItem } from "../src/core/v2-event-queue";
import { applyChoiceEffectsToState } from "../src/core/v2-engine-event-resolution-state";
import { createGrantedPublishedPaper } from "../src/core/v2-publication-rules";
import {
  createScholarshipEvent,
  getScholarshipRequirement,
  getScholarshipReward,
  refreshScholarshipEvent,
  resolveScholarshipApplication,
} from "../src/core/v2-fixed-events-scholarship";
import { withGameplayRuleset } from "../src/core/v2-rule-context";
import {
  createYearSummaryEvent,
  resolveYearSummaryFixedEvent,
} from "../src/core/v2-fixed-events-year-summary";
import { resolveSummerVacationFixedEvent } from "../src/core/v2-fixed-events-summer";
import { resolveWinterVacationFixedEvent } from "../src/core/v2-fixed-events-winter";
import { getRoleOptions } from "../src/core/v2-progression";
import type { GameState } from "../src/core/v2-types";

function playingState(overrides: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState(),
    phase: "playing",
    year: 2,
    month: 5,
    totalMonths: 17,
    ...overrides,
  };
}

describe("audited fixed-event rules", () => {
  it("uses uniform scholarship thresholds and the confirmed rewards", () => {
    expect([0, 0.34, 0.67].map((roll) => getScholarshipRequirement(3, () => roll))).toEqual([2, 3, 4]);
    expect([0, 0.25, 0.5, 0.75].map((roll) => getScholarshipRequirement(4, () => roll))).toEqual([5, 6, 7, 8]);
    expect([0, 0.2, 0.4, 0.6, 0.8].map((roll) => getScholarshipRequirement(5, () => roll))).toEqual([8, 9, 10, 11, 12]);
    expect([2, 3, 4, 5].map(getScholarshipReward)).toEqual([6, 6, 9, 9]);
  });

  it("introduces scholarship applications before showing policy and eligibility in the decision", () => {
    const event = createScholarshipEvent(playingState({ year: 2, month: 2, totalMonths: 14 }), () => 0);
    expect(event.description).toContain("国奖评选启动");
    expect(event.description).toContain("申报表、材料清单和答辩安排");
    expect(event.description).not.toMatch(/分数线.*\d|[≥≤<>]/u);
    expect(event.description).not.toMatch(/能计入|难入选|值得试试|不能再次计入/);
    expect(event.choices[0]?.effects.enqueueEvents?.[0]?.description).toContain("用于获奖的论文不能再次计入");
    expect(event.description).not.toContain("积分页面");
    expect(event.choices.map((choice) => choice.label)).toEqual(["继续"]);
    expect(event.choices[0]?.effects.san).toBeUndefined();

    const scoreEvent = event.choices[0]?.effects.enqueueEvents?.[0];
    expect(scoreEvent?.title).toContain("申报决定");
    expect(scoreEvent?.choices.map((choice) => choice.label)).toEqual(["准备材料并申报", "暂不申报"]);
    expect(scoreEvent?.choices[0]?.outcome).toContain("SAN -2");
    expect(scoreEvent?.choices[0]?.effects.fixedEventResolution?.kind).toBe("scholarship-apply");
    expect(scoreEvent?.description).not.toMatch(/已提交|提交成功|回执/u);
    expect(scoreEvent?.description).toContain("这次能计入 0 分");
    expect(scoreEvent?.description).toContain("本年度国奖奖金为 **6金币**");
    expect(scoreEvent?.description).not.toContain("SAN");
  });

  it.each([
    ["master", 3, 1, "硕士"],
    ["phd", 6, 6, "博士"],
    ["phd", 6, 0, "博士"],
  ] as const)("avoids promising another scholarship for %s in year %i at score %i", (degree, year, score, label) => {
    const state = playingState({ degree, year, month: 2, totalMonths: (year - 1) * 12 + 2, totalResearchScore: score });
    const decision = createScholarshipEvent(state, () => 0).choices[0]!.effects.enqueueEvents![0]!;
    const skip = decision.choices[1]!;
    const skipped = skip.effects.enqueueEvents![0]!;
    expect(decision.description).toContain(`${label}阶段最后一次申报国奖`);
    expect([decision.description, skip.outcome, skipped.description, skipped.choices[0]!.outcome].join("")).not.toMatch(/留到以后|明年/);
    const result = resolveScholarshipApplication(state, decision.choices[0]!.effects.fixedEventResolution!, () => 0).enqueueEvents![0]!;
    expect(result.title).toContain("落选");
    expect([result.description, result.choices[0]!.label, result.choices[0]!.outcome].join("")).not.toMatch(/明年|下次|累计/);
    expect(result.choices[0]!.effects).toEqual({ san: -2 });
    expect(refreshScholarshipEvent(state, result)).toBe(result);
  });

  it("keeps next-year prompts for continuing students and r70 replays only", () => {
    const state = playingState({ degree: "phd", year: 6, month: 2, totalMonths: 62, totalResearchScore: 0 });
    const resolution = { kind: "scholarship-apply" } as const;
    const legacy = withGameplayRuleset("20261213-r70", () => resolveScholarshipApplication(state, resolution, () => 0).enqueueEvents![0]!);
    expect(legacy.choices[0]!.label).toBe("明年再战");
    expect(legacy.description).toContain("原本准备好的安慰自己的话");
    const refreshed = refreshScholarshipEvent(state, legacy);
    expect(refreshed.choices[0]!.id).toBe(legacy.choices[0]!.id);
    expect(refreshed.choices[0]!.label).toBe("确定");
    expect(refreshed.scholarshipContext).toEqual(legacy.scholarshipContext);
    const earlier = resolveScholarshipApplication({ ...state, year: 5, totalMonths: 50 }, resolution, () => 0).enqueueEvents![0]!;
    expect(earlier.description).toContain("原本想好怎么安慰自己");
    expect(earlier.choices[0]!.label).toBe("明年再战");
  });

  it("resets scholarship accumulation only after an award", () => {
    const firstPaper = createGrantedPublishedPaper(12, 0, { target: "B", acceptedScore: 2 });
    const secondPaper = createGrantedPublishedPaper(24, 1, { target: "B", acceptedScore: 2 });
    const state = playingState({
      year: 3,
      month: 2,
      totalMonths: 26,
      totalResearchScore: 4,
      externalPublications: [firstPaper],
      player: { ...createInitialState().player, san: 10 },
    });
    const application = createScholarshipEvent(state, () => 0);
    const applied = applyChoiceEffectsToState(state, application.choices[0]!.effects.enqueueEvents![0]!.choices[0]!).nextState;
    expect(applied.player.san).toBe(10);

    const scoreEvent = application.choices[0]?.effects.enqueueEvents?.[0];
    const resultEvent = resolveScholarshipApplication(state, scoreEvent!.choices[0]!.effects.fixedEventResolution!, () => 0).enqueueEvents![0]!;
    const claim = resultEvent?.choices[0];
    expect(claim?.effects.scholarshipAward?.scoreBaseline).toBe(4);
    const awarded = applyChoiceEffectsToState(applied, claim!).nextState;
    expect(awarded.scholarshipState).toEqual({
      lastAwardYear: 3,
      awardCount: 1,
      scoreBaseline: 4,
      claimedPaperIds: [firstPaper.id],
    });

    const nextApplication = createScholarshipEvent({
      ...awarded,
      year: 4,
      totalResearchScore: 6,
      externalPublications: [firstPaper, secondPaper],
    }, () => 0);
    const nextScoreEvent = nextApplication.choices[0]?.effects.enqueueEvents?.[0];
    expect(nextScoreEvent?.description).toContain("这次能计入 2 分");

    const secondAwardState = applyChoiceEffectsToState({
      ...awarded,
    }, {
      id: "second-scholarship-award",
      label: "收下奖金",
      outcome: "拿到奖学金",
      effects: {
        scholarshipAward: {
          year: 4,
          scoreBaseline: 6,
          paperIds: [secondPaper.id],
        },
      },
    }).nextState;
    expect(secondAwardState.scholarshipState.claimedPaperIds).toEqual([firstPaper.id, secondPaper.id]);

    const thirdApplication = createScholarshipEvent({
      ...secondAwardState,
      year: 5,
      totalResearchScore: 8,
      externalPublications: [firstPaper, secondPaper],
    }, () => 0);
    const thirdScoreEvent = thirdApplication.choices[0]?.effects.enqueueEvents?.[0];
    const thirdResultEvent = resolveScholarshipApplication({ ...secondAwardState, year: 5, totalResearchScore: 8 }, thirdScoreEvent!.choices[0]!.effects.fixedEventResolution!, () => 0).enqueueEvents![0]!;
    expect(thirdScoreEvent?.description).toContain("这次能计入 2 分");
    expect(thirdResultEvent?.choices[0]?.effects.scholarshipAward).toBeUndefined();
  });

  it("does not reserve non-first-author papers for scholarship claims", () => {
    const firstAuthor = createGrantedPublishedPaper(12, 0, { target: "B", acceptedScore: 2 });
    const nonFirstAuthor = createGrantedPublishedPaper(12, 1, {
      target: "A",
      acceptedScore: 4,
      nonFirstAuthor: true,
    });
    const event = createScholarshipEvent(playingState({
      year: 2,
      month: 2,
      totalMonths: 14,
      totalResearchScore: 2,
      externalPublications: [firstAuthor, nonFirstAuthor],
    }), () => 0);
    const scoreEvent = event.choices[0]?.effects.enqueueEvents?.[0];
    const resultEvent = resolveScholarshipApplication(playingState({ year: 2, month: 2, totalResearchScore: 2, externalPublications: [firstAuthor, nonFirstAuthor] }), scoreEvent!.choices[0]!.effects.fixedEventResolution!, () => 0).enqueueEvents![0]!;
    const award = resultEvent?.choices[0]?.effects.scholarshipAward;
    expect(award?.paperIds).toEqual([firstAuthor.id]);
    expect(award?.paperIds).not.toContain(nonFirstAuthor.id);
  });

  it("fixes winter envelopes at two and VALSE ideas at five", () => {
    const state = playingState();
    const rolls = [0, 0.34, 0.67];
    const envelopes = rolls.map((roll) => resolveWinterVacationFixedEvent(
      state,
      { kind: "winter-vacation-rest" },
      () => roll,
    )?.outcome);
    expect(envelopes).toEqual([
      expect.stringContaining("金币 +2"),
      expect.stringContaining("金币 +2"),
      expect.stringContaining("金币 +2"),
    ]);

    const ideas = rolls.map((roll) => resolveCcigFixedEvent(
      state,
      { kind: "ccig-activity-listen" },
      () => roll,
    ).outcome);
    expect(ideas).toEqual([
      expect.stringContaining("+5"),
      expect.stringContaining("+5"),
      expect.stringContaining("+5"),
    ]);
  });

  it.each(getRoleOptions())("冬季红包不再包含角色专属加成：$id", (role) => {
    for (const branchRoll of [0, 0.34, 0.67]) {
      const resolve = (selectedRoleId: GameState["selectedRoleId"]) => {
        const rolls = [branchRoll, 0.99];
        return resolveWinterVacationFixedEvent(
          playingState({ selectedRoleId }),
          { kind: "winter-vacation-rest" },
          () => rolls.shift() ?? 0.99,
        );
      };
      const result = resolve(role.id);
      const baseline = resolve("normal");
      expect(result?.outcome).toEqual(baseline?.outcome);
      expect(result?.enqueueEvents).toEqual(baseline?.enqueueEvents);
      expect(result?.enqueueEvents?.[0]?.choices[0]?.effects.money).toBe(2);
    }
  });

  it.each([false, true])("uses winter probabilities 30/30/40 with lover %s", (active) => {
    const initial = playingState();
    const state = { ...initial, loverState: { ...initial.loverState, active } };
    const counts = [0, 0, 0];
    for (let sample = 0; sample < 100; sample += 1) {
      const roll = sample / 100;
      const result = resolveWinterVacationFixedEvent(state, { kind: "winter-vacation-rest" }, () => roll)!.enqueueEvents![0]!;
      const index = roll < 0.3 ? 0 : roll < 0.6 ? 1 : 2;
      counts[index]! += 1;
      const condition = ["同学重逢（30%）", "家庭聚餐（30%）", "居家休息（40%）"][index]!;
      expect(result.description).toContain(`条件：${condition}`);
      expect(result.description).not.toMatch(/分支|1\/3|抵抗概率/u);
      expect(result.choices[0]!.effects.money).toBe(index === 1 && active ? 4 : 2);
    }
    expect(counts).toEqual([30, 30, 40]);
  });

  it.each([[5, 0, 1], [6, 0.1, 0.8], [6, 0.9, 0.8], [12, 0.9, 0.6], [18, 0.9, 0.4], [20, 0.9, 0]])(
    "settles reunion social %s exactly once without consuming unused roll %s",
    (social, unusedRoll, gain) => {
      const initial = playingState();
      const state = { ...initial, player: { ...initial.player, social, san: 10 } };
      const rolls = [0.1, unusedRoll];
      const random = vi.fn(() => rolls.shift() ?? 0);
      const resolution = resolveWinterVacationFixedEvent(state, { kind: "winter-vacation-rest" }, random)!;
      expect(resolution.nextState).toBe(state);
      expect(random).toHaveBeenCalledTimes(1);
      const result = resolution.enqueueEvents![0]!;
      expect(result.description).toContain(`社交 +${gain}`);
      expect(result.description).not.toContain("抵抗概率");
      const settled = applyChoiceEffectsToState(state, result.choices[0]!).nextState;
      expect(settled.player.social).toBe(social + gain);
      expect(settled.player.money).toBe(state.player.money + 2);
      expect(settled.player.san).toBe(12);
      expect(random).toHaveBeenCalledTimes(1);
    },
  );

  it("adds a settlement block to fixed vacation and annual numeric results", () => {
    const winter = resolveWinterVacationFixedEvent(
      playingState(),
      { kind: "winter-vacation-rest" },
      () => 0,
    );
    expect(winter?.enqueueEvents?.[0]?.description).toContain("机制结算");
    expect(winter?.enqueueEvents?.[0]?.description).toContain("金币 +2");
    expect(winter?.enqueueEvents?.[0]?.description).toContain("SAN +");

    const summer = resolveSummerVacationFixedEvent(
      playingState({ month: 11 }),
      { kind: "summer-vacation-travel" },
      () => 0,
    );
    expect(summer?.enqueueEvents?.[0]?.description).toContain("机制结算");
    expect(summer?.enqueueEvents?.[0]?.description).toContain("金币 -3");

    const yearSummary = resolveYearSummaryFixedEvent(
      playingState({ month: 11 }),
      { kind: "year-summary-sleep" },
      () => 0,
    );
    expect(yearSummary?.enqueueEvents?.[0]?.description).toContain("机制结算");
    expect(yearSummary?.enqueueEvents?.[0]?.description).toContain("SAN +5");
  });

  it("separates VALSE travel preparation from on-site activity choices", () => {
    const state = playingState();
    const settlementItems = ["导师报销", "导师好感 -1"];
    const confirmation = createCcigAttendResultEvent(state, "advisor", settlementItems);
    const activity = createCcigActivityEvent(state, "advisor", settlementItems);

    expect(confirmation.description).toContain("车票和住宿");
    expect(confirmation.description).not.toContain("签到区");
    expect(confirmation.description).not.toContain("分论坛");
    expect(activity.description).toContain("签到处");
    expect(activity.description).toContain("海报区");
    expect(activity.title).toBe("VALSE活动");
    const activityDecision = activity.choices[0]?.effects.enqueueEvents?.[0];
    for (const event of [activity, activityDecision!]) {
      expect(event.description).not.toMatch(/导师报销|导师好感 -1|机制结算|结果：/u);
    }
    expect(activity.chainId).not.toBe(confirmation.chainId);
  });

  it("offers a poster activity for the strongest published first-author A paper", () => {
    const weakerPaper = createGrantedPublishedPaper(17, 0, {
      title: "较早的 A 类论文",
      target: "A",
      acceptedScore: 100,
    });
    const strongerPaper = createGrantedPublishedPaper(17, 1, {
      title: "准备展示的 A 类论文",
      target: "A",
      acceptedScore: 60,
    });
    const coauthorPaper = createGrantedPublishedPaper(17, 2, {
      title: "合作 A 类论文",
      target: "A",
      acceptedScore: 90,
      nonFirstAuthor: true,
    });
    weakerPaper.publication!.effectiveScore = 30;
    let state: GameState = {
      ...playingState(),
      player: { ...createInitialState().player, san: 10 },
      externalPublications: [weakerPaper, strongerPaper, coauthorPaper],
      publicationTalentState: {
        claimedIds: ["first-paper", "first-a-or-journal", "first-coauthor-paper", "first-coauthor-a"],
      },
    };
    const activity = createCcigActivityEvent(state, "advisor", ["导师报销"]);
    const activityDecision = activity.choices[0]?.effects.enqueueEvents?.[0];
    const posterChoice = activityDecision?.choices.find((choice) => choice.label === "海报展示");

    expect(activityDecision?.description).toContain("准备展示的 A 类论文");
    expect(posterChoice?.outcome).toContain("论文宣传倍率 +25%");
    state = {
      ...state,
      eventQueue: [createEventQueueItem(activityDecision!, 1)],
    };
    state = dispatchAction(state, "resolve-event", {
      eventId: activityDecision!.id,
      eventChoiceId: posterChoice?.id,
    });

    expect(state.player.san).toBe(10);
    expect(state.externalPublications[1]?.publication?.promotionMultiplier).toBe(1);
    expect(state.externalPublications[1]?.publication?.posterExposed).not.toBe(true);
    expect(state.eventQueue[0]?.description).toContain("论文宣传倍率 +25%");
    expect(state.eventQueue[0]?.description).not.toContain("条件：展示论文");

    const resultEvent = state.eventQueue[0]!;
    state = dispatchAction(state, "resolve-event", {
      eventId: resultEvent.id,
      eventChoiceId: resultEvent.choices[0]?.id,
    });

    expect(state.player.san).toBe(8);
    expect(state.externalPublications[0]?.publication?.promotionMultiplier).toBe(1);
    expect(state.externalPublications[1]?.publication?.promotionMultiplier).toBe(1.25);
    expect(state.externalPublications[1]?.publication?.posterExposed).toBe(true);
    expect(state.externalPublications[0]?.publication?.posterExposed).not.toBe(true);
    expect(state.externalPublications[2]?.publication?.promotionMultiplier).toBe(1);
    expect(state.log.some((entry) => entry.text.includes("海报展示") && entry.text.includes("宣传倍率 +25%"))).toBe(true);
  });

  it("does not show poster activity without an eligible A paper and never gates dinner by money", () => {
    const state = playingState({
      player: { ...createInitialState().player, money: 0 },
      externalPublications: [createGrantedPublishedPaper(17, 0, {
        target: "A",
        acceptedScore: 60,
        nonFirstAuthor: true,
      })],
    });
    const activity = createCcigActivityEvent(state, "self", ["自费参会"]);
    const activityDecision = activity.choices[0]?.effects.enqueueEvents?.[0];
    const dinnerChoice = activityDecision?.choices.find((choice) => choice.label === "品尝当地美食");

    expect(activityDecision?.choices.map((choice) => choice.label)).not.toContain("海报展示");
    expect(dinnerChoice).toBeDefined();
    expect(dinnerChoice?.disabledReason).toBeUndefined();
    const resolution = dinnerChoice?.effects.fixedEventResolution;
    expect(resolution).toBeDefined();
    if (!resolution) return;
    expect(resolveCcigFixedEvent(state, resolution, () => 0.99).nextState.player.money).toBe(0);
  });

  it("keeps separate VALSE histories without repeating attendance settlement in activities", () => {
    let state: GameState = {
      ...playingState({ year: 2, month: 9, totalMonths: 21 }),
      player: { ...createInitialState().player, san: 10, money: 10 },
    };
    state = { ...state, eventQueue: [createEventQueueItem(createCcigEvent(state), 1)] };

    const resolveByLabel = (label: string): void => {
      const event = state.eventQueue[0];
      const choice = event?.choices.find((item) => item.label === label);
      expect(choice).toBeDefined();
      state = dispatchAction(state, "resolve-event", { eventId: event?.id, eventChoiceId: choice?.id });
    };

    resolveByLabel("继续");
    resolveByLabel("自费参会");
    expect(state.eventQueue[0]?.description).toContain("金币 -2");
    expect(state.player.money).toBe(10);

    resolveByLabel("确定");
    expect(state.eventQueue[0]?.title).toBe("VALSE活动");
    expect(state.eventQueue[0]?.description).not.toMatch(/金币 -2|机制结算|结果：/u);
    expect(state.player.money).toBe(8);
    expect(state.eventCounters.meetingCount).toBe(1);

    resolveByLabel("继续");
    expect(state.eventQueue[0]?.description).not.toMatch(/金币 -2|机制结算|结果：/u);
    resolveByLabel("顺便旅游");
    expect(state.eventQueue[0]?.stage).toBe("result");
    expect(state.player.san).toBe(10);
    resolveByLabel("确定");

    expect(state.player.money).toBe(8);
    expect(state.player.san).toBe(14);
    expect(state.eventHistory).toHaveLength(2);
    expect(state.eventHistory[0]?.stages).toHaveLength(3);
    expect(state.eventHistory[1]?.stages).toHaveLength(3);
    expect(state.log.some((entry) => entry.text.includes("自费参会") && entry.text.includes("SAN +4"))).toBe(true);
  });

  it("ends a skipped VALSE branch without creating an activity event", () => {
    let state: GameState = playingState({ year: 2, month: 9, totalMonths: 21 });
    state = { ...state, eventQueue: [createEventQueueItem(createCcigEvent(state), 1)] };

    const resolveByLabel = (label: string): void => {
      const event = state.eventQueue[0];
      const choice = event?.choices.find((item) => item.label === label);
      expect(choice).toBeDefined();
      state = dispatchAction(state, "resolve-event", { eventId: event?.id, eventChoiceId: choice?.id });
    };

    resolveByLabel("继续");
    resolveByLabel("不去参加");
    expect(state.eventQueue[0]?.title).toContain("暂不参会");
    resolveByLabel("确定");

    expect(state.eventQueue).toHaveLength(0);
    expect(state.eventHistory).toHaveLength(1);
    expect(state.eventHistory[0]?.stages).toHaveLength(3);
    expect(state.eventHistory[0]?.stages.some((stage) => stage.title.includes("行程安排"))).toBe(false);
  });

  it("uses one-point year-summary gains and the part-time-work wording", () => {
    const state = playingState({
      player: { ...createInitialState().player, social: 7, favor: 8, money: 2 },
    });
    const choiceEvent = resolveYearSummaryFixedEvent(state, { kind: "year-summary-open" }, () => 0)?.enqueueEvents?.[0];
    expect(createYearSummaryEvent(state).title).toBe("学年总结");
    expect(choiceEvent?.choices.map((choice) => choice.label)).toEqual(["休养生息", "广交朋友", "取得导师信任", "兼职挣钱"]);
    expect(choiceEvent?.choices.map((choice) => choice.label)).not.toContain("外出实习");

    const socialResult = resolveYearSummaryFixedEvent(state, { kind: "year-summary-social" }, () => 0.99);
    const favorResult = resolveYearSummaryFixedEvent(state, { kind: "year-summary-favor" }, () => 0.99);
    const partTimeResult = resolveYearSummaryFixedEvent(state, { kind: "year-summary-part-time" }, () => 0);
    expect(socialResult?.enqueueEvents?.[0]?.choices[0]?.effects.social).toBe(0.8);
    expect(favorResult?.enqueueEvents?.[0]?.choices[0]?.effects.favor).toBe(0.8);
    expect(partTimeResult?.outcome).toContain("兼职攒下一笔钱");
    expect(partTimeResult?.enqueueEvents?.[0]?.choices[0]?.effects.money).toBe(3);
  });

  it("uses the V2 stat scale for year-summary reflection hints", () => {
    const rested = playingState({
      player: { ...createInitialState().player, san: 20, favor: 1 },
    });
    const restedChoice = resolveYearSummaryFixedEvent(rested, { kind: "year-summary-open" }, () => 0)?.enqueueEvents?.[0];
    expect(restedChoice?.description).toContain("这一年倒没把精神熬垮");
    expect(restedChoice?.description).not.toContain("最近看几行字都累");
    expect(restedChoice?.description).toContain("见老师居然还是这么拘谨");

    const exhausted = playingState({
      player: { ...createInitialState().player, san: 5, favor: 6 },
    });
    const exhaustedChoice = resolveYearSummaryFixedEvent(exhausted, { kind: "year-summary-open" }, () => 0)?.enqueueEvents?.[0];
    expect(exhaustedChoice?.description).toContain("眼前的字又有点发花");
    expect(exhaustedChoice?.description).toContain("替老师分担杂事");
  });
});
