import { gameRandom } from "./v2-game-random";
import { randomOutcome } from "./v2-event-choice-random";
import { r71Text, usesGameplayRulesFrom } from "./v2-rule-context";
import { previewPlayerAttributeChange } from "./v2-player-attributes";
import { formatEventSanPaymentText } from "./v2-event-player-effects";
import { formatTierResistedOutcome, formatActualSanChange, getActualSanChange, getTierResistedNarrative } from "./v2-sanity-rules";
import {
  appendMechanismSettlement,
  applyStateMutation,
  createFixedEvent,
  drawInclusiveInt,
  type FixedResolutionResult,
  type RandomRollProvider,
} from "./v2-fixed-events-shared";
import type {
  FixedEventResolution,
  GameState,
  PendingEvent,
  TeachersDayGiftId,
} from "./v2-types";

interface TeachersDayGiftDefinition {
  id: TeachersDayGiftId;
  name: string;
  choiceLabel: string;
  amountText: string;
  highFavorHint: string;
  lowFavorHint: string;
  resultDescription: string[];
}

const TEACHERS_DAY_GIFTS: readonly TeachersDayGiftDefinition[] = [
  {
    id: "tea",
    name: "茶叶",
    choiceLabel: "送茶叶",
    amountText: "一盒茶叶",
    get highFavorHint() { return `同学推荐了一盒茶叶，标价 1 金币。你想起老师桌上的茶杯，${r71Text("要是拎着这盒茶叶去办公室", "拎着它去办公室")}，连开场白都有了。`; },
    lowFavorHint: "同学推荐了一盒茶叶，标价 1 金币。你放大照片看了看，脑子里全是论文题目，老师爱喝哪种茶却一点也想不起来。",
    resultDescription: [
      "下午，你拎着茶叶敲开办公室的门，等导师从论文前抬头，递上盒子：“老师，教师节快乐！🍵给您带了盒茶叶。”",
      "导师接过盒子：“谢谢你的心意。”你说了声“不打扰您了”，带上门。回工位才发现，😅空袋子还攥在手里。",
    ],
  },
  {
    id: "mooncake",
    name: "月饼",
    choiceLabel: "送月饼",
    amountText: "一盒月饼",
    highFavorHint: "店里的月饼礼盒标着 1 金币。看着包装上的月亮，你连“提前祝中秋快乐”都想好了。",
    lowFavorHint: "月饼礼盒要花 1 金币。你在心里试了一句“老师，尝尝这个”，比刚才想的那段正式祝词顺口多了。",
    resultDescription: [
      "你拎着一盒月饼来到办公室，等导师回完邮件，再递上盒子：“老师，教师节快乐！给您带了盒月饼，🥮尝尝看。”",
      "导师接过盒子，向你道谢。你回了句“不客气”，又寒暄几句便告辞，😌没有把节日问候聊成一场临时汇报。",
    ],
  },
  {
    id: "flower",
    name: "鲜花",
    choiceLabel: "送鲜花",
    amountText: "一束鲜花",
    highFavorHint: "花店里的一束鲜花要 1 金币。想到老师得从那堆资料旁腾个位置放花，你忍不住笑了。",
    lowFavorHint: "花店里的一束鲜花要 1 金币。花是挺好看，可一想到要捧着它穿过走廊，你先有点不好意思了。",
    resultDescription: [
      "你捧着一束鲜花来到办公室，正好碰见导师整理课件。你把花递过去：“老师，教师节快乐！💐给您带了束花。”",
      "导师向你道谢，腾出桌角放好花束。你看着花挨着一摞资料摆好，忽然觉得这间总让人惦记进度的办公室，😊也有了点过节的样子。",
    ],
  },
] as const;

function getTeachersDayGift(giftId: TeachersDayGiftId | undefined): TeachersDayGiftDefinition | null {
  return TEACHERS_DAY_GIFTS.find((gift) => gift.id === giftId) ?? null;
}

export function getTeachersDayErrandPercent(state: GameState): number {
  return usesGameplayRulesFrom("20261018-r7")
    ? 50
    : Math.min(100, 40 + (state.eventCounters.teachersDayErrandCount ?? 0) * 10);
}

function getTeachersDayMessageHint(state: GameState): string {
  if (state.player.favor >= 6) {
    return "和老师聊得熟了，问候也能接上研究想法。有空也许会聊新思路，忙起来可能只回一句谢谢。";
  }
  if (usesGameplayRulesFrom("20261018-r7")) {
    return "待报销的票据还在，老师也许会顺口叫你搭把手，也可能只回一句谢谢；两种回复各占一半。";
  }
  if (state.eventCounters.teachersDayErrandCount > 0) {
    return getTeachersDayErrandPercent(state) >= 100
      ? "财务处的路你已经走熟了，老师也叫顺口了。如今你一发消息，老师就想起还有报销材料等你送。"
      : "报销材料送得妥当，老师渐渐叫顺了口。你看着聊天框，隐约觉得这句祝福又要换来一趟财务处。";
  }
  return "待报销的票据还在，老师也许会顺口叫你搭把手，也可能只回一句谢谢。";
}

function drawTeachersDayGift(getRoll: RandomRollProvider): TeachersDayGiftDefinition {
  return TEACHERS_DAY_GIFTS[drawInclusiveInt(0, TEACHERS_DAY_GIFTS.length - 1, getRoll)]
    ?? TEACHERS_DAY_GIFTS[0];
}

function createTeachersDayResultEvent(params: {
  state: GameState;
  resultId: string;
  resultTitle: string;
  description: string;
  settlement: string;
  buttonLabel: string;
  outcome: string;
}): PendingEvent {
  return createFixedEvent({
    id: `teachers-day-result-${params.resultId}-y${params.state.year}-m${params.state.month}`,
    title: `教师节 ➜ 你的选择 ➜ ${params.resultTitle}`,
    description: appendMechanismSettlement(params.description, params.settlement),
    chainId: "teachers-day",
    stage: "result",
    completionLog: params.outcome,
    choices: [
      {
        id: `teachers-day-finish-${params.resultId}-y${params.state.year}-m${params.state.month}`,
        label: params.buttonLabel,
        outcome: params.outcome,
        effects: {},
      },
    ],
  });
}

function createTeachersDayChoiceEvent(
  state: GameState,
  gift: TeachersDayGiftDefinition,
): PendingEvent {
  const noGiftHint = state.player.favor >= 6
    ? "上一条聊天还是讨论实验。写下“教师节快乐”，总算有句话和进度没关系。"
    : "聊天记录几乎全是“收到”。打好“教师节快乐”，想再添点什么，憋了半天还是这五个字最顺口。";
  const giftHint = state.player.favor >= 6 ? gift.highFavorHint : gift.lowFavorHint;
  const stampHint = state.player.favor >= 6
    ? "还有套邮票，要 3 金币。图案让你多看两眼，价格又让你一顿：这份心意还真挺郑重。"
    : "还有套邮票，要 3 金币。你排练起递给老师时该说什么，越想越像在准备一次汇报。";

  return createFixedEvent({
    id: `teachers-day-choice-y${state.year}-m${state.month}`,
    title: "教师节 ➜ 你的选择",
    description: [
      `${noGiftHint}💬${getTeachersDayMessageHint(state)}`,
      `${giftHint}🎁${stampHint}`,
    ].join("\n\n"),
    chainId: "teachers-day",
    stage: "act2",
    choices: [
      {
        id: `teachers-day-message-y${state.year}-m${state.month}`,
        label: "发祝福",
        ...randomOutcome(),
        outcome: "你选择先发一条节日祝福。",
        effects: {
          fixedEventResolution: { kind: "teachers-day-message" },
        },
      },
      {
        id: `teachers-day-gift-${gift.id}-y${state.year}-m${state.month}`,
        label: gift.choiceLabel,
        outcome: `你准备送${gift.amountText}表示心意。`,
        effects: {
          fixedEventResolution: {
            kind: "teachers-day-gift",
            teachersDayGift: gift.id,
          },
        },
      },
      {
        id: `teachers-day-stamp-y${state.year}-m${state.month}`,
        label: "送邮票",
        outcome: "你准备送一套邮票表示心意。",
        effects: {
          fixedEventResolution: { kind: "teachers-day-stamp" },
        },
      },
    ],
  });
}

export function createTeachersDayEvent(
  state: GameState,
  getRoll: RandomRollProvider = gameRandom,
  giftId?: TeachersDayGiftId,
): PendingEvent {
  const gift = getTeachersDayGift(giftId) ?? drawTeachersDayGift(getRoll);
  const event = createFixedEvent({
    id: `teachers-day-y${state.year}-m${state.month}`,
    title: "教师节",
    description: [
      "9 月 10 日一早，你打开实验室群，满屏都是“教师节快乐”。📱还没翻到底，同学又发来消息，问今天去不去办公室，有没有准备小礼物。",
      "导师在群里回了句“谢谢大家”，后面又跟上几条祝福。你看着不断刷新的消息，💭也想起自己该说点什么。",
    ].join("\n\n"),
    chainId: "teachers-day",
    choices: [
      {
        id: `teachers-day-continue-y${state.year}-m${state.month}`,
        label: "继续",
        outcome: "你开始认真权衡这次教师节该怎么处理。",
        effects: {
          enqueueEvents: [createTeachersDayChoiceEvent(state, gift)],
        },
      },
    ],
  });
  return {
    ...event,
    teachersDayPreview: { giftId: gift.id },
    choices: event.choices.map((choice) => ({
      ...choice,
      effects: {
        ...choice.effects,
        enqueueEvents: choice.effects.enqueueEvents?.map((followUp) => ({
          ...followUp,
          teachersDayPreview: { giftId: gift.id },
        })),
      },
    })),
  };
}

export function getTeachersDayResultPreviews(state: GameState, resolution: FixedEventResolution): PendingEvent[] {
  if (resolution.kind !== "teachers-day-message" && resolution.kind !== "teachers-day-gift" && resolution.kind !== "teachers-day-stamp") return [];
  return [0, 0.499999, 0.999999].flatMap((roll) => (
    resolveTeachersDayFixedEvent(structuredClone(state), resolution, () => roll).enqueueEvents ?? []
  ));
}

export function resolveTeachersDayFixedEvent(
  state: GameState,
  resolution: FixedEventResolution,
  getRoll: RandomRollProvider,
): FixedResolutionResult {
  switch (resolution.kind) {
    case "teachers-day-message": {
      const errandPercent = getTeachersDayErrandPercent(state);
      const highFavor = state.player.favor >= 6;
      const branchRoll = getRoll();
      if (highFavor && branchRoll < 0.5) {
        const ideaBonus = 4;
        const outcome = `教师节祝福：下次想 idea +${ideaBonus}。`;
        return {
          nextState: applyStateMutation(state, { temporaryIdeaBonus: ideaBonus }, "教师节"),
          outcome,
          enqueueEvents: [createTeachersDayResultEvent({
            state,
            resultId: "message-idea",
            resultTitle: "导师来电",
            description: [
              "你发微信：“老师，教师节快乐！祝您身体健康，工作顺利！”没多久，📞导师打来了电话。",
              "“谢谢！正好有个想法跟你聊聊。”你赶紧拿便签记了几行。挂断后誊一遍，发现几个问题连起来了，💡连随手画的箭头都有了用处。",
            ].join("\n\n"),
            settlement: `条件：导师好感 ≥ 6；分享想法（50%）\n结果：下次想 idea +${ideaBonus}`,
            buttonLabel: "期待明天",
            outcome,
          })],
        };
      }
      if (!highFavor && branchRoll < errandPercent / 100) {
        const sanChange = getActualSanChange(-3, state.month, state.eventSupport, state.buffs);
        const sanSummary = formatEventSanPaymentText(formatActualSanChange(-3, state.month, state.eventSupport, state.buffs), state, { san: sanChange });
        const favorResult = previewPlayerAttributeChange(state, "favor", 1);
        const favorChange = favorResult.effectiveChange;
        const favorNarrative = getTierResistedNarrative("导师好感", 1, favorResult);
        return {
          nextState: {
            ...applyStateMutation(state, { san: sanChange, favor: favorChange, rawFavor: 1 }),
            eventCounters: {
              ...state.eventCounters,
              teachersDayErrandCount: (state.eventCounters.teachersDayErrandCount ?? 0) + 1,
            },
          },
          outcome: `报销跑腿：${sanSummary}｜${formatTierResistedOutcome("导师好感", 1, favorResult)}。`,
          enqueueEvents: [createTeachersDayResultEvent({
            state,
            resultId: "message-errand",
            resultTitle: "导师请求",
            description: [
              "你发微信：“老师，教师节快乐！”导师回复：“谢谢。正好有份报销材料，🧾下午帮我送到财务处吧。”",
              "你拿齐材料，在财务处排了快一个小时，回来向导师报了受理情况。窗外的天已经暗下来了。只是发了句祝福，😮‍💨怎么半个下午也跟着送出去了。" + favorNarrative,
            ].join("\n\n"),
            settlement: [
              `条件：导师好感 < 6；报销跑腿（${errandPercent}%）`,
              `结果：${sanSummary}`,
              `结果：${formatTierResistedOutcome("导师好感", 1, favorResult)}`,
              ...(!usesGameplayRulesFrom("20261018-r7") && errandPercent < 100
                ? [`报销跑腿 ${errandPercent}%→${Math.min(100, errandPercent + 10)}%`] : []),
            ].join("\n"),
            buttonLabel: "认命",
            outcome: `报销跑腿：${sanSummary}｜${formatTierResistedOutcome("导师好感", 1, favorResult)}。`,
          })],
        };
      }

      return {
        nextState: state,
        outcome: "教师节祝福：导师回复祝福，本次没有额外安排。",
        enqueueEvents: [createTeachersDayResultEvent({
          state,
          resultId: "message-plain",
          resultTitle: "简单祝福",
          description: [
            "你发了条微信：“老师，教师节快乐！”过了一会儿，导师回复：“谢谢，💬新学期加油。”",
            "你敲了几句新学期的打算，想想又删掉，最后只回了“谢谢老师”。😅聊天框安静下来，你把手机放到一边，桌上的资料还摊在刚才那一页。",
          ].join("\n\n"),
          settlement: `条件：导师好感 ${highFavor ? "≥" : "<"} 6；普通回复（${highFavor ? 50 : 100 - errandPercent}%）\n结果：无事发生`,
          buttonLabel: "继续",
          outcome: "教师节祝福：无事发生。",
        })],
      };
    }
    case "teachers-day-gift": {
      const gift = getTeachersDayGift(resolution.teachersDayGift);
      if (!gift) {
        return {
          nextState: state,
          outcome: "教师节礼物信息无效。",
        };
      }
      const favorResult = previewPlayerAttributeChange(state, "favor", 1);
      const favorChange = favorResult.effectiveChange;
      const favorNarrative = getTierResistedNarrative("导师好感", 1, favorResult);
      return {
        nextState: applyStateMutation(state, {
          favor: favorChange, rawFavor: 1,
          money: -1,
        }),
        outcome: `送${gift.name}：金币 -1｜${formatTierResistedOutcome("导师好感", 1, favorResult)}。`,
        enqueueEvents: [createTeachersDayResultEvent({
          state,
          resultId: `gift-${gift.id}`,
          resultTitle: "礼物送达",
          description: gift.resultDescription.join("\n\n") + favorNarrative,
          settlement: [
            "结果：金币 -1",
            `结果：${formatTierResistedOutcome("导师好感", 1, favorResult)}`,
          ].join("\n"),
          buttonLabel: "继续",
          outcome: `送${gift.name}：金币 -1｜${formatTierResistedOutcome("导师好感", 1, favorResult)}。`,
        })],
      };
    }
    case "teachers-day-stamp": {
      const favorResult = previewPlayerAttributeChange(state, "favor", 2);
      const favorChange = favorResult.effectiveChange;
      const favorNarrative = getTierResistedNarrative("导师好感", 2, favorResult);
      const outcome = `送邮票：金币 -3｜${formatTierResistedOutcome("导师好感", 2, favorResult)}。`;
      return {
        nextState: applyStateMutation(state, { favor: favorChange, rawFavor: 2, money: -3 }),
        outcome,
        enqueueEvents: [createTeachersDayResultEvent({
          state,
          resultId: "stamp",
          resultTitle: "邮票送达",
          description: [
            "你选好一套邮票，装进保护袋，下午带到办公室。✉️“老师，教师节快乐！”你把邮票递过去，简单介绍了一下图案。",
            "导师接过来翻看，向你道谢。你原本准备了一段祝福，临到面前只说出一句“希望您喜欢”，😳说完自己也有点不好意思。" + favorNarrative,
          ].join("\n\n"),
          settlement: [
            "结果：金币 -3",
            `结果：${formatTierResistedOutcome("导师好感", 2, favorResult)}`,
          ].join("\n"),
          buttonLabel: "继续",
          outcome,
        })],
      };
    }
    default:
      return {
        nextState: state,
        outcome: "教师节固定事件结算完成。",
      };
  }
}
