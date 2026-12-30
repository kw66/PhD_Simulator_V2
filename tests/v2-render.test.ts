import { describe, expect, it, vi } from "vitest";

import { renderApp as renderAppWithAnimations } from "../src/app/v2-render";
import { getPlayHelpContext } from "../src/app/v2-play-help";
import type { PlayRenderUiState } from "../src/app/v2-render-types";
import { buildBuffDisplayBuckets } from "../src/app/v2-render-buffs";
import { buildFutureTodoPreviewItems, renderRelationTalentCard } from "../src/app/v2-render-play";
import { createDefaultAccountProfile } from "../src/core/v2-lobby";
import { getRoleOptions } from "../src/core/v2-progression";
import { EXTREME_CURSE } from "../src/core/v2-curse-difficulty";
import { isCursedRole } from "../src/core/v2-curse-system";
import { createAiShopState, getAiModelForTotalMonths } from "../src/core/v2-ai-shop";
import { activateInternship, activateRemoteInternship } from "../src/core/v2-internship-system";
import { createCustomFellowProgressProfile, getFellowName, getFellowResearchTopic, getFellowRoleLabel } from "../src/core/v2-fellow-progression";
import { getFellowDiscussionSanCost } from "../src/core/v2-fellow-actions";
import { activateLover, getLoverName } from "../src/core/v2-lover-system";
import { LOVER_ROUTES, advanceLoverMonth, getLoverNextReward, getLoverRouteCost } from "../src/core/v2-lover-progression";
import { pickStableRandomName } from "../src/core/v2-random-name";
import { createConferenceScholarContact } from "../src/core/v2-conference-contacts";
import { createInitialState, dispatchAction } from "../src/core/v2-engine";
import { getConferenceInfo, getConferenceLocation } from "../src/core/v2-conference-catalog";
import { createEventQueueItem } from "../src/core/v2-event-queue";
import { createTeachersDayEvent, resolveTeachersDayFixedEvent } from "../src/core/v2-fixed-events-teachers-day";
import { createCcigActivityDecisionEvent } from "../src/core/v2-fixed-events-ccig-activity-events";
import { createRandomEventById } from "../src/core/v2-random-event-router";
import { createIllnessRandomEvent } from "../src/core/v2-random-events-core-health";
import { buildJointTrainingContext, createJointTrainingAct1 } from "../src/core/v2-joint-training-events";
import { createPhdDecisionEvent } from "../src/core/v2-phd-decision-event";
import { createScholarshipEvent, resolveScholarshipApplication } from "../src/core/v2-fixed-events-scholarship";
import { collectThesisEventForMonth } from "../src/core/v2-monthly-thesis-events";
import { createAdvancedConferenceActivityOptions } from "../src/core/v2-conference-activity-advanced-options";
import { createConferenceActivityResult } from "../src/core/v2-conference-activity-events";
import { buildConferenceDecisionEventsForAcceptedPapers } from "../src/core/v2-conference-events";
import { attachPaperPublication } from "../src/core/v2-publication-rules";
import { createDraftPaper } from "../src/core/v2-paper-rules";
import { addPaperCollaboration } from "../src/core/v2-paper-collaboration";
import { createJournalFeeEvent } from "../src/core/v2-journal-fee-events";
import { getRoleLobbyAchievementDefinitions, getAllAchievementDefinitions } from "../src/core/v2-role-lobby-meta";
import { getAchievementDisplayPages } from "../src/core/v2-lobby";
import { createDebugBuffs } from "../src/core/v2-debug-tools";
import { animationNumberAttributes, renderAnimatedAttributeNumber, renderAnimatedNumber } from "../src/app/v2-render-animation";
import type { AdvisorGrantId, GameState, PendingEvent, RelationshipKind } from "../src/core/v2-types";

function renderApp(...args: Parameters<typeof renderAppWithAnimations>): string {
  return renderAppWithAnimations(args[0], args[1], { activeRoleRailView: "achievements", ...args[2] })
    .replace(/<span class="rel-inline-icon" aria-hidden="true">[^<]*<\/span>/g, "")
    .replace(/<span class="animated-number" data-animate-key="[^"]*" data-animate-number="[^"]*"(?: data-animate-format="attribute")?>([^<]*)<\/span>/g, "$1")
    .replace(/ data-animate-(?:key|number|bar)="[^"]*"/g, "");
}

function getHelpText(uiState: PlayRenderUiState): string {
  return getPlayHelpContext(uiState).pages.map((page) => page.summary + page.body).join("\n")
    .replace(/<[^>]*>/g, "").replace(/\s+/g, "");
}

function createPublishedPaper(
  index: number,
  title: string,
  target: "A" | "B" | "C" | null,
  acceptedScore: number,
  citations: number,
  effectiveScore = acceptedScore,
  nonFirstAuthor = false,
) {
  const published = attachPaperPublication(
    {
      ...createDraftPaper(1, index),
      title,
      status: "published",
      target,
      submittedIdea: acceptedScore,
      submittedExperiment: 0,
      submittedWriting: 0,
    },
    1.5,
  );
  if (!published.publication) throw new Error("测试论文未生成发表信息");

  return {
    ...published,
    nonFirstAuthor,
    publication: {
      ...published.publication,
      citations,
      effectiveScore,
    },
  };
}

function createAdmittedTestState() {
  let state = dispatchAction(createInitialState(), "start-game", { roleId: "normal" });
  state = dispatchAction(state, "resolve-event", {
    eventChoiceId: "before-grad-school-open-advisor-info",
  });
  state = dispatchAction(state, "resolve-event", {
    eventChoiceId: "before-grad-school-confirm",
  });
  return dispatchAction(state, "resolve-event", {
    eventChoiceId: "before-grad-school-finish",
  });
}

function createEnrolledTestState() {
  return dispatchAction(createAdmittedTestState(), "next-month");
}

function getShopCardHtml(html: string, itemName: string): string {
  const marker = `<strong class="shop-item-name">${itemName}</strong>`;
  const markerIndex = html.indexOf(marker);
  if (markerIndex < 0) return "";
  const cardStart = html.lastIndexOf("<article", markerIndex);
  const cardEnd = html.indexOf("</article>", markerIndex);
  return cardStart >= 0 && cardEnd >= 0 ? html.slice(cardStart, cardEnd + "</article>".length) : "";
}

function getPaperSlotCardHtml(html: string, slotIndex: number): string {
  const marker = `data-paper-slot-index="${slotIndex}"`;
  const markerIndex = html.indexOf(marker);
  if (markerIndex < 0) return "";
  const cardStart = html.lastIndexOf("<article", markerIndex);
  const cardEnd = html.indexOf("</article>", markerIndex);
  return cardStart >= 0 && cardEnd >= 0 ? html.slice(cardStart, cardEnd + "</article>".length) : "";
}

function getTalentCardHtml(html: string, talentId: string): string {
  const markerIndex = html.indexOf(`data-talent-item-id="${talentId}"`);
  if (markerIndex < 0) return "";
  const cardStart = html.lastIndexOf("<article", markerIndex);
  const cardEnd = html.indexOf("</article>", markerIndex);
  return cardStart >= 0 && cardEnd >= 0 ? html.slice(cardStart, cardEnd + "</article>".length) : "";
}

function getRelationshipCardHtml(html: string, type: RelationshipKind): string {
  const markerIndex = html.indexOf(`data-relationship-type="${type}"`);
  if (markerIndex < 0) return "";
  const cardStart = html.lastIndexOf("<article", markerIndex);
  const cardEnd = html.indexOf("</article>", markerIndex);
  return cardStart >= 0 && cardEnd >= 0 ? html.slice(cardStart, cardEnd + "</article>".length) : "";
}

function createRelationshipCardTestState(taskUsedThisMonth = false): GameState {
  const state = dispatchAction(createAdmittedTestState(), "next-month");
  return {
    ...state,
    totalMonths: 12,
    selectedAdvisorName: "李旭霖",
    player: { ...state.player, social: 6, favor: 3 },
    relationshipState: {
      ...state.relationshipState,
      unlockedSlots: 5,
      occupiedSlots: 4,
      advisorCount: 1,
      seniorCount: 1,
      juniorCount: 1,
      peerCount: 1,
      loverCount: 1,
    },
    advisorProgressState: {
      ...state.advisorProgressState,
      researchAccumulation: 7,
      funding: 4,
    },
    fellowProgressState: (["senior", "junior", "peer"] as const).map((type) => ({
      ...createCustomFellowProgressProfile({
        type,
        gender: "female",
        name: { senior: "小明", junior: "小李", peer: "小刚" }[type],
        startTotalMonths: 4,
        research: 7,
        affinity: 4,
      }),
      taskProgress: 15,
      taskUsedThisMonth,
    })),
    loverState: {
      ...state.loverState,
      active: true,
      name: "林知远",
      type: "smart",
      gender: "female",
      startTotalMonths: 4,
    },
    loverProgressState: {
      ...state.loverProgressState,
      active: true,
      research: 7,
      intimacy: 4,
      taskProgress: 25,
      taskMax: 100,
      relationProgress: 14,
      relationMax: 40,
      canInteract: true,
      taskUsedThisMonth,
      routes: {
        play: { progress: 25, completed: 0 },
        study: { progress: 60, completed: 1 },
        shopping: { progress: 95, completed: 2 },
      },
    },
  };
}

function readAnimationNumbers(html: string): Map<string, number> {
  const entries = [...html.matchAll(/data-animate-key="([^"]+)" data-animate-number="([^"]+)"/g)];
  expect(new Set(entries.map((entry) => entry[1])).size).toBe(entries.length);
  entries.forEach((entry) => expect(Number.isFinite(Number(entry[2]))).toBe(true));
  return new Map(entries.map((entry) => [entry[1]!, Number(entry[2])]));
}

describe("v2 explicit render animation markers", () => {
  it("shows academician funding as a one-time 600 reward in cards and help", () => {
    const state = createRelationshipCardTestState();
    state.advisorProgressState.awards = [{ id: "academician", awardedYear: 2024, startYear: null, endYear: null }];
    const relationship = renderApp(state, undefined, { activePlayTab: "relationship" });
    expect(relationship).toContain("一次性科研经费+600");
    expect(relationship).not.toContain("每月经费+1");
    const help = getPlayHelpContext({ activePlayTab: "talent", activeTalentTab: "relation" })
      .pages.find((page) => page.title === "基金申请");
    expect(help).toBeDefined();
    expect(help!.body).toContain("院士需先获杰青，积累1000稳获批");
    expect(help!.body).not.toContain("当选时一次性经费+600");
    expect(getHelpText({ activePlayTab: "relationship" })).not.toContain("基金与晋升详见天赋→关系");
  });

  it.each([0, 3, 4, 7, 8])("keeps GPU level %i cost buffs and funding tooltips in sync", (gpuLevel) => {
    const state = createRelationshipCardTestState();
    state.shopState.gpuLevel = gpuLevel;
    state.papers = [{ ...createDraftPaper(state.totalMonths, 0, () => 0), idea: 10 }];
    const discount = gpuLevel >= 8 ? 2 : gpuLevel >= 4 ? 1 : 0;
    for (const internshipActive of [false, true]) {
      if (internshipActive) state.internshipState = activateRemoteInternship(state.totalMonths - 1);
      const total = Math.max(0, 3 - discount - Number(internshipActive));
      for (const funding of [...new Set([0, 1, total, 10])]) {
        state.advisorProgressState.funding = funding;
        const html = renderApp(state, undefined, { activePlayTab: "workstation" });
        const experimentButton = html.match(/<button[^>]*class="[^"]*workstation-paper-action-btn is-experiment[^"]*"[\s\S]*?<\/button>/)?.[0] ?? "";
        const advisorCost = Math.min(funding, total);
        const playerCost = total - advisorCost;
        expect(experimentButton).not.toContain("自费租卡");
        if (total === 0) expect(experimentButton).toContain("实验费用已减至0");
        else if (advisorCost > 0) expect(experimentButton).toContain(`消耗${advisorCost}导师经费`);
        if (playerCost > 0) {
          expect(experimentButton).toContain(`自付${playerCost}金币`);
          expect(experimentButton).toContain(`金币-${playerCost}`);
        } else expect(experimentButton).not.toContain("金币-");
        if (state.player.money < playerCost) {
          expect(experimentButton).toContain(`金币不足，需自付 ${playerCost}`);
          expect(experimentButton).toContain('disabled aria-disabled="true"');
          expect(experimentButton).not.toContain('data-action="research-paper"');
        } else {
          expect(experimentButton).toContain('data-action="research-paper"');
          expect(experimentButton).not.toContain("disabled");
        }
        if (discount > 0) {
          expect(html).toContain(`实验费用 -${discount}`);
          expect(html).toContain("个人显卡 · 实验减费后由科研经费支付");
        } else expect(html).not.toContain("gpu-experiment-money");
        if (internshipActive) {
          expect(html).toContain("实验费用 -1");
          expect(html).toContain("远程实习 · 剩余 3 月");
        }
      }
    }
  });

  it("shows six remote internship effects and switches between internship pages", () => {
    const state = createRelationshipCardTestState();
    state.internshipState = activateRemoteInternship(state.totalMonths);
    const getHtml = () => renderApp(state, undefined, { activePlayTab: "talent", activeTalentTab: "relation" });
    const pending = getTalentCardHtml(getHtml(), "internship");
    expect(pending.match(/class="talent-item-metric"/g)).toHaveLength(6);
    expect(pending).toContain("下月开始");
    expect(pending).toContain("导师约谈获准");
    for (const value of ["-2", "1金", "-1", "+4"]) expect(pending).toContain(`<strong>${value}</strong>`);
    expect(getHtml()).not.toContain("internship-experiment-money");
    state.totalMonths += 1;
    const activeHtml = getHtml();
    expect(getTalentCardHtml(activeHtml, "internship")).toMatch(/<span>剩余时间<\/span>\s*<strong>3个月<\/strong>/);
    expect(activeHtml).toContain("实验费用 -1");
    expect(activeHtml).toContain("远程实习 · 剩余 3 月");
    expect(getTalentCardHtml(activeHtml, "internship")).toContain("实验");
    expect(getTalentCardHtml(activeHtml, "internship")).toContain("×1");
    expect(activeHtml).not.toContain("实验总分 ×1.0");
    state.totalMonths += 2;
    expect(getTalentCardHtml(getHtml(), "internship")).toMatch(/<span>剩余时间<\/span>\s*<strong>1个月<\/strong>/);
    state.totalMonths += 1;
    expect(getTalentCardHtml(getHtml(), "internship")).toContain("未激活");
    expect(getHtml()).not.toContain("internship-experiment-money");
  });

  it("renders the separate offline internship page", () => {
    const state = createRelationshipCardTestState();
    state.internshipState = { ...activateInternship(), remainingMonths: 4, experimentMultiplier: 1.35 };
    state.totalCitations = 1000;
    const html = renderApp(state, undefined, { activePlayTab: "talent", activeTalentTab: "relation", internshipPage: 1 });
    const card = getTalentCardHtml(html, "internship");
    expect(card).toContain(state.internshipState.offer!.company);
    expect(card).toContain(state.internshipState.offer!.position);
    expect(card).toMatch(/<span>剩余时间<\/span>\s*<strong>4个月<\/strong>/);
    expect(card).toContain("剩余时间含本月 · 机制见小提示");
    for (const value of ["-5", "1金", "-2", "+5", "×1.25"]) expect(card).toContain(`<strong>${value}</strong>`);
    expect(card).toContain("大厂实习");
    expect(card).not.toContain("+x");
    expect(card).not.toContain("激活条件");
  });

  it("shows internship salary based only on first-author A papers", () => {
    const state = createRelationshipCardTestState();
    state.internshipState = activateInternship();
    state.totalCitations = 10000;
    state.papers = [{ ...createDraftPaper(1, 0), status: "published", target: "A" }];
    const card = getTalentCardHtml(renderApp(state, undefined, { activeTalentTab: "relation", internshipPage: 1 }), "internship");
    expect(card).toMatch(/<span>每月工资<\/span>\s*<strong>2金<\/strong>/);
    const help = getHelpText({ activePlayTab: "talent", activeTalentTab: "relation" });
    expect(help).toContain("每月按当时已发表的一作A类论文篇数重新计算");
    expect(help).toContain("获准后从次月起持续3个月");
    expect(help).not.toContain("总引用÷500");
  });

  it.each([[49, "GPT-7", 7], [61, "GPT-8", 8]] as const)("resolves leading multiplier and bonus templates for %s-month AI offers", (totalMonths, modelName, bonus) => {
    const state = { ...createRelationshipCardTestState(), totalMonths };
    const card = getShopCardHtml(renderAppWithAnimations(state, undefined, { activePlayTab: "shop", activeShopTab: "ai" }), modelName);
    expect(card).toContain(`<strong>×${renderAnimatedNumber("shop:ai:gpt:idea-experiment-writing-multiplier", 1.25)}</strong>`);
    expect(card).toContain(`<strong>+${renderAnimatedNumber("shop:ai:gpt:idea-experiment-writing-bonus", bonus)}分</strong>`);
    expect(card).not.toMatch(/\{[\w-]+\}/);
    expect(card).not.toContain("基础分");
  });

  it("labels advisor conditions concisely and keeps shop tabs free of hover text", () => {
    const html = renderApp(createRelationshipCardTestState(), undefined, { activePlayTab: "talent", activeTalentTab: "relation" });
    const advisor = getTalentCardHtml(html, "advisor");
    expect(advisor).toContain('<span>条件</span>');
    expect(advisor).not.toContain("晋升条件");
    for (const attribute of ["data-ui-play-tab", "data-ui-shop-tab", "data-ui-talent-tab"]) {
      const buttons = [...html.matchAll(new RegExp(`<button[^>]*${attribute}="[^"]+"[^>]*>`, "g"))];
      expect(buttons.length).toBeGreaterThan(0);
      for (const button of buttons) {
        if (attribute === "data-ui-shop-tab") expect(button[0]).not.toContain("data-tooltip=");
        else expect(button[0]).toMatch(/data-tooltip="[^"]+"/);
      }
    }
  });

  it("prepends decorative relationship icons while retaining names, labels and numeric markers", () => {
    const html = renderAppWithAnimations(createRelationshipCardTestState());
    const advisor = getRelationshipCardHtml(html, "advisor");
    const fellow = getRelationshipCardHtml(html, "senior");
    const lover = getRelationshipCardHtml(html, "lover");
    const icon = (symbol: string) => `<span class="rel-inline-icon" aria-hidden="true">${symbol}</span>`;
    expect(advisor).toContain('<strong class="rel-name">李旭霖 🎓 讲师</strong>');
    expect(advisor).not.toContain("李旭霖 / 讲师");
    expect(advisor).toContain(`${icon("📋")}在研基金<strong>`);
    expect(advisor).toContain(`${icon("💡")}科研积累</span>`);
    expect(advisor).toContain('data-relationship-tooltip data-tooltip="纵向项目满100，科研积累+10%');
    expect(advisor).toContain('>科研经费 <strong aria-label="科研经费">');
    expect(advisor).toContain(`<span class="rel-action-label">${icon("🛠️")}做横向</span>`);
    for (const card of [fellow, lover]) {
      expect(card).toContain(`<span class="rel-detail-label">${icon("💡")}科研</span>`);
      expect(card).toContain('data-animate-number="7" data-animate-format="attribute">7</span>/20');
    }
    expect(fellow).not.toContain('class="rel-known-time"');
    expect(fellow).toContain('class="rel-fellow-academic-row rel-attributes-row"');
    expect(fellow).toContain(icon("🎓"));
    expect(lover).not.toMatch(/rel-known-time|known-months/);
    expect(lover).toContain(`${icon("🎓")}第一年硕士`);
    expect(fellow).toContain(`<span class="rel-detail-label">${icon("🤝")}默契</span>`);
    expect(fellow).toContain(`${icon("🤝")}协作进度</span>`);
    expect(fellow).toContain(`<span class="rel-action-label">${icon("🤝")}科研协作</span>`);
    expect(lover).toContain(`<span class="rel-detail-label">${icon("💕")}亲密</span>`);
    for (const [route, label, symbol] of [["play", "玩耍", "🎡"], ["study", "学习", "📖"], ["shopping", "购物", "🛍️"]] as const) {
      const row = lover.split(`data-lover-route="${route}"`)[1]?.split('</button>')[0] ?? "";
      expect(row).toContain(`>${label}</span>`);
      expect(row).toContain(`${icon(symbol)}${label}`);
      expect(row).toContain(`<span class="rel-action-label">${icon(symbol)}${label}</span>`);
      expect(row).toContain(`data-action="lover-${route}"`);
    }
    const symbols = [...html.matchAll(/<span class="rel-inline-icon"([^>]*)>([^<]*)<\/span>/g)];
    expect(symbols.length).toBeGreaterThan(15);
    symbols.forEach((symbol) => {
      expect(symbol[1]).toBe(' aria-hidden="true"');
      expect(symbol[2]).not.toMatch(/科研|默契|亲密|玩耍|学习|购物/);
    });
  });

  it.each(["used", "unaffordable"] as const)("keeps concise semantic lover labels when %s", (reason) => {
    const state = createRelationshipCardTestState(reason === "used");
    state.player.money = 0;
    state.player.san = 0;
    const card = getRelationshipCardHtml(renderAppWithAnimations(state), "lover");
    for (const [route, label] of [["play", "玩耍"], ["study", "学习"], ["shopping", "购物"]] as const) {
      const button = card.match(new RegExp(`<button[^>]*data-action="lover-${route}"[^>]*>`))?.[0] ?? "";
      expect(button).toContain('disabled aria-disabled="true"');
      expect(button).toContain(`aria-label="${label}：${reason === "used" ? "下月可再次约会" : route === "study" ? "SAN不足，需要4" : `金币不足，需要${route === "play" ? 2 : 3}`}"`);
      expect(button).not.toMatch(/约会·|rel-inline-icon/);
    }
  });

  it.each(["character", "relation", "growth", "equip", "publication"] as const)("keeps all raw numeric and fill identities unique with talent tab %s", (activeTalentTab) => {
    const state = createRelationshipCardTestState();
    state.player.research = 20;
    state.papers = [createDraftPaper(1, 0), createDraftPaper(1, 1), createPublishedPaper(2, "引用论文", "A", 40, 12)];
    state.fellowPapers = state.fellowProgressState.map((profile, index) => ({ ...createDraftPaper(1, index + 5), leadAuthorId: profile.id }));
    state.shopState.bikeOwned = true;
    state.shopState.bikeLevel = 2;
    state.shopState.bikeSanSpent = 12;
    state.shopState.bikeSanCapGains = 2;
    state.shopState.chairOwned = true;
    state.shopState.chairUpgrade = "massage";
    state.shopState.gpuLevel = 2;
    state.coffeeState.machineOwned = true;
    state.coffeeState.machineUpgrade = "advanced";
    state.coffeeState.machineTrackedCoffeeCount = 24;
    state.loverProgressState.giftCoupons = 2;
    for (const activeShopTab of ["ai", "gear", "coffee", "life", "rest"] as const) {
      const html = renderAppWithAnimations(state, createDefaultAccountProfile(), { activeTalentTab, activeShopTab });
      const numbers = readAnimationNumbers(html);
      expect(numbers.size).toBeGreaterThan(35);
      const bars = [...html.matchAll(/data-animate-bar="([^"]+)"/g)].map((entry) => entry[1]);
      expect(new Set(bars).size).toBe(bars.length);
      const playerPanel = html.split('id="new-attr-panel">')[1]?.split('id="new-effect-panel"')[0] ?? "";
      expect([...readAnimationNumbers(playerPanel).keys()]).toEqual(["player:actions:remaining", "player:actions:limit"]);
      expect(html.match(/<[^>]+data-animate-key[^>]+>/g)?.every((tag) => /^<(?:span|strong)\b/.test(tag))).toBe(true);
    }
  });

  it("binds own, collaboration and total scores to paper identities across reorder and score changes", () => {
    const state = createRelationshipCardTestState();
    state.player.research = 20;
    const first = { ...createDraftPaper(1, 0), idea: 10, experiment: 20, writing: 30, collaborationScores: { idea: 4, experiment: 5, writing: 6 } };
    const second = { ...createDraftPaper(1, 1), idea: 7 };
    state.papers = [first, second];
    const before = readAnimationNumbers(renderAppWithAnimations(state));
    expect(before.get(`paper:${first.id}:workstation:idea:own`)).toBe(6);
    expect(before.get(`paper:${first.id}:workstation:experiment:own`)).toBe(15);
    expect(before.get(`paper:${first.id}:workstation:writing:own`)).toBe(24);
    expect(before.get(`paper:${first.id}:workstation:idea:collaboration`)).toBe(4);
    expect(before.get(`paper:${first.id}:workstation:experiment:collaboration`)).toBe(5);
    expect(before.get(`paper:${first.id}:workstation:writing:collaboration`)).toBe(6);
    expect(before.get(`paper:${first.id}:workstation:total`)).toBe(60);
    state.papers = [second, { ...first, idea: 12 }];
    const after = readAnimationNumbers(renderAppWithAnimations(state));
    expect(after.get(`paper:${first.id}:workstation:idea:own`)).toBe(8);
    expect(after.get(`paper:${first.id}:workstation:idea:collaboration`)).toBe(4);
    expect(after.get(`paper:${second.id}:workstation:idea:own`)).toBe(7);
  });

  it("marks fellow totals, review months, advisor resources and all semantic relationship bars", () => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState[0]!;
    const paper = { ...createDraftPaper(1, 4), leadAuthorId: fellow.id, idea: 10, experiment: 20, writing: 30 };
    state.fellowPapers = [paper];
    const html = renderAppWithAnimations(state);
    const numbers = readAnimationNumbers(html);
    expect(numbers.get(`person:${fellow.id}:research`)).toBe(7);
    expect(numbers.get(`person:${fellow.id}:affinity`)).toBe(4);
    expect(html).toContain(`${renderAnimatedAttributeNumber(`person:${fellow.id}:research`, 7)}/20`);
    expect(numbers.get(`paper:${paper.id}:fellow:idea:total`)).toBe(10);
    expect(numbers.get(`paper:${paper.id}:fellow:total`)).toBe(60);
    expect(numbers.get("person:advisor:funding")).toBe(4);
    for (const semantic of ["research", "cooperation", "lover-play", "lover-study", "lover-shopping"]) {
      expect(html).toMatch(new RegExp(`class="rel-progress-fill task ${semantic}" data-animate-bar="[^"]+"`));
    }
    expect(html).toContain('aria-label="科研经费"');
    for (const route of LOVER_ROUTES) {
      const row = html.split(`data-lover-route="${route}"`)[1]?.split('</button>')[0] ?? "";
      expect(row).toContain(`data-animate-bar="person:lover:4:林知远:${route}:progress"`);
      const label = { play: "玩耍", study: "学习", shopping: "购物" }[route];
      const icon = { play: "🎡", study: "📖", shopping: "🛍️" }[route];
      expect(row).toContain(`<span class="rel-action-label"><span class="rel-inline-icon" aria-hidden="true">${icon}</span>${label}</span>`);
    }
    state.fellowPapers = [{ ...paper, status: "reviewing", reviewMonthsLeft: 2 }];
    state.papers = [{ ...createDraftPaper(1, 0), status: "reviewing", reviewMonthsLeft: 3 }];
    const reviewing = readAnimationNumbers(renderAppWithAnimations(state));
    expect(reviewing.get(`paper:${paper.id}:fellow:review-months`)).toBe(2);
    expect(reviewing.get(`paper:${state.papers[0]!.id}:workstation:review-months`)).toBe(3);
    state.fellowProgressState.reverse();
    expect(readAnimationNumbers(renderAppWithAnimations(state)).get(`person:${fellow.id}:research`)).toBe(7);
  });

  it.each([
    { value: 5.99, display: 5.99, resistance: 0, research: "小白", affinity: "生疏", intimacy: "初识" },
    { value: 6, display: 6, resistance: 20, research: "入门", affinity: "熟悉", intimacy: "亲近" },
    { value: 11.99, display: 11.99, resistance: 20, research: "入门", affinity: "熟悉", intimacy: "亲近" },
    { value: 12, display: 12, resistance: 40, research: "熟练", affinity: "合拍", intimacy: "甜蜜" },
    { value: 17.99, display: 17.99, resistance: 40, research: "熟练", affinity: "合拍", intimacy: "甜蜜" },
    { value: 18, display: 18, resistance: 60, research: "大佬", affinity: "无间", intimacy: "挚爱" },
  ])("uses decimal animation values and the correct relationship tiers at $value", (expected) => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState[0]!;
    fellow.research = expected.value;
    fellow.affinity = expected.value;
    state.loverProgressState.research = expected.value;
    state.loverProgressState.intimacy = expected.value;
    state.player.research = expected.value;
    const snapshot = structuredClone(state);
    const html = renderAppWithAnimations(state);
    const numbers = readAnimationNumbers(html);
    for (const [type, identity, secondKind, secondLabel] of [
      ["senior", `person:${fellow.id}`, "affinity", "默契"],
      ["lover", "person:lover:4:林知远", "intimacy", "亲密"],
    ] as const) {
      const card = getRelationshipCardHtml(html, type);
      const academic = card.match(/<div class="rel-fellow-academic-row rel-attributes-row">([\s\S]*?)<\/div>/)?.[1] ?? "";
      expect(numbers.get(`${identity}:research`)).toBe(expected.display);
      expect(numbers.get(`${identity}:${secondKind}`)).toBe(expected.display);
      expect(academic).toContain(`data-animate-number="${expected.display}" data-animate-format="attribute">${expected.display}</span>/20`);
      expect(academic.match(/class="new-attr-level [^"]* rel-stat-tier"/g)).toHaveLength(2);
      expect(academic).toContain(`class="new-attr-level attr-level-research rel-stat-tier">${expected.research}</span>`);
      expect(academic).toContain(`class="new-attr-level attr-level-${secondKind} rel-stat-tier">${expected[secondKind]}</span>`);
      expect(academic).toContain(`data-tooltip="科研增减抵抗${expected.resistance}%"`);
      expect(academic).toContain(`data-tooltip="${secondLabel}增减抵抗${expected.resistance}%"`);
    }
    expect(html).toContain(`class="new-attr-level attr-level-research">${expected.research}</span>`);
    expect(state).toEqual(snapshot);
  });

  it("animates fractional relationship changes without waiting for a whole point", () => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState[0]!;
    const keys = [`person:${fellow.id}:research`, `person:${fellow.id}:affinity`, "person:lover:4:林知远:research", "person:lover:4:林知远:intimacy"];
    for (const [value, displayed] of [[5.25, 5.25], [5.99, 5.99], [6.25, 6.25]] as const) {
      fellow.research = value;
      fellow.affinity = value;
      state.loverProgressState.research = value;
      state.loverProgressState.intimacy = value;
      const numbers = readAnimationNumbers(renderAppWithAnimations(state));
      expect(keys.map((key) => numbers.get(key))).toEqual([displayed, displayed, displayed, displayed]);
    }
  });

  it("uses different keys for publication list and detail metrics and annual bars", () => {
    const state = createRelationshipCardTestState();
    const paper = createPublishedPaper(0, "被引论文", "A", 40, 17, 36);
    state.papers = [paper];
    state.totalCitations = 17;
    const html = renderAppWithAnimations(state);
    const numbers = readAnimationNumbers(html);
    for (const view of ["research-list", "research-detail"]) expect(numbers.get(`paper:${paper.id}:${view}:citations`)).toBe(17);
    expect(numbers.get(`paper:${paper.id}:research-detail:score`)).toBe(36);
    expect(html).not.toContain("research-metric-grid-legacy");
    expect(html).not.toContain("research-paper-lifecycle");
    expect(numbers.get("citations:total")).toBe(17);
    expect(html).toMatch(/data-animate-bar="citations:year:\d+"\s+style="height:/);
    expect(html).not.toMatch(/data-animate-key="[^"]*(?:accepted-score|publication-year)[^"]*"/);
  });

  it.each([-3, 4])("preserves signed poker profit %s and marks every growth bar with valid numeric labels", (profit) => {
    const state = createRelationshipCardTestState();
    state.readingState.readCount = 13;
    state.partTimeWorkCount = 10;
    state.eventCounters.meetingCount = 5;
    state.eventCounters.domesticMeetingCount = 3;
    state.eventCounters.badmintonCount = 2;
    state.eventCounters.pokerCount = 3;
    state.eventCounters.pokerProfit = profit;
    const html = renderAppWithAnimations(state, createDefaultAccountProfile(), { activeTalentTab: "growth" });
    const numbers = readAnimationNumbers(html);
    for (const id of ["reading-growth", "part-time-growth", "badminton-growth", "poker-growth"]) {
      expect(html).toContain(`data-animate-bar="talent:${id}:progress"`);
      expect(numbers.has(`talent:${id}:progress:value`)).toBe(true);
    }
    expect(html).not.toContain('data-talent-item-id="meeting-experience"');
    expect(html).not.toContain('data-animate-bar="talent:meeting-experience:progress"');
    expect(numbers.get("talent:reading-growth:progress:value")).toBe(3);
    expect(numbers.get("talent:poker-growth:metric:赚取金币:profit")).toBe(profit);
    expect(html).toContain(renderAnimatedNumber("talent:poker-growth:metric:赚取金币:profit", profit, `${profit >= 0 ? "+" : "-"}${Math.abs(profit)}`));
    expect(html).toContain("每 10 次阅读，科研 +1；idea buff 效果 +1");
    expect(getTalentCardHtml(html, "reading-growth").match(/<p class="talent-item-desc">([\s\S]*?)<\/p>/)?.[1]).not.toContain("data-animate");
  });

  it("splits changing equipment caps and counts, and preserves immutable formulas", () => {
    const state = createRelationshipCardTestState();
    state.shopState.bikeOwned = true;
    state.shopState.bikeLevel = 2;
    state.shopState.bikeSanSpent = 12;
    state.shopState.bikeSanCapGains = 2;
    state.coffeeState.machineOwned = true;
    state.coffeeState.machineUpgrade = "advanced";
    state.coffeeState.machineTrackedCoffeeCount = 24;
    const html = renderAppWithAnimations(state, createDefaultAccountProfile(), { activeTalentTab: "equip", activeShopTab: "life" });
    const numbers = readAnimationNumbers(html);
    expect(numbers.get("talent:bike:progress:value")).toBe(2);
    expect(numbers.get("talent:bike:progress:cap")).toBe(6);
    expect(numbers.get("shop:bike:spent")).toBe(12);
    expect(numbers.get("shop:bike:gained")).toBe(2);
    expect(numbers.get("shop:bike:cap")).toBe(6);
    expect(numbers.get("talent:coffee-machine:metric:累计生产:count")).toBe(24);
    expect(html).toContain('data-animate-bar="talent:coffee-machine:progress"');
    expect(html).not.toContain('data-animate-number="<');
  });

  it("marks remaining actions and live deadlines but leaves event history without markers", () => {
    const state = createRelationshipCardTestState();
    state.actionState.used = 1;
    state.actionState.limit = 3;
    state.eventQueue = [{ ...createTeachersDayEvent(state), deadlineMonths: 2, queueOrder: 0 }];
    const html = renderAppWithAnimations(state);
    const numbers = readAnimationNumbers(html);
    expect(numbers.get("workstation:actions:remaining")).toBe(2);
    expect(numbers.get("workstation:actions:limit")).toBe(3);
    expect(numbers.get(`event:${state.eventQueue[0]!.id}:agenda:deadline-months`)).toBe(2);
    const eventContent = html.split('id="event-content-box">')[1]?.split('id="event-log-section"')[0] ?? "";
    expect(eventContent).not.toContain("data-animate-");
  });

  it("marks lobby level, experience, achievements and record metrics using role identities", () => {
    const account = createDefaultAccountProfile();
    account.roleProgress.normal.level = 2;
    account.roleProgress.normal.exp = 12;
    account.roleProgress.normal.historyBest.representativeScore = 50;
    const html = renderAppWithAnimations(createInitialState(), account, { activeRoleRailView: "achievements" });
    const numbers = readAnimationNumbers(html);
    expect(numbers.get("role:normal:card:level")).toBe(2);
    expect(numbers.get("role:normal:growth:level")).toBe(2);
    expect(numbers.get("role:normal:growth:experience")).toBe(12);
    expect(numbers.get("role:normal:history:representative:score")).toBe(50);
    expect(numbers.get("achievements:unlocked")).toBe(0);
    expect(numbers.get("achievements:total")).toBe(getAllAchievementDefinitions().length);
    expect(html).toContain('data-animate-bar="role:normal:growth:experience"');
    expect(html).toContain('data-animate-bar="achievements:progress"');
  });

  it("escapes animation identities and keeps raw floating values independent from displayed rounding", () => {
    expect(animationNumberAttributes('paper:unsafe"<&:score', 1.234)).toBe('data-animate-key="paper:unsafe&quot;&lt;&amp;:score" data-animate-number="1.234"');
    expect(renderAnimatedNumber("test:ratio", 1.234, "1.23")).toContain('data-animate-number="1.234">1.23</span>');
  });
});

describe("v2 render lobby shell", () => {
  it("renders the meta lobby with normal and curse roles owned by default", () => {
    const html = renderApp(createInitialState(), createDefaultAccountProfile());

    expect(html).toContain('data-phase="setup"');
    expect(html).toContain('data-scale-mode="fixed"');
    expect(html).toContain('class="lobby-stage"');
    expect(html).toContain('class="lobby-stage-scale"');
    expect(html).toContain("角色图鉴");
    expect(html).toContain("已收录 5 / 18");
    expect(html).toContain("大多数");
    expect(html).toContain("院士转世");
    expect(html).toContain("怠惰·大多数");
    expect(html).toContain("富可敌国");
    expect(html).toContain("贪求·富可敌国");
    expect(html).toContain('class="lobby-role-card-mode-band is-upright"');
    expect(html).toContain('class="lobby-role-card-mode-band is-reversed"');
    expect(html).toContain('class="lobby-role-card-level-badge">Lv 0</span>');
    expect(html).not.toContain('class="lobby-role-card-achievement-display');
    expect(html).not.toContain('class="lobby-role-card-achievement-display is-locked"');
    expect(html).not.toContain('class="lobby-role-card-achievement-label"');
    expect(html).toContain('data-achievement-id="normal:first-pot"');
    expect(html).toContain(">💰</span>");
    expect(html).toContain(">🔬</span>");
    expect(html).toContain(">🌟</span>");
    expect(html).toContain('data-achievement-id="normal:ending-master"');
    expect(html).toContain('data-achievement-id="normal:self-reliance-i"');
    expect(html).toContain('class="lobby-role-card-level-badge is-locked" aria-label="未解锁"');
    expect(html).toContain('data-lucide="lock"');
    expect(html).not.toContain('class="lobby-role-card-lock"');
    expect(html).not.toMatch(/lobby-role-card-level-badge is-locked[^>]*>\s*Lv/);
    expect(html).not.toContain('class="lobby-role-card-tag');
    expect(html).not.toContain('class="lobby-role-card-metric');
    expect(html).not.toContain("基础属性");
    expect(html).not.toContain("角色特征");
    expect(html).not.toContain("已拥有");
    expect(html).not.toContain("基础 / 生存");
    expect(html).not.toContain("我命由我不由天");
    expect(html).toContain("SAN");
    expect(html).toContain("科研能力");
    expect(html).toContain("社交");
    expect(html).toContain("导师好感");
    expect(html).toContain("金币");
    expect(html).not.toContain('<h2 class="lobby-profile-stat-column-title">预览</h2>');
    expect(html).toContain('<h2 class="lobby-profile-stat-column-title">历史</h2>');
    expect(html).toContain('<h2 class="lobby-profile-stat-column-title">统计</h2>');
    expect(html).not.toContain("开局属性");
    expect(html).not.toContain("历史最高");
    expect(html).toContain("科研分");
    expect(html).toContain(">引用</span>");
    expect(html).toContain(">Nature</span>");
    expect(html).toMatch(/<span>Nature<\/span>\s*<strong>0<\/strong>/);
    expect(html).not.toMatch(/<span>Nature<\/span>\s*<strong>×/);
    expect(html).toContain(">代表作（分）</span>");
    expect(html).toMatch(/<span>代表作（分）<\/span>\s*<strong>0<\/strong>/);
    expect(html).not.toContain(">通关次数</span>");
    expect(html).toContain(">h 指数</span>");
    for (const label of ["个人通关", "个人游玩", "全球通关", "全球游玩", "博士率"]) expect(html).toContain(`>${label}</span>`);
    expect(html).not.toContain("总引用");
    expect(html).not.toContain("Nature数量");
    expect(html).not.toContain("代表作引用");
    expect(html).not.toContain("代表作分数");
    expect(html).not.toContain("20/20");
    expect(html).toContain('class="lobby-profile-main"');
    expect(html).toContain('class="lobby-profile-top"');
    expect(html).toContain('class="lobby-profile-art-name">大多数</h1>');
    expect(html).toContain('class="lobby-profile-info"');
    expect((html.match(/class="lobby-profile-stat-column(?: is-statistics)?"/g) ?? []).length).toBe(2);
    expect(html).toContain("lobby-profile-history-stack");
    expect(html).toContain('class="lobby-profile-growth-card lobby-profile-section is-designed-growth-card"');
    const growthCardIndex = html.indexOf('class="lobby-profile-growth-card lobby-profile-section is-designed-growth-card"');
    expect(html.indexOf('class="lobby-profile-stat-columns"')).toBeLessThan(html.indexOf('class="lobby-profile-growth-summary"'));
    expect(html.indexOf('class="lobby-profile-growth-summary"')).toBeLessThan(growthCardIndex);
    const talentPointsIndex = html.indexOf('class="lobby-talent-points-value"');
    expect(talentPointsIndex).toBeGreaterThan(html.indexOf('class="lobby-growth-summary-row"'));
    expect(talentPointsIndex).toBeLessThan(growthCardIndex);
    expect(html).toContain('天赋点 <strong class="lobby-talent-points-value">10</strong>');
    expect(html).toContain('class="lobby-profile-achievement-rail"');
    expect(html).toContain('class="lobby-profile-portrait"');
    expect(html).toContain('alt="大多数立绘"');
    expect(html).toContain("上一页");
    expect(html).toContain("下一页");
    expect(html).toContain('class="lobby-role-card-portrait"');
    expect(html).toContain('alt="大多数Q版头像"');
    expect((html.match(/class="lobby-role-row"/g) ?? []).length).toBe(7);
    for (const role of getRoleOptions()) {
      expect(html.includes(`data-role-id="${role.id}"`)).toBe(!isCursedRole(role.id));
    }
    expect(html).toContain("正位");
    expect(html).toContain("逆位");
    expect(html).not.toContain('class="lobby-role-card-tag is-locked"');
    expect(html).not.toContain('class="lobby-role-card-icon"');
    expect(html).not.toContain('class="lobby-role-card-mode"');
    expect(html).not.toContain('class="lobby-role-exp"');
    expect(html).not.toContain('class="lobby-role-card-meta-item"');
    expect(html).not.toContain('class="lobby-role-card-progress-item"');
    expect(html).not.toContain('class="lobby-role-card-progress-bar"');
    expect(html).not.toContain('class="lobby-role-card-run-text"');
    expect(html).not.toContain("📢");
    expect(html).not.toContain("角色描述");
    expect(html).toContain("家里条件普通，读研没有什么捷径");
    expect(html).not.toContain("天赋加点");
    expect(html).not.toContain("天赋路线");
    expect(html).toContain("经验倍率");
    expect(html).toContain('class="lobby-growth-level-hint" role="note" tabindex="0" aria-label="等级0，每级+1天赋点" data-tooltip="每级+1天赋点"');
    expect(html).toContain('data-tooltip="解锁后获得10点天赋点，每升一级+1点，用于解锁天赋。"');
    expect(html).toContain('class="lobby-growth-multiplier-hint" role="note" tabindex="0" aria-label="经验倍率1.0"');
    expect(html).toContain("完成部分成就，可永久提升对应角色的经验倍率");
    expect(html).toContain('class="lobby-growth-exp-row" role="note" tabindex="0"');
    expect(html).not.toContain('class="lobby-growth-help"');
    expect(html).toContain("科研分 × 当前经验倍率，向下取整");
    expect(html).toContain("成就卡标明的经验奖励，同样乘以倍率");
    expect(html).not.toContain("基础效果");
    expect(html).not.toContain("无效果");
    expect(html).toContain("经验");
    expect(html).toContain('class="lobby-growth-exp-value">0/20</strong>');
    expect(html).toContain('class="lobby-growth-exp-bar"');
    expect(html).toContain('class="lobby-growth-exp-detail-row"');
    expect(html).not.toContain("lobby-growth-exp-note");
    expect(html).not.toContain("当前倍率为");
    expect(html).toContain('class="lobby-talent-points-hint" role="note" tabindex="0"');
    expect(html).toContain('天赋点 <strong class="lobby-talent-points-value">10</strong>');
    expect(html).toContain('<i data-lucide="rotate-ccw" aria-hidden="true"></i><span>重置</span>');
    expect(html).toContain('class="lobby-page-dot is-active"');
    expect(html).toContain('class="lobby-talent-tree is-designed-tree is-normal-tree" role="group" aria-label="天赋树预览"');
    expect(html).toContain('class="lobby-talent-tree-node is-selected"');
    expect(html).not.toContain('data-ui-talent-tree-page-delta="1"');
    expect(html).not.toContain('class="lobby-talent-tree-caption"');
    expect(html).not.toContain('class="lobby-growth-level-row"');
    expect(html).not.toContain('class="lobby-growth-exp-block"');
    expect(html).not.toContain('class="lobby-talent-allocation-head"');
    expect(html).not.toContain("可分配");
    expect(html).not.toContain("已点亮");
    expect(html).not.toContain("Lv.3 点亮");
    expect(html).not.toContain("成长预览");
    expect(html).not.toContain("当前效果");
    expect(html).not.toContain("可用天赋点");
    expect(html).not.toContain("已分配 0 点");
    expect(html).not.toContain("等级带来的效果");
    expect(html).toContain("转博时科研、社交、导师好感提升10%/级");
    expect(html).not.toContain("+200%");
    expect(html).not.toContain("+1次");
    expect(html).not.toContain("+10次");
    expect(html).not.toContain("特殊能力");
    expect(html).toContain("角色成就");
    expect(html).toContain("小有积蓄");
    expect(html).toContain("金币达到30");
    expect(html).toContain("经验+5，解锁富可敌国角色");
    expect(html).not.toContain('data-achievement-id="global:sickly"');
    expect(html).not.toContain("0 / 30");
    expect(getRoleLobbyAchievementDefinitions("chosen")[0]?.title).toBe("全面发展");
    const achievementList = html.match(/<div class="lobby-profile-achievement-list">([\s\S]*?)<\/div>\s*<\/section>/)?.[1] ?? "";
    expect(html).toContain('class="lobby-profile-achievement-copy"');
    expect(html).toContain('<strong>小有积蓄</strong>：金币达到30');
    expect(achievementList).not.toContain("达成：");
    expect(achievementList).not.toContain("奖励：");
    expect(html).toContain('class="lobby-profile-achievement-icon" aria-hidden="true">💰</span>');
    expect(html).toContain('class="lobby-profile-achievement-overall-progress"');
    expect(html).toContain('class="lobby-profile-achievement-progress-label">成就</span>');
    expect(html).toContain(`class="lobby-profile-achievement-progress-count">0/${getAllAchievementDefinitions().length}</strong>`);
    expect(html).not.toContain('class="lobby-role-card-achievement-more"');
    expect((achievementList.match(/class="achievement-global-rate is-pending"/g) ?? []).length).toBe(11);
    expect(achievementList).toContain('>—%</span>');
    expect(achievementList).not.toContain("<details");
    expect((achievementList.match(/<article class="lobby-profile-achievement/g) ?? []).length).toBe(11);
    expect(achievementList.replace(/<[^>]*>/g, "")).not.toContain("未达成");
    expect(achievementList.replace(/<[^>]*>/g, "")).not.toContain("已达成");
    expect(html).not.toContain("历史最高 0 / 30");
    expect(html).not.toContain("最佳单局：科研");
    expect(html).not.toContain('<span class="lobby-meta-count">0 / 6</span>');
    expect(html).toContain('data-action="change-role-achievement-page"');
    expect(html).not.toContain('class="lobby-profile-achievement-progress"');
    expect(html).not.toContain("平稳起步");
    expect(html).not.toContain("金币达到30。");
    expect(html).not.toContain("奖励经验+5");
    expect(html).not.toContain('class="lobby-profile-achievement-footer"');
    expect(html).not.toContain('class="lobby-profile-level-line"');
    expect(html).not.toContain('class="lobby-profile-exp-bar"');
    expect(html).not.toContain("升级待开放");
    expect(html).not.toContain("立绘待替换");
    expect((html.match(/data-action="select-role"/g) ?? []).length).toBe(14);
    expect(html).toContain('data-action="start-game" data-role-id="normal"');
    expect(html).toContain("社交达人");
    expect(html).toContain("轮回者");
    expect(html).toContain("统御者");
    expect(html).not.toContain("科研成长档案");
    expect(html).not.toContain('class="lobby-profile-hero"');
    expect(html).not.toContain('class="lobby-profile-dossier"');
    expect(html).not.toContain('class="lobby-profile-summary-card lobby-profile-section"');
    expect(html).not.toContain('class="lobby-growth-column"');
    expect(html).not.toContain('class="lobby-growth-row"');
  });

  it("keeps the growth talent tab selected when rendering the play screen", () => {
    let state = createEnrolledTestState();
    state = { ...state, eventQueue: [] };

    const html = renderApp(state, createDefaultAccountProfile(), { activeTalentTab: "growth" });

    expect(html).toContain('data-talent-panel-tab="growth"');
    expect(html).not.toContain('class="talent-item-tag');
    expect(html).toContain('data-ui-talent-tab="growth"');
    expect(html).toContain('data-talent-item-id="badminton-growth"');
    expect(html).toContain('data-talent-item-id="poker-growth"');
    expect(html).toContain("每 10 次阅读，科研 +1；idea buff 效果 +1");
    expect(html).toContain("看论文");
    expect(html).not.toContain("待用 idea");
    expect(html).toContain("下次想 idea");
    expect(html).toContain("升档进度");
    expect(html).toContain("每 5 次打工，金币收入 +0.5；基础 SAN 消耗保持 5");
    expect(html).toContain("下次金币");
    expect(html).toContain("下次 SAN");
    expect(html).toContain("升档进度");
    expect(html).not.toContain('data-talent-item-id="meeting-experience"');
    expect(html).not.toContain("每类地区每 3 次参会，减免 +1 金币（最多半价）");
    expect(html).toContain("羽毛球水平");
    expect(html).toContain("牌局策略");
    const badmintonCard = getTalentCardHtml(html, "badminton-growth");
    const pokerCard = getTalentCardHtml(html, "poker-growth");
    expect(badmintonCard).toContain("实力：SAN×（参加次数+3）+球拍40，达100获胜");
    expect(badmintonCard).toMatch(/<span>每月 SAN \+1<\/span>\s*<strong>获胜 —<\/strong>/);
    expect(badmintonCard).toMatch(/role="progressbar" aria-label="实力 \d+\/100"/);
    expect(pokerCard).toContain("胜率 = 40% + 参加次数 × 10%，最高100%");
    expect(pokerCard).toMatch(/<span>赚取金币<\/span>\s*<strong>\+0<\/strong>/);
    expect(pokerCard).toContain('role="progressbar" aria-label="胜率 40%"');
    expect(pokerCard).not.toContain("当前胜率");

    const progressedHtml = renderApp({
      ...state,
      eventSupport: { ...state.eventSupport, hasStrongBodyTalent: true },
      eventCounters: { ...state.eventCounters, pokerCount: 6, pokerProfit: 17 },
    }, createDefaultAccountProfile(), { activeTalentTab: "growth" });
    const wonBadmintonCard = getTalentCardHtml(progressedHtml, "badminton-growth");
    const progressedPokerCard = getTalentCardHtml(progressedHtml, "poker-growth");
    expect(wonBadmintonCard).toMatch(/<span>每月 SAN \+1<\/span>\s*<strong>获胜 ✅<\/strong>/);
    expect(progressedPokerCard).toMatch(/<span>赚取金币<\/span>\s*<strong>\+17<\/strong>/);
    expect(progressedPokerCard).toContain('role="progressbar" aria-label="胜率 100%"');
  });

  it("renders the compact lobby masthead and the right-rail message switcher", () => {
    const state = createInitialState();
    const account = createDefaultAccountProfile();
    const rolesHtml = renderApp(state, account);
    const messageRailHtml = renderApp(state, account, { activeRoleRailView: "messages" });

    expect(rolesHtml).toContain('class="lobby-masthead"');
    expect(rolesHtml).toContain("研究生模拟器 v2.0");
    expect(rolesHtml).not.toContain('data-ui-lobby-view="roles"');
    expect(rolesHtml).not.toContain('data-ui-lobby-view="info"');
    expect(rolesHtml).not.toContain('data-ui-lobby-view="messages"');
    expect(rolesHtml).not.toContain("游戏信息");
    expect(rolesHtml).toContain('data-lucide="user-round"');
    expect(rolesHtml).toContain('data-lucide="git-fork"');
    expect(rolesHtml).toContain('data-lucide="gamepad-2"');
    const masthead = rolesHtml.match(/<header class="lobby-masthead">([\s\S]*?)<\/header>/)?.[1] ?? "";
    expect(masthead).toContain('class="lobby-project-links"');
    expect(masthead).toContain('data-ui-role-rail-view="achievements"');
    expect(masthead).toContain('data-ui-role-rail-view="messages"');
    expect(masthead).toContain('href="https://xhslink.com/m/A2DFslJF4mb"');
    expect(masthead).toContain('href="https://kw66.github.io/games/xhs/#v2" target="_blank" rel="noopener noreferrer"');
    expect(masthead).toContain("<span>小红书</span>");
    expect(masthead).toContain('title="大家帮忙去小红书3连一下"');
    expect(masthead).toContain('class="lobby-live-metrics"');
    for (const metric of ["views", "visitors", "games"]) {
      expect(masthead).toContain(`data-community-stat="${metric}"`);
      expect(masthead).toContain(`data-community-today="${metric}"`);
    }
    for (const html of [rolesHtml, messageRailHtml, renderApp(state, account, { activeRoleRailView: "announcements" })]) {
      expect(html.match(/class="lobby-xiaohongshu-button"/g)).toHaveLength(1);
      expect(html.match(/class="lobby-live-metrics"/g)).toHaveLength(1);
      expect(html).not.toContain("lobby-message-external");
    }
    expect(rolesHtml).not.toContain('data-community-stat="current-online"');
    expect(rolesHtml).not.toContain("当前在线");
    expect(rolesHtml).toContain('data-ui-role-rail-view="achievements"');
    expect(rolesHtml).toContain('data-ui-role-rail-view="messages"');
    expect(rolesHtml).toContain('class="lobby-profile-achievement-rail"');
    expect(rolesHtml).toContain("lobby-profile-achievement-section");
    expect(rolesHtml).not.toContain('class="lobby-info-view"');
    expect(rolesHtml).not.toContain('class="lobby-message-view"');

    expect(messageRailHtml).toContain("lobby-message-rail-view");
    expect(messageRailHtml).toContain('class="lobby-profile-achievement-rail is-message-view"');
    expect(messageRailHtml).toContain('class="community-message-heading"');
    expect(messageRailHtml).toContain('<h2 id="lobby-message-rail-title">留言</h2>');
    expect(messageRailHtml).toMatch(/<h2 id="lobby-message-rail-title">留言<\/h2>\s*<strong class="community-message-count"[^>]*>[^<]*<\/strong>\s*<div class="community-pagination compact-pagination" data-community-pagination/);
    expect(messageRailHtml).toContain('data-community-list hidden');
    expect(messageRailHtml).toContain('data-community-send="board"');
    expect(messageRailHtml).toContain('data-community-page-count aria-live="polite" aria-atomic="true">1/1</span>');
    expect(messageRailHtml).not.toContain('data-community-page-buttons');
    expect(messageRailHtml).toContain('data-community-char-count="board"');
    expect(messageRailHtml).toContain('data-community-reply-indicator="board"');
    expect(messageRailHtml.indexOf('data-community-reply-indicator="board"')).toBeLessThan(messageRailHtml.indexOf('id="lobby-message-nickname"'));
    expect(messageRailHtml).not.toContain('<h2>写留言</h2>');
    expect(messageRailHtml).toContain('id="lobby-message-nickname"');
    expect(messageRailHtml).toContain('id="lobby-message-nickname" type="text" autocomplete="nickname" aria-label="昵称，最多10字"');
    expect(messageRailHtml).toContain('data-community-nickname-count="board" aria-hidden="true">0/10</span>');
    expect(messageRailHtml).toContain('id="lobby-message-content"');
    expect(messageRailHtml).not.toContain('class="lobby-info-view"');
    expect(messageRailHtml).not.toContain('class="lobby-community-view lobby-message-view"');
  });

  it("renders the in-game feedback entry only when the feedback layer is open", () => {
    const state = createAdmittedTestState();
    const settingsHtml = renderApp(state, createDefaultAccountProfile(), { activePlayTab: "settings" });
    const feedbackHtml = renderApp(state, createDefaultAccountProfile(), {
      activePlayTab: "settings",
      isFeedbackOpen: true,
    });

    expect(settingsHtml).toContain('data-ui-open-feedback');
    expect(settingsHtml).not.toContain('class="community-feedback-overlay"');
    expect(feedbackHtml).toContain('class="community-feedback-overlay"');
    expect(feedbackHtml).toContain('data-ui-close-feedback');
    expect(feedbackHtml).toContain('id="game-feedback-nickname"');
    expect(feedbackHtml).toContain('id="game-feedback-nickname" type="text" autocomplete="nickname" aria-label="昵称，最多10字"');
    expect(feedbackHtml).toContain('data-community-nickname-count="feedback" aria-hidden="true">0/10</span>');
    expect(feedbackHtml).toContain('id="game-feedback-content"');
    expect(feedbackHtml).toContain('data-community-char-count="feedback"');
    expect(feedbackHtml).toContain('data-community-cancel-reply="feedback"');
    expect(feedbackHtml).toContain('data-community-reply-indicator="feedback"');
    expect(feedbackHtml.indexOf('data-community-reply-indicator="feedback"')).toBeLessThan(feedbackHtml.indexOf('id="game-feedback-nickname"'));
    expect(feedbackHtml).toContain('class="community-message-heading is-dialog"');
    expect(feedbackHtml).toContain('<h2 id="game-feedback-title">留言</h2>');
    expect(feedbackHtml).not.toContain('class="community-feedback-header"');
    expect(feedbackHtml).not.toContain('<h1 id="game-feedback-title">游戏内留言</h1>');
    expect(feedbackHtml).toContain('data-community-list hidden');
    expect(feedbackHtml).toContain('data-community-page-count aria-live="polite" aria-atomic="true">1/1</span>');
    expect(feedbackHtml).not.toContain('data-community-page-buttons');
  });

  it("renders unlocked achievements with completion dates only in the tooltip", () => {
    const account = createDefaultAccountProfile();
    account.roleProgress.normal.unlockedAchievementIds = ["normal:first-pot"];
    account.achievementUnlockedAt["normal:first-pot"] = "2026-09-28T12:00:00.000Z";
    const html = renderApp(createInitialState(), account);

    expect(html).not.toContain('class="lobby-role-card-achievement-display"');
    expect(html).not.toContain('class="lobby-role-card-achievement-icon');
    expect(html).toContain('data-achievement-id="normal:first-pot"');

    expect(html).toContain('class="lobby-profile-achievement is-unlocked"');
    expect(html).toContain('2026.09.28：大多数达成');
    expect(html).not.toContain('<time');
    expect(html.replace(/<[^>]*>/g, "")).not.toContain('2026.09.28');
    expect(html).toContain(`class="lobby-profile-achievement-progress-count">1/${getAllAchievementDefinitions().length}</strong>`);
    expect(html).not.toContain('class="achievement-personal-rate"');
    expect(html).not.toContain("成就 1/");
    expect(html).not.toContain('class="lobby-role-card-metric is-achievement"');
  });

  it("renders locked role details and blocks start on unowned roles", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "genius-reversed";
    const html = renderApp(createInitialState(), account);

    expect(html).toContain("愚钝·院士转世");
    expect(html).toContain("未解锁");
    expect(html).toContain("逆位");
    expect(html).not.toContain('data-achievement-id="genius-reversed:u01"');
    for (const achievement of getAchievementDisplayPages("genius-reversed")[0]!.achievements) {
      expect(html).toContain(`data-achievement-id="${achievement.id}"`);
    }
    expect(html).toContain('class="lobby-role-status">预览 · 逆位</span>');
    expect(html).toContain('id="lobby-unlock-goal">解锁目标：院士转世 · 一局内AI订阅累计30金币</p>');
    expect(html).toContain('<button class="lobby-start-button is-disabled" type="button" disabled');
    expect(html).not.toContain("成就系统待接入：完成院士路线的逆位挑战后解锁");
    expect(html).not.toContain("查看解锁条件");
    expect(html).not.toContain('data-action="start-game" data-role-id="genius-reversed"');
  });

  it.each([
    ["rich", "大多数 · 金币达到30"],
    ["normal-reversed", "大多数 · 获得电动按摩椅"],
    ["research-captain", "通用 · 解锁全部6个基础正位角色"],
    ["rewinder", "通用 · 完成24个不同成就"],
  ] as const)("shows the displayed unlock goal for %s on the locked start control", (roleId, description) => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = roleId;
    const html = renderApp(createInitialState(), account);

    expect(html).toContain(`id="lobby-unlock-goal">解锁目标：${description}</p>`);
    expect(html).toContain('class="lobby-start-lock" role="group" aria-describedby="lobby-unlock-goal"');
    expect(html).toContain('<button class="lobby-start-button is-disabled" type="button" disabled');
    expect(html).not.toContain('data-action="start-game"');
  });

  it("shows the four-tier normal talent design with independent prices without spending points", () => {
    const account = createDefaultAccountProfile();
    account.roleProgress.normal.level = 6;
    account.roleProgress.normal.exp = 320;

    const html = renderApp(createInitialState(), account);

    const tree = html.match(/<div class="lobby-talent-tree is-designed-tree is-normal-tree" role="group" aria-label="天赋树预览"[\s\S]*?<\/div>\s*<\/section>/)?.[0] ?? "";
    expect(html).toContain('天赋点 <strong class="lobby-talent-points-value">16</strong>');
    expect((tree.match(/data-tree-page="\d"/g) ?? []).length).toBe(1);
    expect((tree.match(/data-ui-talent-tree-node="0-\d"/g) ?? []).length).toBe(9);
    expect(tree).not.toContain('data-ui-talent-tree-page-delta');
    for (const name of ["满怀干劲", "我命由我", "勤能补拙", "满怀干劲+", "突破极限", "燃烧生命α", "燃烧生命β", "触底反弹", "厚积薄发"]) {
      expect(tree).toContain(name);
    }
    expect(tree).not.toMatch(/破釜沉舟|绝处逢生|顿悟|燃尽/);
    expect(tree).toContain("首月结束后，下月初SAN回复+5（仅一次）");
    expect(tree).toContain("除入学以外，每学期初SAN回复+1/级");
    expect(tree).toContain("转博时科研、社交、导师好感提升10%/级，受档位抵抗");
    expect(tree).toContain("转博后每月行动+0.1次/级，余数逐月累积");
    expect(tree).toContain("每笔属性奖励溢出时上限+1，本次溢出可填入新增上限，累计不限");
    expect(tree).toContain("转博后每月行动点耗尽仍可行动1次，消耗1点SAN上限");
    expect(tree).toContain("转博后每月SAN不足时，免除1次SAN消耗，消耗1点SAN上限");
    expect(tree).toContain("每月初SAN上限低于8时，SAN上限+1");
    expect(tree).toContain("转博后每学年末，科研、社交、导师好感+1/级");
    for (const icon of ["heart-plus", "sunrise", "footprints", "zap", "rocket", "heart-crack", "heart-pulse", "flame", "sparkles"]) {
      expect(tree).toContain(`data-lucide="${icon}"`);
    }
    expect((tree.match(/class="lobby-normal-tree-node-level">0\/10<\/span>/g) ?? []).length).toBe(2);
    expect(tree).not.toContain('class="lobby-normal-tree-node-level">0/12</span>');
    expect((tree.match(/class="lobby-normal-tree-node-level">0\/5<\/span>/g) ?? []).length).toBe(1);
    expect((tree.match(/class="lobby-normal-tree-node-level">0\/1<\/span>/g) ?? []).length).toBe(4);
    expect((tree.match(/class="lobby-normal-tree-node-level">0\/2<\/span>/g) ?? []).length).toBe(2);
    expect(tree).toContain('data-prerequisite-mode="any" data-prerequisite-min-level="1"');
    expect(tree).toContain('data-prerequisite-ids="burning-life-alpha burning-life-beta"');
    expect(tree).toMatch(/data-talent-id="epiphany"[^>]*data-prerequisite-ids="breakthrough"/);
    expect(tree).toMatch(/data-talent-id="burning-life-alpha"[^>]*data-prerequisite-ids="diligence"/);
    expect(tree).toMatch(/data-talent-id="burning-life-beta"[^>]*data-prerequisite-ids="first-month-drive-plus"/);
    const expectedPrices = [2, 1, 1, 1, 2, 3, 2, 1, 3];
    expect([...tree.matchAll(/data-cost="(\d+)"/g)].map((match) => Number(match[1]))).toEqual(expectedPrices);
    expect((tree.match(/<path d=/g) ?? []).length).toBe(9);
    expect(tree).toContain('<path d="M75 96 C145 96 155 32 225 32" />');
    expect(tree).toContain('<path d="M75 96 H225" />');
    expect(tree).toContain("1天赋点");
    expect(tree).toContain("3天赋点");
    expect(tree).not.toContain("每级消耗");
    expect(tree).not.toContain("前置");
    expect(tree).not.toContain("lobby-normal-tree-detail-meta");
    expect(tree).not.toMatch(/<p>[^<]*。<\/p>/);
    expect(tree).not.toContain("lobby-normal-tree-node-cost");
    expect(tree).not.toContain("lobby-normal-tree-node-caption");
  });

  it("shows allocated character talents in game without point or reset controls", () => {
    const account = createDefaultAccountProfile();
    account.roleProgress.normal.level = 10;
    const state = { ...createInitialState(), phase: "playing" as const, selectedRoleId: "normal" as const, totalMonths: 1, month: 1, roleTalents: { levels: { "first-month-drive": 2 } } };
    const html = renderAppWithAnimations(state, account, {
      activePlayTab: "talent",
      activeTalentTab: "character",
      talentAllocation: { normal: { "first-month-drive": 3 } },
    });

    expect(html).toContain('data-talent-id="first-month-drive"');
    expect(html).toContain('data-current-level="2"');
    expect(html).not.toContain('class="character-talent-points"');
    expect(html).not.toContain('data-ui-talent-reset=');
  });

  it.each([
    ["normal", 9],
    ["normal-reversed", 11],
    ["rich", 9],
    ["rich-reversed", 9],
    ["genius", 11],
    ["genius-reversed", 11],
    ["teacher-child", 12],
    ["teacher-child-reversed", 11],
    ["chosen", 11],
    ["chosen-reversed", 11],
    ["social", 12],
    ["social-reversed", 11],
  ] as const)("shows only the selected bottom explanation for %s without a side panel or allocation changes", (roleId, count) => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = roleId;
    const before = JSON.stringify(account);
    const html = renderApp(createInitialState(), account);
    expect(html).not.toContain("lobby-talent-effects");
    expect(html).toContain('data-prerequisite-mode="any" data-prerequisite-min-level="1"');
    expect(html).not.toContain("lobby-talent-layout");
    expect(html).not.toContain("data-ui-talent-effect-page-delta");
    expect(html.match(/data-detail-index=/g)).toHaveLength(count);
    expect(html.match(/class="lobby-normal-tree-detail-heading"/g)).toHaveLength(count);
    expect(html.match(/class="lobby-normal-tree-detail-cost"/g)).toHaveLength(count);
    expect(html.match(/class="lobby-normal-tree-detail" data-detail-index="\d+">/g)).toHaveLength(1);
    expect(html).toContain('class="lobby-normal-tree-details" aria-live="polite"');
    expect(html).toContain('data-detail-index="0">');
    expect(html).toContain('data-detail-index="1" hidden');
    expect(JSON.stringify(account)).toBe(before);
  });

  it("restores the selected talent in the bottom explanation without showing other explanations", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "normal-reversed";
    const html = renderApp(createInitialState(), account, { talentTreeSelectedNodeByPage: [8] });
    expect(html).toContain('class="lobby-normal-tree-detail" data-detail-index="8">');
    expect(html).toContain('class="lobby-normal-tree-detail" data-detail-index="0" hidden');
    expect(html.match(/class="lobby-normal-tree-detail" data-detail-index="\d+">/g)).toHaveLength(1);
    expect(html).toContain('<span class="lobby-normal-tree-detail-cost">固定生效</span>');
    expect(html).toContain("忙里偷闲");
  });

  it("shows the rewinder inheritance design without allocation controls", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "rewinder";
    const html = renderApp(createInitialState(), account);
    expect(html).not.toContain("lobby-talent-effects");
    expect(html).toContain("is-rewinder-tree");
    expect(html).toContain('aria-label="轮回者能力 · 第1次轮回"');
    expect(html).not.toContain("轮回能力待实装");
    expect(html).not.toContain('data-ui-talent-reset=');
    expect(html).not.toContain('data-talent-id=');
    expect(html).not.toContain("data-ui-talent-effect-page-delta");
  });

  it.each(["rewinder"] as const)("renders three inheritance categories and a special overview for %s", (roleId) => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = roleId;
    const html = renderApp(createInitialState(), account);
    expect(html).toContain('class="lobby-profile-growth-card');
    expect(html.match(/data-rewinder-year=/g)).toHaveLength(6);
    expect(html).toContain('data-rewinder-special="true"');
    for (const category of ["属性轮回", "天赋轮回", "人际轮回", "轮回者 · 特殊"]) expect(html).toContain(category);
    expect(html).not.toContain("rewinder-year-picker");
    expect(html).not.toContain("局内轮回");
    expect(html).not.toContain("事件可回退");
    expect(html).not.toContain("rewinder-unlock-progress");
  });

  it.each([
    ["cursed-frail", ["+9%、+6%、+3%、+1%", "+18%、+12%、+6%、+2%", "+27%、+18%、+9%、+3%", "+36%、+24%、+12%、+4%", [9, 6, 3, 1].map(n => "+" + n * EXTREME_CURSE.illnessMultiplier + "%").join("、")]],
    ["special-fading-genius", ["初始科研20；每月科研-0.5", "初始科研18；每月科研-0.5", "初始科研16；每月科研-0.5", "初始科研14；每月科研-0.5", "初始科研" + EXTREME_CURSE.research + "；每月科研-0.5"]],
    ["special-finite-life", ["总SAN 300；不可回复", "总SAN 240；不可回复", "总SAN 200；不可回复", "总SAN 180；不可回复", "总SAN " + EXTREME_CURSE.san + "；不可回复"]],
    ["cursed-debt", ["初始债务10；月利率2%", "初始债务20；月利率2%", "初始债务30；月利率2%", "初始债务40；月利率2%", "初始债务" + EXTREME_CURSE.debt + "；月利率2%"]],
  ] as const)("renders %s as five mutually exclusive curse choices", (roleId, effects) => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = roleId;
    const html = renderApp(createInitialState(), account);
    expect(html).toContain("data-selection-mode=\"exclusive\"");
    expect(html.match(/data-ui-talent-tree-node="0-\d+"/g)).toHaveLength(5);
    expect(html.split('class="lobby-profile-growth-card')[1]?.match(/<path d=/g) ?? null).toBeNull();
    expect(html).not.toContain('class="lobby-normal-tree-node-level"');
    expect(html).not.toContain("前一难度博士毕业后解锁下一难度");
    for (const difficulty of ["简单", "中等", "困难", "地狱", "极限"]) expect(html).toContain(`（${difficulty}）</strong>`);
    expect(html).not.toContain('最高难度博士毕业：');
    for (const effect of effects) {
      expect(html).toContain(effect);
    }
  });

  it("previews the chosen reversed tree with OR unlocks and its fixed curse", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "chosen-reversed";
    const state = createInitialState();
    const before = JSON.stringify({ account, state });
    const html = renderApp(state, account);
    expect(html).toContain("is-chosen-reversed-tree");
    expect(html).toContain('data-prerequisite-mode="any" data-prerequisite-min-level="1"');
    expect(html.match(/data-ui-talent-tree-node="0-\d+"/g)).toHaveLength(11);
    expect(html.split('class="lobby-profile-growth-card')[1]?.match(/<path d=/g)).toHaveLength(10);
    expect(html).toContain('<path d="M75 160 H225" />');
    expect(html).toContain('<path d="M225 160 H375" />');
    for (const [id, row, column, cost, level, effect, prerequisites, icon] of [
      ["attribute-swap", 1, 1, 2, 1, "每月科研、社交、导师好感随机排列，不受抵抗影响", "", "network"],
      ["san-money-swap", 2, 1, 2, 1, "每月SAN、金币随机排列", "", "network"],
      ["post-phd-swap", 2, 3, 3, 1, "转博后每月科研、社交、导师好感、SAN、金币随机排列，不受抵抗影响", "group-event-focus game-event-focus", "rotate-ccw"],
      ["group-event-focus", 1, 2, 2, 4, "组内团建事件出现概率+100%/级", "attribute-swap san-money-swap", "users"],
      ["game-event-focus", 2, 2, 2, 4, "游戏放松事件出现概率+100%/级", "attribute-swap san-money-swap", "gamepad-2"],
      ["swap-breaks-cap", 2, 4, 2, 1, "属性交换可突破上限", "post-phd-swap", "infinity"],
      ["reverse-meter-alpha", 3, 1, 1, 3, "科研增长抵抗-10个百分点/级，下降抵抗+10个百分点/级", "", "brain"],
      ["reverse-meter-beta", 3, 2, 1, 3, "社交增长抵抗-10个百分点/级，下降抵抗+10个百分点/级", "reverse-meter-alpha", "users"],
      ["reverse-meter-gamma", 3, 3, 1, 3, "导师好感增长抵抗-10个百分点/级，下降抵抗+10个百分点/级", "reverse-meter-beta", "heart-handshake"],
      ["annual-highest-growth", 3, 4, 1, 3, "每学年末，科研、社交、导师好感中的最高项+1/级", "reverse-meter-gamma", "sprout"],
    ] as const) {
      const node = html.split("<button").find((markup) => markup.includes(`data-talent-id="${id}"`))?.split("</button>")[0] ?? "";
      expect(node).toContain(`style="grid-column:${column};grid-row:${row}"`);
      expect(node).toContain(`data-prerequisite-ids="${prerequisites}"`);
      expect(node).toContain(`data-cost="${cost}"`);
      expect(node).toContain(`data-lucide="${icon}"`);
      expect(node).toContain(`class="lobby-normal-tree-node-level">0/${level}</span>`);
      expect(node).toContain(effect);
    }
    const curse = html.split("<button").find((markup) => markup.includes('data-talent-id="fate-curse"'))?.split("</button>")[0] ?? "";
    expect(curse).toContain('data-lucide="skull"');
    expect(curse).toContain("SAN上限、科研、社交、导师好感、科研上限、社交上限、好感上限轮流在月初-1");
    expect(curse).not.toContain("lobby-normal-tree-node-level");
    expect(JSON.stringify({ account, state })).toBe(before);
  });

  it("previews the jealousy tree with OR unlocks and matching connections without applying effects", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "social-reversed";
    const state = createInitialState();
    const before = JSON.stringify({ account, state });
    const html = renderApp(state, account);
    expect(html).toContain("is-social-reversed-tree");
    expect(html).toContain('data-prerequisite-mode="any" data-prerequisite-min-level="1"');
    expect(html.match(/data-ui-talent-tree-node="0-\d+"/g)).toHaveLength(11);
    expect(html.split('class="lobby-profile-growth-card')[1]?.match(/<path d=/g)).toHaveLength(9);
    for (const path of [
      "M75 32 C145 32 155 96 225 96", "M75 96 H225", "M75 160 C145 160 155 96 225 96",
      "M225 96 H375", "M225 96 C295 96 305 160 375 160",
      "M375 96 H525", "M375 160 H525",
    ]) expect(html).toContain(`<path d="${path}" />`);
    for (const [id, row, column, cost, level, effect, prerequisites] of [
      ["social-to-san", 3, 4, 1, 3, "社交每提升1点，SAN+1/级", "fellow-add-social"],
      ["fellow-add-social", 3, 3, 1, 2, "人际栏添加同学，社交+1/级", "affinity-conversion"],
      ["social-loss-coins", 2, 4, 1, 3, "社交每降低1点，金币+1/级", "fellow-remove-social"],
      ["fellow-remove-social", 2, 3, 1, 2, "人际栏放弃同学，社交-1/级", "affinity-conversion"],
      ["peer-event-focus", 2, 1, 1, 4, "同门合作事件出现概率+100%/级", ""],
      ["junior-event-focus", 1, 1, 1, 4, "指导师弟师妹事件出现概率+100%/级", ""],
      ["senior-event-focus", 3, 1, 1, 4, "师兄师姐指导事件出现概率+100%/级", ""],
      ["affinity-conversion", 2, 2, 2, 1, "放弃同学时，每点默契依次转为导师好感、科研、SAN上限、好感上限、科研上限+1，循环分配", "peer-event-focus junior-event-focus senior-event-focus"],
      ["junior-bond", 1, 2, 1, 3, "麻烦师弟师妹默契+1/级", "junior-event-focus"],
      ["rejection-camaraderie", 3, 2, 2, 2, "每篇参与的同学论文首次被拒，与该同学默契+1/级", "senior-event-focus"],
    ] as const) {
      const node = html.split("<button").find((markup) => markup.includes(`data-talent-id="${id}"`))?.split("</button>")[0] ?? "";
      expect(node).toContain(`style="grid-column:${column};grid-row:${row}"`);
      expect(node).toContain(`data-prerequisite-ids="${prerequisites}"`);
      expect(node).toContain(`data-cost="${cost}"`);
      expect(node).toContain(`class="lobby-normal-tree-node-level">0/${level}</span>`);
      expect(node).toContain(effect);
    }
    const curse = html.split("<button").find((markup) => markup.includes('data-talent-id="social-stagnation"'))?.split("</button>")[0] ?? "";
    expect(curse).toContain("连续4个月社交未变化，下月初科研和社交各-1；此次社交下降也视为变化");
    expect(curse).toContain('data-lucide="skull"');
    expect(curse).toContain('style="grid-column:4;grid-row:1"');
    expect(curse).toContain('data-prerequisite-ids=""');
    expect(curse).not.toContain("lobby-normal-tree-node-level");
    expect(JSON.stringify({ account, state })).toBe(before);
  });

  it("previews the teacher child reversed reset branches without applying effects", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "teacher-child-reversed";
    const state = createInitialState();
    const before = JSON.stringify({ account, state });
    const html = renderApp(state, account);
    expect(html).toContain("is-teacher-child-reversed-tree");
    expect(html.match(/data-ui-talent-tree-node="0-\d+"/g)).toHaveLength(11);
    expect(html.split('class="lobby-profile-growth-card')[1]?.match(/<path d=/g)).toHaveLength(9);
    for (const path of [
      "M75 96 C145 96 155 32 225 32", "M75 96 H225", "M75 96 C145 96 155 160 225 160",
      "M225 160 H375", "M225 32 H375",
      "M225 32 C285 32 315 96 375 96", "M225 96 H375", "M225 160 C285 160 315 96 375 96",
      "M375 96 H525",
    ]) expect(html).toContain(`<path d="${path}" />`);
    expect(html).not.toContain("M300 32 V160");
    expect(html).toContain('aria-label="耳提面命：');
    expect(html).toContain('aria-label="特别关注：');
    expect(html).not.toMatch(/class="lobby-talent-tree-node[^>]* title=/);
    for (const [id, row, column, cost, level, effect, prerequisites] of [
      ["advisor-meeting-focus", 1, 1, 1, 4, "导师约谈事件出现概率+100%/级", ""],
      ["favor-reset", 2, 1, 1, 2, "导师好感上限-4/级", ""],
      ["group-meeting-focus", 3, 1, 1, 4, "组会汇报事件出现概率+100%/级", ""],
      ["reset-research", 3, 2, 2, 1, "导师好感重置时科研+1", "favor-reset"],
      ["reset-social", 1, 2, 2, 1, "导师好感重置时社交+1", "favor-reset"],
      ["reset-coins", 2, 2, 1, 4, "导师好感重置时金币补充到2/级", "favor-reset"],
      ["lower-favor-reset", 2, 3, 1, 4, "导师好感下降幅度+0.5/级", "reset-research reset-social reset-coins"],
      ["reset-research-cap", 3, 3, 1, 1, "导师好感重置时科研上限+1", "reset-research"],
      ["reset-social-cap", 1, 3, 1, 1, "导师好感重置时社交上限+1", "reset-social"],
      ["end-of-grace", 2, 4, 1, 3, "导师好感增长抵抗+10个百分点/级，下降抵抗-10个百分点/级", "lower-favor-reset"],
    ] as const) {
      const node = html.split("<button").find((markup) => markup.includes(`data-talent-id="${id}"`))?.split("</button>")[0] ?? "";
      expect(node).toContain(`style="grid-column:${column};grid-row:${row}"`);
      expect(node).toContain(`data-prerequisite-ids="${prerequisites}"`);
      expect(node).toContain(`data-cost="${cost}"`);
      expect(node).toContain(`class="lobby-normal-tree-node-level">0/${level}</span>`);
      expect(node).toContain(effect);
    }
    const curse = html.split("<button").find((markup) => markup.includes('data-talent-id="favor-burden"'))?.split("</button>")[0] ?? "";
    expect(curse).toContain('data-lucide="skull"');
    expect(curse).toContain("科研、社交实际增长扣减导师好感");
    expect(curse).toContain("好感低于6时重置为当前上限，并使上限+1");
    expect(curse).not.toContain("lobby-normal-tree-node-level");
    expect(html).toContain('data-prerequisite-mode="any"');
    expect(JSON.stringify({ account, state })).toBe(before);
  });

  it("previews the genius reversed talent tree with a research curse", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "genius-reversed";
    const state = createInitialState();
    const originalAccount = JSON.stringify(account);
    const originalState = JSON.stringify(state);
    const html = renderApp(state, account);
    const tree = html.match(/<div class="lobby-talent-tree is-designed-tree is-genius-reversed-tree(?: is-fixed-tree)?" role="group" aria-label="天赋树预览"[\s\S]*?<\/div>\s*<\/section>/)?.[0] ?? "";

    expect((tree.match(/data-ui-talent-tree-node="0-\d+"/g) ?? []).length).toBe(11);
    expect((tree.match(/<path d=/g) ?? []).length).toBe(9);
    expect(tree).toMatch(/data-talent-id="research-curse"[^>]*data-tier="fixed"[^>]*style="grid-column:4;grid-row:1"/);
    expect(tree).toContain("科研视为0");
    for (const [id, name, tier, row, maxLevel, cost, effect, icon, prerequisite] of [
      ["paper-opening", "记忆残响", 0, 3, 3, 1, "开局解锁论文卡片+1/级", "file-plus-2", ""],
      ["research-resilience", "重拾慧根", 1, 3, 3, 1, "科研增长抵抗降低10个百分点/级", "brain", "paper-opening"],
      ["knowledge-monetization", "以文谋生", 1, 1, 4, 1, "转博前每篇一作论文首次被拒后，金币+1/级", "coins", "research-wellness"],
      ["work-life-balance", "忍辱负重", 2, 1, 1, 3, "转博前每篇一作论文首次被拒后，SAN+4、SAN上限+1", "heart-pulse", "knowledge-monetization"],
      ["research-wellness", "百折不挠", 0, 1, 1, 3, "转博前每篇一作论文首次被拒后，科研能力+1", "shield-plus", ""],
      ["research-network", "正名之路", 1, 2, 1, 3, "转博时每篇已发表一作论文，科研能力+1", "handshake", "learning-from-rejection"],
      ["reputation-growth", "导师力挺", 2, 2, 1, 3, "科研提升→导师好感+1、好感上限+1", "heart-plus", "research-network"],
      ["learning-from-rejection", "屡败屡研", 0, 2, 4, 1, "每篇一作论文被拒后，三项分数+1/级", "rotate-ccw", ""],
      ["social-growth", "学界声援", 2, 3, 1, 3, "科研提升→社交能力+1、社交上限+1", "users", "research-network"],
      ["break-research-curse", "拨云见日", 3, 2, 1, 2, "科研达到20时破除视为0诅咒，且科研不再受上限限制", "sunrise", "work-life-balance reputation-growth social-growth"],
    ] as const) {
      const node = tree.split("<button").find((markup) => markup.includes(`data-talent-id="${id}"`))?.split("</button>")[0] ?? "";
      expect(node).toContain(`data-tier="${tier}"`);
      expect(node).toContain(`style="grid-column:${tier + 1};grid-row:${row}"`);
      expect(node).toContain(`data-prerequisite-ids="${prerequisite}"`);
      expect(node).toContain(`data-cost="${cost}"`);
      expect(node).toContain(`class="lobby-normal-tree-node-level">0/${maxLevel}</span>`);
      expect(node).toContain(name);
      expect(node).toContain(effect);
      expect(node).toContain(`data-lucide="${icon}"`);
    }
    for (const path of [
      "M75 32 H225", "M225 32 H375", "M75 96 H225", "M75 160 H225",
      "M225 96 H375", "M225 96 C295 96 305 160 375 160",
      "M375 32 C445 32 455 96 525 96", "M375 96 H525", "M375 160 C445 160 455 96 525 96",
    ]) expect(tree).toContain(`<path d="${path}" />`);
    expect(tree).not.toContain('data-talent-id="papers-to-insight"');
    expect(tree).toContain('data-prerequisite-mode="any" data-prerequisite-min-level="1"');
    const fixedNode = tree.split("<button").find((markup) => markup.includes('data-talent-id="research-curse"'))?.split("</button>")[0] ?? "";
    expect(fixedNode).toContain('data-lucide="skull"');
    expect(fixedNode).toContain('data-initial-level="1"');
    expect(fixedNode).not.toContain("lobby-normal-tree-node-level");
    expect(tree).not.toContain("data-ui-talent-tree-page-delta");
    expect(JSON.stringify(account)).toBe(originalAccount);
    expect(JSON.stringify(state)).toBe(originalState);
  });

  it("previews the rich reversed talent tree with money curse and four linked tiers", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "rich-reversed";
    const html = renderApp(createInitialState(), account);
    const tree = html.match(/<div class="lobby-talent-tree is-designed-tree is-rich-reversed-tree(?: is-fixed-tree)?" role="group" aria-label="天赋树预览"[\s\S]*?<\/div>\s*<\/section>/)?.[0] ?? "";

    expect((tree.match(/data-ui-talent-tree-node="0-\d"/g) ?? []).length).toBe(9);
    expect((tree.match(/<path d=/g) ?? []).length).toBe(9);
    expect(tree).toMatch(/data-talent-id="money-curse"[^>]*data-tier="fixed"[^>]*style="grid-column:4;grid-row:1"/);
    expect(tree).toContain("每月SAN/属性重置为0");
    for (const [id, name, tier, column, row, prerequisite] of [
      ["money-growth", "聚沙成塔", "0", "1", "1", ""],
      ["loss-to-money", "因祸得财", "0", "1", "3", ""],
        ["spend-to-break-curse", "破财消灾", "3", "4", "2", "investment-acceleration coin-game-comeback post-phd-money-conversion"],
      ["post-phd-money-conversion", "钱能通神", "1", "2", "2", "money-growth loss-to-money"],
      ["finance-master", "理财能手", "1", "2", "1", "money-growth"],
      ["coin-game", "金币游戏", "1", "2", "3", "loss-to-money"],
      ["coin-game-comeback", "败局翻盘", "2", "3", "3", "coin-game"],
      ["investment-acceleration", "快速周转", "2", "3", "1", "finance-master"],
    ] as const) {
      expect(tree).toMatch(new RegExp(`data-talent-id="${id}"[^>]*data-tier="${tier}"[^>]*style="grid-column:${column};grid-row:${row}"[^>]*data-prerequisite-ids="${prerequisite}"`));
      expect(tree).toContain(name);
    }
    expect(tree).toContain("每笔投资5金币，12个月后利息+1/级，可同时多笔");
    expect(tree).toContain("投资回报周期-1个月/级");
    expect(tree).toContain("转博后，每笔消费按金额随机分配，提升SAN、三项属性及三项属性上限");
    expect(tree).toContain("三项属性每减少1点，金币50%变为1.5倍、50%变为0.4倍；整轮结算，净亏损计消费");
      expect(tree).toContain("聚沙成塔：每月金币+1/级，1天赋点");
      expect(tree).toContain("破财消灾：累计每消耗50金币，金钱诅咒重置值+1，3天赋点");
    expect(tree).toContain("金币游戏失败后的倍率+0.05/级");
    const comeback = tree.split("<button").find((markup) => markup.includes('data-talent-id="coin-game-comeback"'))?.split("</button>")[0] ?? "";
    expect(comeback).toContain('data-cost="1"');
    expect(comeback).toContain('class="lobby-normal-tree-node-level">0/5</span>');
    const acceleration = tree.split("<button").find((markup) => markup.includes('data-talent-id="investment-acceleration"'))?.split("</button>")[0] ?? "";
    expect(acceleration).toContain('class="lobby-normal-tree-node-level">0/6</span>');
  });

  it("previews the sloth reversed talent tree with a fixed negative starting talent", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "normal-reversed";

    const html = renderApp(createInitialState(), account);
    const tree = html.match(/<div class="lobby-talent-tree is-designed-tree is-normal-reversed-tree(?: is-fixed-tree)?" role="group" aria-label="天赋树预览"[\s\S]*?<\/div>\s*<\/section>/)?.[0] ?? "";

    expect((tree.match(/data-ui-talent-tree-node="0-\d+"/g) ?? []).length).toBe(11);
    expect((tree.match(/<path d=/g) ?? []).length).toBe(8);
    expect(tree).toContain("极致怠惰");
    expect(tree).toContain('<path d="M75 96 H225" />');
    expect(tree).not.toContain('<path d="M75 32 C145 32 155 96 225 96" />');
    expect(tree).toContain("每学年末，科研、社交、导师好感+1");
    expect(tree).toMatch(/data-talent-id="sloth-core"[^>]*data-tier="fixed"[^>]*style="grid-column:4;grid-row:1"/);
    expect(tree).not.toContain('data-prerequisite-ids="sloth-core"');
    expect(tree).toContain('<path d="M75 32 H225" />');
    expect(tree).toContain('<path d="M75 160 H225" />');
    expect(tree).toMatch(/data-talent-id="monthly-san-recovery"[^>]*style="grid-column:1;grid-row:1"[^>]*data-prerequisite-ids=""/);
    expect(tree).toMatch(/data-talent-id="sloth-head-start"[^>]*style="grid-column:1;grid-row:2"[^>]*data-prerequisite-ids=""/);
    expect(tree).toMatch(/data-talent-id="restful-idle"[^>]*style="grid-column:1;grid-row:3"[^>]*data-prerequisite-ids=""/);
    expect(tree).toMatch(/data-talent-id="post-phd-recovery"[^>]*style="grid-column:2;grid-row:1"[^>]*data-prerequisite-ids="monthly-san-recovery"/);
    expect(tree).toMatch(/data-talent-id="post-phd-growth"[^>]*style="grid-column:2;grid-row:2"[^>]*data-prerequisite-ids="sloth-head-start"/);
    expect(tree).toMatch(/data-talent-id="sloth-annual-growth"[^>]*style="grid-column:3;grid-row:2"[^>]*data-prerequisite-ids="post-phd-growth"/);
    expect(tree).toMatch(/data-talent-id="year-summary-recovery"[^>]*style="grid-column:3;grid-row:3"[^>]*data-prerequisite-ids="coffee-lifeline"/);
    expect(tree).toMatch(/data-talent-id="full-san-research"[^>]*data-prerequisite-ids="year-summary-recovery san-cap-reserve"/);
    expect(tree).toContain('<path d="M375 160 C445 160 455 96 525 96" />');
    expect(tree).toContain("SAN消耗×2；转博后SAN消耗×3");
    expect(tree).not.toContain("全部扣除均生效");
    expect(tree).toContain('data-talent-id="sloth-core"');
    expect(tree).toContain('data-fixed="true"');
    expect(tree).toContain('data-initial-level="1"');
    expect(tree).toContain('class="lobby-talent-tree-node is-selected is-fixed"');
    expect(tree).not.toContain("1/1");
    expect(tree).toContain('class="lobby-talent-tree is-designed-tree is-normal-reversed-tree is-fixed-tree"');
    expect(tree).toContain("固定生效");
    expect([...tree.matchAll(/data-cost="(\d+)"/g)].map((match) => Number(match[1]))).toEqual([0, 1, 2, 1, 1, 2, 1, 1, 1, 2, 3]);
    expect(tree).toContain("休息后下次想idea、做实验、写论文+1/级，可叠加");
    expect(tree).toContain("每浪费1常规行动点，SAN上限+1/级，最多+10/级");
    expect(tree).toContain("操作开始前SAN为满时，科研能力视为+SAN/5");
    const sanCapNode = tree.split("<button").find((markup) => markup.includes('data-talent-id="san-cap-reserve"'))?.split("</button>")[0] ?? "";
    expect(sanCapNode).toContain('class="lobby-normal-tree-node-level">0/2</span>');
    for (const icon of ["skull", "heart-pulse", "sparkles", "hourglass", "heart-plus", "trending-up", "brain", "shield", "calendar-days"]) {
      expect(tree).toContain(`data-lucide="${icon}"`);
    }
    for (const name of ["松弛人生", "天纵不羁", "睡得好香", "无所事事", "天生我材", "困睡醒科", "日渐圆润", "忙里偷闲", "满血状态", "岁岁有成"]) {
      expect(tree).toContain(name);
    }
  });

  it("keeps the six original achievements alongside designed roles and retains unlock metadata", () => {
    const normalAchievements = getRoleLobbyAchievementDefinitions("normal");
    const reversedAchievements = getRoleLobbyAchievementDefinitions("normal-reversed");
    const richAchievements = getRoleLobbyAchievementDefinitions("rich");

    expect(normalAchievements.length).toBeGreaterThan(23);
    expect(normalAchievements.slice(0, 6).map((achievement) => achievement.id)).toEqual([
      "normal:first-pot",
      "normal:research-start",
      "normal:favorite",
      "normal:socialite",
      "normal:all-rounder",
      "normal:chair-upgrade",
    ]);
    expect(normalAchievements.slice(0, 5).every((achievement) => achievement.rewardText?.startsWith("经验+5，解锁"))).toBe(true);
    expect(normalAchievements[5]?.rewardText).toBe("解锁怠惰·大多数角色");
    expect(normalAchievements.slice(6).filter(achievement => !achievement.unlocksRoleId && !achievement.unlocksRoleIds?.length).every((achievement) =>
      ["normal:ending-master", "normal:ending-phd"].includes(achievement.id) ? achievement.rewardText === "经验倍率+1"
        : ["normal:self-reliance", "normal:truly-ordinary"].includes(achievement.id)
          ? ["经验+5", "全角色经验倍率+1"].includes(achievement.rewardText ?? "")
          : achievement.rewardText === (achievement.id.endsWith("-collector") && achievement.id !== "global:help-collector" ? "经验倍率+0.2" : "经验+5"))).toBe(true);
    expect(reversedAchievements.length).toBeGreaterThan(9);
    expect(reversedAchievements[0]).toMatchObject({
      id: "unlock:normal-reversed",
      unlocksRoleId: "normal-reversed",
    });
    expect(reversedAchievements.find(item => item.id === "global:deep-sleep")).toMatchObject({
      id: "global:deep-sleep",
      title: "睡得好香",
      description: "主动休息累计回复50SAN",
    });
    expect(richAchievements[0]).toMatchObject({ id: "unlock:rich", unlocksRoleId: "rich" });
  });

  it("shows the original completed unlock achievement in the global list without completing the newly owned role goals", () => {
    const account = createDefaultAccountProfile();
    account.roleProgress.rich.unlocked = true;
    account.roleProgress.normal.unlockedAchievementIds = ["normal:first-pot"];
    account.selectedLobbyRoleId = "rich";
    account.lobbyRoleAchievementPage = getAchievementDisplayPages("rich")
      .findIndex(page => page.achievements.some(item => item.id === "normal:first-pot"));

    const html = renderApp(createInitialState(), account);
    const achievementList = html.match(/<div class="lobby-profile-achievement-list">([\s\S]*?)<\/div>\s*<\/section>/)?.[1] ?? "";

    expect(html).toContain('data-achievement-id="normal:first-pot"');
    expect(html).not.toContain('data-achievement-id="unlock:rich"');
    expect(achievementList).toContain('class="lobby-profile-achievement is-unlocked" data-achievement-id="normal:first-pot"');
    expect(achievementList).not.toContain('class="lobby-profile-achievement is-unlocked" data-achievement-id="rich:f01"');
    expect(achievementList).toContain("金币达到30");
    expect(achievementList).toContain('class="achievement-scope-tag">大多数</span>');
    expect((achievementList.match(/<article /g) ?? []).length).toBe(
      getAchievementDisplayPages("rich")[account.lobbyRoleAchievementPage]!.achievements.length);
    expect(html).toContain(`class="lobby-profile-achievement-progress-count">1/${getAllAchievementDefinitions().length}</strong>`);
  });

  it("renders separate talent designs for normal, rich, genius, teacher-child, chosen, and social roles", () => {
    const account = createDefaultAccountProfile();
    account.roleProgress.normal.level = 10;

    const normalHtml = renderApp(createInitialState(), account);
    const otherRole = createDefaultAccountProfile();
    otherRole.selectedLobbyRoleId = "rich";
    const richHtml = renderApp(createInitialState(), otherRole);
    otherRole.selectedLobbyRoleId = "genius";
    const geniusHtml = renderApp(createInitialState(), otherRole);
    otherRole.selectedLobbyRoleId = "teacher-child";
    const teacherChildHtml = renderApp(createInitialState(), otherRole);
    otherRole.selectedLobbyRoleId = "chosen";
    const chosenHtml = renderApp(createInitialState(), otherRole);
    otherRole.selectedLobbyRoleId = "social";
    const socialHtml = renderApp(createInitialState(), otherRole);
    const treeMarkup = (html: string) => html.match(/<div class="lobby-talent-tree is-designed-tree is-(?:normal|rich|genius|teacher-child|chosen|social)-tree" role="group" aria-label="天赋树预览"[\s\S]*?<\/div>\s*<\/section>/)?.[0] ?? "";

    expect(normalHtml).toContain('天赋点 <strong class="lobby-talent-points-value">20</strong>');
    expect(normalHtml).toContain('class="lobby-talent-tree is-designed-tree is-normal-tree"');
    expect(richHtml).toContain('class="lobby-talent-tree is-designed-tree is-rich-tree"');
    expect(geniusHtml).toContain('class="lobby-talent-tree is-designed-tree is-genius-tree"');
    expect(teacherChildHtml).toContain('class="lobby-talent-tree is-designed-tree is-teacher-child-tree"');
    expect(chosenHtml).toContain('class="lobby-talent-tree is-designed-tree is-chosen-tree"');
    expect(socialHtml).toContain('class="lobby-talent-tree is-designed-tree is-social-tree"');
    expect(treeMarkup(normalHtml)).not.toBe(treeMarkup(richHtml));
    expect(treeMarkup(geniusHtml)).not.toBe(treeMarkup(richHtml));
    expect(treeMarkup(teacherChildHtml)).not.toBe(treeMarkup(geniusHtml));
    expect(treeMarkup(chosenHtml)).not.toBe(treeMarkup(teacherChildHtml));
    expect(treeMarkup(socialHtml)).not.toBe(treeMarkup(chosenHtml));
    for (const tree of [treeMarkup(normalHtml), treeMarkup(richHtml), treeMarkup(geniusHtml), treeMarkup(teacherChildHtml), treeMarkup(chosenHtml), treeMarkup(socialHtml)]) {
      expect(tree).not.toContain('lobby-talent-tree-artwork');
    }
  });

  it("shows the four-tier rich talent design with root funding and split paper rewards and one switchable gold power without spending points", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "rich";
    account.roleProgress.rich.unlocked = true;
    account.roleProgress.rich.level = 4;
    const html = renderApp(createInitialState(), account, { talentTreeSelectedNodeByPage: [8] });
    const tree = html.match(/<div class="lobby-talent-tree is-designed-tree is-rich-tree"[\s\S]*?<\/div>\s*<\/section>/)?.[0] ?? "";

    expect(html).toContain('天赋点 <strong class="lobby-talent-points-value">14</strong>');
    expect((tree.match(/data-ui-talent-tree-node="0-\d"/g) ?? []).length).toBe(9);
    expect((tree.match(/<path d=/g) ?? []).length).toBe(8);
    expect(tree).toContain('<path d="M375 32 C445 32 455 96 525 96" />');
    expect(tree).toContain('<path d="M375 160 C445 160 455 96 525 96" />');
    expect(tree).not.toContain('<path d="M225 96 H525" />');
    expect(tree).not.toContain('<path d="M375 32 H525" />');
    expect((tree.match(/class="lobby-normal-tree-node-level">0\/4<\/span>/g) ?? []).length).toBe(3);
    expect((tree.match(/class="lobby-normal-tree-node-level">0\/8<\/span>/g) ?? []).length).toBe(1);
    expect((tree.match(/class="lobby-normal-tree-node-level">0\/3<\/span>/g) ?? []).length).toBe(0);
    expect((tree.match(/class="lobby-normal-tree-node-level">0\/2<\/span>/g) ?? []).length).toBe(2);
    expect((tree.match(/class="lobby-normal-tree-node-level">0\/5<\/span>/g) ?? []).length).toBe(2);
    expect((tree.match(/class="lobby-normal-tree-node-level">0\/1<\/span>/g) ?? []).length).toBe(1);
    expect(tree).not.toContain('class="lobby-normal-tree-node-level">0/6</span>');
    for (const [name, effect, icon] of [
      ["红包拿来", "寒假事件中压岁钱+1/级", "gift"],
      ["千金小姐", "初始金币+2/级", "wallet"],
      ["带资进组", "导师科研经费+20/级", "hand-coins"],
      ["财富倍增", "转博时金币增加25%/级", "trending-up"],
      ["书中自有黄金屋α", "转博时每篇一作论文奖励1金币/级", "book-open"],
      ["书中自有黄金屋β", "转博时每篇合作论文奖励1金币/级", "users"],
      ["理财能手", "每笔投资5金币，12个月后利息+1/级，可同时多笔", "piggy-bank"],
      ["薪满意足", "实习收入+50%/级", "briefcase-business"],
      ["金之力", "开启后，每点SAN消耗转为金币-1；可在金币旁切换", "circle-dollar-sign"],
    ]) {
      expect(tree).toContain(name);
      expect(tree).toContain(effect);
      expect(tree).toContain(`data-lucide="${icon}"`);
    }
    expect(tree).toContain('data-talent-id="bring-funding" data-tier="0" data-fixed="false" aria-label="带资进组：导师科研经费+20/级，1天赋点" aria-pressed="false" style="grid-column:1;grid-row:2" data-cost="1" data-initial-level="0"');
    expect(tree).toContain('data-talent-id="knowledge-is-wealth" data-tier="1" data-fixed="false" aria-label="书中自有黄金屋α：转博时每篇一作论文奖励1金币/级，1天赋点" aria-pressed="false" style="grid-column:2;grid-row:3" data-cost="1" data-initial-level="0"');
    expect(tree).toMatch(/data-talent-id="bring-funding"[^>]*data-prerequisite-ids=""/);
    expect(tree).toMatch(/data-talent-id="knowledge-is-wealth-beta"[^>]*data-prerequisite-ids="bring-funding"/);
    expect(tree).toMatch(/data-talent-id="gold-power-alpha"[^>]*data-prerequisite-ids="work-pays-off investment-savvy"/);
    expect(tree).toContain('data-prerequisite-mode="any" data-prerequisite-min-level="1"');
    expect([...tree.matchAll(/data-cost="(\d+)"/g)].map((match) => Number(match[1]))).toEqual([1, 1, 1, 1, 1, 1, 2, 2, 0]);
    expect(tree).not.toContain("打工");
    expect(tree).not.toContain('data-talent-id="gold-power-beta"');
    expect(tree).not.toContain('data-talent-id="gold-power-gamma"');
    expect(tree).toContain('class="lobby-talent-tree-node is-selected" type="button" data-ui-talent-tree-node="0-8"');
    expect(html).toContain('class="lobby-normal-tree-detail" data-detail-index="8"');
    expect(tree).not.toContain('data-ui-talent-tree-page-delta');
  });

  it("shows the four-tier genius research and paper-score paths without spending points", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "genius";
    account.roleProgress.genius.unlocked = true;
    account.roleProgress.genius.level = 5;
    const html = renderApp(createInitialState(), account, { talentTreeSelectedNodeByPage: [9] });
    const tree = html.match(/<div class="lobby-talent-tree is-designed-tree is-genius-tree"[\s\S]*?<\/div>\s*<\/section>/)?.[0] ?? "";

    expect(html).toContain('天赋点 <strong class="lobby-talent-points-value">15</strong>');
    expect((tree.match(/data-ui-talent-tree-node="0-\d+"/g) ?? []).length).toBe(11);
    expect((tree.match(/<path d=/g) ?? []).length).toBe(9);
    expect(tree).toContain('<path d="M75 32 C145 32 155 96 225 96" />');
    expect(tree).toContain('<path d="M225 96 H375" />');
    expect(tree).not.toContain('<path d="M225 32 C295 32 305 96 375 96" />');
    expect(tree).toContain('<path d="M375 96 H525" />');
    expect(tree).toContain('data-prerequisite-mode="any" data-prerequisite-min-level="1"');
    expect(tree).toMatch(/data-talent-id="tireless-scholar"[^>]*data-prerequisite-ids="innate-insight"/);
    expect(tree).toMatch(/data-talent-id="thirst-for-knowledge"[^>]*data-cost="1"[^>]*data-prerequisite-ids="innate-insight"/);
    expect(tree).toMatch(/data-talent-id="experiment-practice"[^>]*data-prerequisite-ids="idea-insight"/);
    expect(tree).toMatch(/data-talent-id="academic-atmosphere"[^>]*data-prerequisite-ids="tireless-scholar"/);
    expect(tree).toMatch(/data-talent-id="proven-by-papers"[^>]*data-prerequisite-ids="thirst-for-knowledge"/);
    expect(tree).not.toMatch(/data-talent-id="proven-by-papers"[^>]*data-prerequisite-ids="tireless-scholar"/);
    expect(tree).toMatch(/data-talent-id="writing-mastery"[^>]*data-prerequisite-ids="experiment-practice"/);
    expect(tree).toMatch(/data-talent-id="lasting-work"[^>]*data-prerequisite-ids="writing-mastery"/);
    expect(tree).toMatch(/data-talent-id="rise-together"[^>]*data-prerequisite-ids="academic-atmosphere"/);
    expect(tree).toMatch(/data-talent-id="academic-confidence"[^>]*data-prerequisite-ids="proven-by-papers"/);
    expect([...tree.matchAll(/data-cost="(\d+)"/g)].map((match) => Number(match[1]))).toEqual([1, 1, 3, 1, 1, 1, 2, 1, 1, 1, 2]);
    expect([...tree.matchAll(/class="lobby-normal-tree-node-level">0\/(\d+)<\/span>/g)].map((match) => Number(match[1]))).toEqual([4, 3, 1, 1, 3, 3, 3, 3, 3, 5, 2]);
    for (const [name, effect, icon] of [
      ["生而知之", "初始科研能力+1/级", "brain"],
      ["灵光乍现", "永久想idea+3分/级", "lightbulb"],
      ["学而不倦", "每学年末，科研能力+1", "calendar-days"],
      ["求知若渴", "不断学习事件出现概率+100%", "book-open"],
      ["躬行求真", "永久做实验+3分/级", "flask-conical"],
      ["学术氛围", "同学加入时，其自身科研能力+1/级", "users"],
      ["以文证道", "转博时每篇已发表一作A类论文，科研能力及上限+1/级", "file-text"],
      ["妙笔成章", "永久写论文+3分/级", "notebook-pen"],
      ["共攀高峰", "你转博后，同学科研能力+2/级", "users"],
      ["历久弥新", "转博后未发表论文分数每月衰减率减少3个百分点/级", "hourglass"],
    ]) {
      expect(tree).toContain(name);
      expect(tree).toContain(effect);
      expect(tree).toContain(`data-lucide="${icon}"`);
    }
    expect(tree).toContain("学术氛围");
    expect(tree).toContain("以文证道");
    expect(tree).toContain("共攀高峰");
    expect(tree).not.toContain("学无止境");
    expect(tree).not.toContain("恋人");
    expect(tree).toContain('class="lobby-talent-tree-node is-selected" type="button" data-ui-talent-tree-node="0-9"');
    expect(html).toContain('class="lobby-normal-tree-detail" data-detail-index="9"');
    expect(tree).not.toContain('data-ui-talent-tree-page-delta');
  });

  it("previews teacher-child talents with three branches and shared appropriation prerequisites", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "teacher-child";
    account.roleProgress["teacher-child"].unlocked = true;
    account.roleProgress["teacher-child"].level = 5;
    const state = createInitialState();
    const originalAccount = JSON.stringify(account);
    const originalState = JSON.stringify(state);
    const html = renderApp(state, account, { talentTreeSelectedNodeByPage: [7] });
    const tree = html.match(/<div class="lobby-talent-tree is-designed-tree is-teacher-child-tree"[\s\S]*?<\/div>\s*<\/section>/)?.[0] ?? "";

    expect(html).toContain('天赋点 <strong class="lobby-talent-points-value">15</strong>');
    expect((tree.match(/data-ui-talent-tree-node="0-\d+"/g) ?? []).length).toBe(12);
    expect((tree.match(/<path d=/g) ?? []).length).toBe(10);
    expect(tree).toContain('data-prerequisite-mode="any" data-prerequisite-min-level="1"');
    for (const [id, name, effect, cost, maxLevel, prerequisites] of [
      ["near-the-source", "近水楼台", "初始导师好感+1/级", 1, 5, ""],
      ["growing-familiarity", "朝夕相处", "每学年末，导师好感+1", 3, 1, "near-the-source"],
      ["project-apprenticeship", "为组奉献", "同学加入后的前6个月，优先为实验室做项目", 2, 1, ""],
      ["resource-tilt", "资源倾斜", "每月从每位同学的工资中转移至多0.5金币给你", 3, 1, "project-apprenticeship"],
      ["publication-appropriation", "成果归我", "每位同学成功发表的第2篇论文，转为你的一作成果", 3, 1, "funding-shield family-patronage-gamma"],
      ["family-patronage", "长辈提携α", "导师好感达到12时，赠送1篇一作C类论文", 3, 1, ""],
      ["family-patronage-beta", "长辈提携β", "导师好感达到15时，赠送1篇一作B类论文", 3, 1, "family-patronage"],
      ["family-patronage-gamma", "长辈提携γ", "导师好感达到18时，赠送1篇一作A类论文", 3, 1, "family-patronage-beta"],
      ["mentor-insight", "名师点拨", "导师协作覆盖三项", 3, 1, "family-patronage-gamma"],
      ["funding-shield", "经费护航", "科研经费≥60且足够支付时，商店花销优先使用经费", 2, 1, "resource-tilt"],
      ["learning-by-osmosis", "耳濡目染", "每学年末，科研提升导师好感的10%/级", 3, 2, "growing-familiarity"],
      ["mentor-expectations", "师门厚望", "导师好感增长抵抗降低10个百分点/级", 1, 3, "learning-by-osmosis"],
    ] as const) {
      const node = tree.match(new RegExp('<button[^>]*data-talent-id="' + id + '"[\\s\\S]*?<\\/button>'))?.[0] ?? "";
      expect(node).toContain(name);
      expect(node).toContain(effect);
      expect(node).toContain('data-cost="' + cost + '"');
      expect(node).toContain('data-prerequisite-ids="' + prerequisites + '"');
      expect(node).toContain('class="lobby-normal-tree-node-level">0/' + maxLevel + '</span>');
    }
    expect(tree).not.toContain('<path d="M75 32 V160" />');
    expect(tree).toContain('<path d="M75 32 H225" />');
    expect(tree).toContain('<path d="M225 32 H375" />');
    expect(tree).toContain('<path d="M375 160 C445 160 455 96 525 96" />');
    expect(tree).not.toContain('data-talent-id="family-host"');
    expect(tree).not.toContain('data-talent-id="mentor-insight-beta"');
    expect(tree).toContain('<path d="M225 160 H375" />');
    expect(tree).toContain('<path d="M375 160 H525" />');
    expect(tree).toContain('<path d="M375 32 H525" />');
    expect(tree).toContain('<path d="M225 96 H375" />');
    expect(tree).toContain('<path d="M375 96 H525" />');
    expect(tree).not.toContain('data-talent-id="computing-support"');
    expect(tree).not.toContain('data-talent-id="workspace-renewal"');
    expect(tree).toContain('class="lobby-talent-tree-node is-selected" type="button" data-ui-talent-tree-node="0-7"');
    expect(html).toContain('class="lobby-normal-tree-detail" data-detail-index="7"');
    expect(tree).not.toContain('data-ui-talent-tree-page-delta');
    expect(JSON.stringify(account)).toBe(originalAccount);
    expect(JSON.stringify(state)).toBe(originalState);
  });

  it("previews eleven chosen talents with cross-connected event branches and negative disease growth", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "chosen";
    account.roleProgress.chosen.unlocked = true;
    account.roleProgress.chosen.level = 10;
    const state = createInitialState();
    const originalAccount = JSON.stringify(account);
    const originalState = JSON.stringify(state);
    const html = renderApp(state, account, { talentTreeSelectedNodeByPage: [9] });
    const tree = html.match(/<div class="lobby-talent-tree is-designed-tree is-chosen-tree"[\s\S]*?<\/div>\s*<\/section>/)?.[0] ?? "";

    expect(html).toContain('天赋点 <strong class="lobby-talent-points-value">20</strong>');
    expect((tree.match(/data-ui-talent-tree-node="0-\d+"/g) ?? []).length).toBe(11);
    expect((tree.match(/<path d=/g) ?? []).length).toBe(11);
    expect(tree).toContain('data-prerequisite-mode="any" data-prerequisite-min-level="1"');
    for (const [id, name, effect, cost, maxLevel, prerequisites] of [
      ["favored-by-fate", "天命所眷", "初始科研、社交、导师好感、金币+1/级", 3, 3, ""],
      ["athletic-prodigy", "运动健将", "组内团建事件中羽毛球实力+20/级", 1, 2, ""],
      ["lasting-fortune", "福运绵长", "科研、社交、导师好感增长抵抗降低10个百分点/级", 2, 3, "balanced-growth"],
      ["lucky-hand", "牌运亨通", "组内团建事件中打牌胜率+20%/级", 1, 2, ""],
      ["rare-color-fate", "异色之缘", "游戏放松事件中游玩洛克王国必定捉到异色", 1, 1, "athletic-prodigy lucky-hand"],
      ["effortless-reinstall", "手到擒来", "显卡故障事件中自己重装必定成功", 1, 1, "athletic-prodigy lucky-hand"],
      ["fortunate-health", "吉人天相", "每月疾病概率-1%/级", 1, 5, "rare-color-fate effortless-reinstall"],
      ["complete-potential", "查缺补漏", "转博时，科研、社交、导师好感补齐至三者最高值，不受抵抗影响", 5, 1, "favored-by-fate"],
      ["balanced-growth", "齐头并进", "转博后每学年末，科研、社交、导师好感中的最低项+1/级", 1, 3, "complete-potential"],
      ["misfortune-to-fortune", "否极泰来", "疾病概率可为负数，每满-50%，全属性+1/级", 1, 3, "fortunate-health"],
      ["healthy-mind", "心宽体健", "疾病概率可为负数，每满-50%，SAN上限+1/级", 1, 3, "fortunate-health"],
    ] as const) {
      const node = tree.match(new RegExp('<button[^>]*data-talent-id="' + id + '"[\\s\\S]*?<\\/button>'))?.[0] ?? "";
      expect(node).toContain(name);
      expect(node).toContain(effect);
      expect(node).toContain('data-cost="' + cost + '"');
      expect(node).toContain('data-prerequisite-ids="' + prerequisites + '"');
      expect(node).toContain('class="lobby-normal-tree-node-level">0/' + maxLevel + '</span>');
    }
    for (const [id, tier, column, row] of [
      ["athletic-prodigy", 0, 1, "2"],
      ["lucky-hand", 0, 1, "3"],
      ["rare-color-fate", 1, 2, "2"],
      ["effortless-reinstall", 1, 2, "3"],
      ["fortunate-health", 2, 3, "2 / 4"],
      ["complete-potential", 1, 2, "1"],
      ["balanced-growth", 2, 3, "1"],
      ["lasting-fortune", 3, 4, "1"],
      ["misfortune-to-fortune", 3, 4, "2"],
      ["healthy-mind", 3, 4, "3"],
    ] as const) {
      const node = tree.match(new RegExp('<button[^>]*data-talent-id="' + id + '"[^>]*>'))?.[0] ?? "";
      expect(node).toContain('data-tier="' + tier + '"');
      expect(node).toContain('grid-column:' + column + ';grid-row:' + row);
    }
    for (const path of [
      "M75 32 H225", "M225 32 H375", "M375 32 H525",
      "M75 96 H225", "M75 160 H225",
      "M75 96 C145 96 155 160 225 160", "M75 160 C145 160 155 96 225 96",
      "M225 96 C295 96 305 128 375 128", "M225 160 C295 160 305 128 375 128",
      "M375 128 C445 128 455 96 525 96", "M375 128 C445 128 455 160 525 160",
    ]) expect(tree).toContain('<path d="' + path + '" />');
    expect(tree).not.toContain('<path d="M225 32 H525" />');
    expect(tree).not.toContain('<path d="M75 128 H225" />');
    expect(tree).toContain('class="lobby-talent-tree-node is-selected" type="button" data-ui-talent-tree-node="0-9"');
    expect(html).toContain('class="lobby-normal-tree-detail" data-detail-index="9"');
    expect(tree).not.toContain('data-ui-talent-tree-page-delta');
    expect(JSON.stringify(account)).toBe(originalAccount);
    expect(JSON.stringify(state)).toBe(originalState);
  });

  it("previews twelve social talents with exact costs, caps and connected branches without allocating points", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "social";
    account.roleProgress.social.unlocked = true;
    account.roleProgress.social.level = 10;
    const state = createInitialState();
    const originalAccount = JSON.stringify(account);
    const originalState = JSON.stringify(state);
    const nodes = [
      ["natural-charisma", "八面玲珑", "初始社交+1/级", 1, 5, "", 0, "smile"],
      ["supporting-juniors", "提携后进", "指导师弟师妹事件出现概率+100%/级", 1, 2, "", 0, "user-round"],
      ["growing-connections", "左右逢源", "每学年末，社交+1", 3, 1, "natural-charisma", 1, "calendar-days"],
      ["peer-camaraderie", "同窗共进", "同门合作事件出现概率+100%/级", 1, 2, "", 0, "handshake"],
      ["circle-of-friends", "高朋满座", "转博时人际栏每位同学使社交+1/级、社交上限+1/级", 2, 2, "growing-connections", 2, "users"],
      ["senior-mentorship", "师友相助", "师兄师姐指导事件出现概率+100%/级", 1, 2, "peer-camaraderie supporting-juniors", 1, "graduation-cap"],
      ["kindly-reviewed", "人缘加持", "转博后，全实验室心软审稿人概率+你的社交×1%/级", 1, 5, "circle-of-friends", 3, "heart"],
      ["collective-wisdom", "群策群力", "同学协作分+50%/级", 2, 2, "paper-camaraderie", 3, "network"],
      ["junior-delegation", "借力后进", "麻烦师弟师妹不扣社交", 1, 1, "supporting-juniors", 1, "hand-helping"],
      ["junior-bond", "投桃报李", "麻烦师弟师妹默契+1/级", 1, 3, "junior-delegation", 2, "heart-handshake"],
      ["paper-camaraderie", "珠联璧合", "合作发表论文提升的默契+1/级", 2, 2, "senior-mentorship", 2, "file-heart"],
      ["overflow-social", "人多势众", "人际栏同学溢出转为社交+1/级", 2, 2, "junior-bond paper-camaraderie", 3, "user-round-plus"],
    ] as const;

    for (const [index, [id, name, effect, cost, maxLevel, prerequisites, tier, icon]] of nodes.entries()) {
      const html = renderApp(state, account, { talentTreeSelectedNodeByPage: [index] });
      const tree = html.match(/<div class="lobby-talent-tree is-designed-tree is-social-tree"[\s\S]*?<\/div>\s*<\/section>/)?.[0] ?? "";
      const node = tree.match(new RegExp('<button[^>]*data-talent-id="' + id + '"[\\s\\S]*?<\\/button>'))?.[0] ?? "";
      expect(html).toContain('天赋点 <strong class="lobby-talent-points-value">20</strong>');
      expect((tree.match(/data-ui-talent-tree-node="0-\d+"/g) ?? []).length).toBe(12);
      expect((tree.match(/<path d=/g) ?? []).length).toBe(11);
      expect(tree).not.toContain("笔下留情");
      expect(tree).not.toContain("社交及其上限");
      expect(tree).toContain('data-prerequisite-mode="any" data-prerequisite-min-level="1"');
      expect(node).toContain(name);
      expect(node).toContain(effect);
      expect(node).toContain('data-cost="' + cost + '"');
      expect(node).toContain('data-tier="' + tier + '"');
      expect(node).toContain('data-prerequisite-ids="' + prerequisites + '"');
      expect(node).toContain('data-lucide="' + icon + '"');
      expect(node).toContain('class="lobby-normal-tree-node-level">0/' + maxLevel + '</span>');
      expect(node).toContain('class="lobby-talent-tree-node is-selected"');
      expect(node).not.toContain('仅预览');
      expect(html).toContain('class="lobby-normal-tree-detail" data-detail-index="' + index + '"');
      expect(tree).not.toContain('data-ui-talent-tree-page-delta');
      for (const path of ["M75 32 H225", "M225 32 H375", "M375 32 H525", "M75 160 H225", "M225 160 H375", "M375 160 H525"]) {
        expect(tree).toContain('<path d="' + path + '" />');
      }
      for (const path of ["M75 96 H225", "M225 96 H375", "M375 96 H525", "M75 96 C145 96 155 160 225 160", "M375 160 C445 160 455 96 525 96"]) {
        expect(tree).toContain('<path d="' + path + '" />');
      }
    }
    expect(JSON.stringify(account)).toBe(originalAccount);
    expect(JSON.stringify(state)).toBe(originalState);
  });

  it("shows the selected normal talent without allocating it", () => {
    const account = createDefaultAccountProfile();
    account.roleProgress.normal.level = 3;
    const html = renderApp(createInitialState(), account, { talentTreeSelectedNodeByPage: [4] });
    const tree = html.match(/<div class="lobby-talent-tree is-designed-tree is-normal-tree"[\s\S]*?<\/div>\s*<\/section>/)?.[0] ?? "";

    expect(tree).toContain('class="lobby-talent-tree-node is-selected" type="button" data-ui-talent-tree-node="0-4"');
    expect(html).toContain('class="lobby-normal-tree-detail" data-detail-index="4"');
    expect(html).toContain('data-detail-index="0" hidden');
    expect(html).toContain('天赋点 <strong class="lobby-talent-points-value">13</strong>');
    expect(account.roleProgress.normal.level).toBe(3);
  });

  it("keeps the selected talent-tree page and node across setup renders", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "normal";
    const html = renderApp(createInitialState(), account, {
      activeRoleRailView: "messages",
      talentTreePageIndex: 1,
      talentTreeSelectedNodeByPage: [2],
    });

    expect(html).toContain('class="lobby-talent-tree is-designed-tree is-normal-tree" role="group" aria-label="天赋树预览" data-active-page="0"');
    expect(html).toContain('class="lobby-talent-tree-page is-active is-designed-page" data-tree-page="0"');
    expect(html).toContain('class="lobby-talent-tree-node is-selected" type="button" data-ui-talent-tree-node="0-2"');
    expect(html).not.toContain('class="lobby-talent-tree-page is-active is-entering"');
  });

  it("paginates the global roster and clamps a stale page index", () => {
    const account = createDefaultAccountProfile();
    account.lobbyRoleAchievementPage = 1;
    const html = renderApp(createInitialState(), account);

    const achievementList = html.match(/<div class="lobby-profile-achievement-list">([\s\S]*?)<\/div>\s*<\/section>/)?.[1] ?? "";
    expect(html).toContain('data-action="change-role-achievement-page"');
    expect((achievementList.match(/<article class="lobby-profile-achievement/g) ?? []).length)
      .toBe(getAchievementDisplayPages("normal")[1]!.achievements.length);
    for (const achievement of getAchievementDisplayPages("normal")[1]!.achievements) {
      expect(achievementList).toContain(`data-achievement-id="${achievement.id}"`);
    }
    expect(achievementList).not.toContain("小有积蓄");
    expect(html).toContain(`class="achievement-page-index">2/${getAchievementDisplayPages("normal").length}</span>`);
    const pages = getAchievementDisplayPages("normal");
    account.lobbyRoleAchievementPage = pages.length + 100;
    const lastPageHtml = renderApp(createInitialState(), account);
    for (const achievement of pages.at(-1)!.achievements) {
      expect(lastPageHtml).toContain(`data-achievement-id="${achievement.id}"`);
    }
    expect(lastPageHtml).toContain('data-action="change-role-achievement-page" data-delta="1" disabled');
    expect(lastPageHtml).toContain(`class="lobby-profile-achievement-progress-count">0/${getAllAchievementDefinitions().length}</strong>`);
    expect(html).not.toContain("办公椅 0/1 · 工学椅 0/1");
  });

  it("keeps all four cursed roles on the second page", () => {
    const account = createDefaultAccountProfile();
    account.selectedLobbyRoleId = "special-finite-life";
    account.lobbyRolePage = 1;
    const html = renderApp(createInitialState(), account);

    for (const role of getRoleOptions()) {
      expect(html.includes(`data-role-id="${role.id}"`)).toBe(isCursedRole(role.id));
    }
    expect((html.match(/class="lobby-page-dot(?: is-active)?"/g) ?? []).length).toBe(2);
    expect(html).toContain('class="lobby-page-dot is-active"');
    expect(html).toContain('aria-label="第2页"');
    expect(html).toContain('aria-current="page" disabled');
    expect(html).not.toContain("天选之人");
    expect((html.match(/data-action="select-role"/g) ?? []).length).toBe(4);
    expect((html.match(/class="lobby-role-row"/g) ?? []).length).toBe(2);
    expect(html).toContain("有限人生");
    expect(html).toContain("天才迟暮");
    expect(html).not.toContain("百变旦旦");
    expect(html).not.toContain("魅力妲己");
    expect(html).toContain("体弱多病");
    expect(html).toContain("寒门负重");
    expect(html).not.toContain('class="lobby-role-card-mode-band is-special"');
    expect(html).toContain("诅咒");
  });

  it("renders the unified desktop workbench shell after enrollment", () => {
    const state = createEnrolledTestState();
    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).toContain('data-phase="playing"');
    expect(html).toContain('data-scale-mode="fixed"');
    expect(html).toContain('class="play-stage-scale"');
    expect(html).toContain('class="play-stage"');
    expect(html).toContain('<span>事件</span>');
    for (const icon of ["bell", "microscope", "users-round", "shopping-cart", "trophy", "sprout", "settings"]) {
      expect(html).toContain(`<span class="center-tab-icon" aria-hidden="true"><i data-lucide="${icon}"></i></span>`);
    }
    expect(html).toContain("科研");
    expect(html).toContain("人际");
    expect(html).toContain("商店");
    expect(html).toContain('<span>成果</span>');
    expect(html).toContain("天赋");
    expect(html).toContain("设置");
    expect(html).toContain('<span class="center-tab-next-label">下一月</span>');
    expect(html).toContain('<span class="center-tab-next-arrow" aria-hidden="true">→</span>');
    expect(html).toMatch(/class="center-tab-btn center-tab-btn-next"[\s\S]*?data-action="next-month"[\s\S]*?disabled aria-disabled="true"/);
    expect(html).toContain('class="center-tab-badge is-blocking"');
    expect(html).toContain('class="play-workbench"');
    expect(html).toContain("play-left-rail");
    expect(html).toContain("play-center-column");
    expect(html).not.toContain("play-center-artwork");
    expect(html).toContain("play-right-rail");
    expect(html).toContain('class="new-attr-panel"');
    expect(html).toContain('data-tooltip="当前疾病概率 0%｜月末结算 -2%"');
    expect(html).toContain('data-tooltip="科研增减抵抗0%\n科研任务SAN减免0"');
    expect(html).toContain('data-tooltip="社交增减抵抗0%"');
    expect(html).toContain('data-tooltip="好感增减抵抗0%"');
    expect(html).toContain("SAN值");
    expect(html).toContain("永久效果");
    expect(html).toContain("本月效果");
    expect(html).toContain("下次效果");
    expect(html).toContain("下个月初");
    expect((html.match(/class="new-effect-subtitle"/g) ?? []).length).toBeGreaterThanOrEqual(5);
    expect(html).toContain('data-effect-sources=');
    expect(html).toContain('data-effect-id="next-month-san"');
    expect(html).not.toContain('data-effect-id="next-month-gold"');
    expect(html).toContain("待办事件");
    expect(html).not.toContain("事件预告");
    expect(html).not.toContain("事件记录");
    expect(html).toContain('class="event-panel"');
    expect(html).not.toContain('class="event-header-row"');
    expect(html).toContain('class="event-log-panel log-panel"');
    expect(html).not.toContain('class="event-content-box"');
    expect(html).toContain('id="pending-event-list"');
    expect(html).toContain('class="event-card"');
    expect(html).toContain('data-ui-open-event-id=');
    expect(html).toMatch(/class="event-ddl-badge" data-deadline="(?:blocking|pending)"><span class="event-deadline-context">期限 <\/span>/);
    expect(html).not.toContain('class="event-card-row"');
    expect(html).not.toContain('class="event-card-preview"');
    expect(html).toContain('id="workstation-section"');
    expect(html).toContain('class="workstation-main-actions"');
    expect(html).toContain('class="workstation-action-points"');
    expect(html).toContain('class="workstation-paper-grid"');
    expect(html).not.toContain('class="conf-info-compact"');
    expect(html).toContain('id="shop-panel-col2"');
    expect(html).toContain('id="relationship-section"');
    expect(html).toContain('class="rel-card-grid"');
    expect(html.match(/class="rel-card /g) ?? []).toHaveLength(6);
    expect(html).toContain('class="rel-card locked rel-card-lover-locked"');
    expect(html).not.toContain('class="rel-switch-btns"');
    expect(html).not.toContain('class="rel-current-card"');
    expect(html).toContain('id="research-section"');
    expect(html).not.toContain('class="section-empty play-module-lock-state">入学后开放</div>');
    expect(html).not.toContain('class="research-dashboard-header"');
    expect(html).not.toContain('class="research-filter-stack"');
    expect(html).toContain('class="research-compact-layout"');
    expect(html).toContain('class="research-switch-btns research-paper-list"');
    expect(html).toContain('class="talent-panel"');
    expect(html).toContain('class="talent-items-list"');
    expect(html).toContain('class="settings-panel"');
    expect(html).toContain('id="settings-panel-content"');
    expect(html).toContain('class="settings-sections"');
    expect(html).not.toContain('class="settings-group"');
    expect(html).not.toContain('class="settings-plan"');
    expect(html).not.toContain("后续计划");
    expect(html).not.toContain('data-ui-layout-toggle="debug-event-rail"');
    expect(html).not.toContain('data-ui-layout-toggle="debug-bottom-bar"');
    expect(html).toContain('data-ui-open-debug-window');
    expect(html).toContain('data-ui-open-feedback');
    expect(html).not.toContain('id="debug-bottom-bar"');
    expect(html).not.toContain('class="debug-bottom-stat-grid"');
    expect(html).not.toContain('class="debug-bottom-time-grid"');
    expect(html).not.toContain('id="debug-event-rail"');
    expect(html).not.toContain('data-debug-journal-target=');
    expect(html).not.toContain('data-action="debug-add-paper"');
    expect(html).not.toContain('data-action="debug-add-all-buffs"');
    expect(html).not.toContain('class="debug-event-rail-title"');
    expect(html).not.toContain('class="debug-event-category-title"');
    expect(html).not.toContain("测试事件");
    expect(html).not.toContain('class="debug-menu"');
    expect(html).not.toContain("属性调整");
    expect(html).not.toContain("事件触发");
    expect(html).not.toContain('class="settings-attr-grid"');
    expect(html).not.toContain('class="settings-event-grid"');
    expect(html).not.toContain('data-action="debug-adjust-stat"');
    expect(html).not.toContain('data-action="debug-shift-month"');
    expect(html).not.toContain('data-action="debug-trigger-event"');
    expect(html).not.toContain('data-event-id="conference"');
    expect(html).not.toContain('data-event-id="before-grad-school"');
    expect(html).not.toContain('data-action="force-next-month"');
    expect(html).not.toContain('aria-label="删除当前阻塞事件并真实结算下一月"');
    expect(html).not.toContain('data-action="restart-game"');
    expect(html).toContain('data-action="quit-game"');
    expect(html).toContain('data-action="reset-game"');
    expect(html).toContain('data-lucide="log-out"');
    expect(html).toContain('data-lucide="house"');
    expect(html).toContain("主动退学");
    expect(html).toContain("返回开始页面");
    expect(html).not.toContain("主题选择");
    expect(html).not.toContain("本轮概览");
    expect(html).not.toContain("存档占位");
    expect(html).not.toContain("暂无手动存档");
    expect(html).not.toContain("研究生工作台");
    expect(html).not.toContain("时间与待办");
    expect(html).not.toContain('class="play-workbench-header"');
    expect(html).not.toContain('class="play-workbench-metrics"');
    expect(html).not.toContain("角色图鉴");
  });

  it("keeps the role portrait in the lobby and out of the monthly workspace", () => {
    const account = createDefaultAccountProfile();
    const lobby = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    expect(renderApp(lobby, account)).toContain("01_normal_upright_final_detail.webp");
    const state = dispatchAction(lobby, "start-game", { roleId: "normal" });
    for (const totalMonths of [0, 1, 12]) {
      const html = renderApp({ ...state, totalMonths }, account);
      expect(html).not.toMatch(/play-center-(?:artwork|cast|portrait)|_final_(?:card|detail)\.webp/);
    }
  });

  it("keeps the main layout and settings free of accidental debug openers", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });

    const html = renderApp(state, createDefaultAccountProfile(), {
      activePlayTab: "settings",
    });
    expect(html).not.toContain('id="debug-event-rail"');
    expect(html).not.toContain('id="debug-bottom-bar"');
    expect(html).not.toContain("has-debug-bar");
    expect(html).not.toContain("has-debug-bottom-bar");
    expect(html).not.toContain('data-ui-layout-toggle=');
    expect(html).not.toContain('data-action="debug-');
    expect(html).not.toContain('data-action="force-next-month"');

    const settings = html.match(/<section[^>]*data-tab-panel="settings"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? "";
    expect(settings).toContain('data-ui-open-debug-window');
    expect(settings).toContain("测试模式");
    expect(settings).not.toContain("打开调试面板");
    expect(settings).toContain('data-action="quit-game"');
    expect(settings).not.toContain('data-action="restart-game"');
    expect(settings).toContain('data-action="reset-game"');
    expect(settings).toContain('data-ui-open-feedback');
    expect(settings).not.toContain('settings-quit-row');
  });

  it("advertises the active reading action but not deferred panel actions", () => {
    let state = createAdmittedTestState();
    state = dispatchAction(state, "next-month");
    state = {
      ...state,
      eventQueue: [],
      player: { ...state.player, money: 10 },
    };

    const html = renderApp(state, createDefaultAccountProfile());
    const getTabHtml = (tabId: string): string => (
      html.match(new RegExp(`<button[^>]*data-ui-play-tab="${tabId}"[^>]*>([\\s\\S]*?)<\\/button>`))?.[0] ?? ""
    );

    expect(getTabHtml("events")).not.toContain("is-blocking");
    expect(html).toMatch(/class="center-tab-btn center-tab-btn-next"[\s\S]*?data-action="next-month"/);
    expect(html.match(/<button[\s\S]*?class="center-tab-btn center-tab-btn-next"[\s\S]*?<\/button>/)?.[0]).not.toContain("disabled");
    expect(getTabHtml("workstation")).toContain(`aria-label="行动点 ${state.actionState.limit - state.actionState.used} · AI行动 0 次 · 可投稿 0 篇"`);
    expect(getTabHtml("relationship")).toContain("center-tab-badge is-available");
    expect(getTabHtml("shop")).not.toContain("center-tab-badge is-available");

    const advisorCard = getRelationshipCardHtml(html, "advisor");
    expect(advisorCard).toContain('data-rel-type-pill="advisor"');
    expect(advisorCard.match(/role="progressbar"/g)).toHaveLength(3);
    expect(advisorCard).toContain('data-action="advisor-project" data-project-type="horizontal"');
    const readButton = html.match(/<button[^>]*class="compact-action-btn workstation-main-action-btn is-read"[^>]*data-action="read-paper"[^>]*>/)?.[0] ?? "";
    expect(readButton).not.toBe("");
    expect(readButton).not.toContain("disabled");
    expect(readButton).not.toContain('data-gameplay-status="deferred"');
  });

  it("counts a player's advisor action after the mentor's automatic monthly project", () => {
    const state = createEnrolledTestState();
    state.eventQueue = [];
    state.advisorProgressState.lastAdvisorProjectTotalMonths = state.totalMonths;
    state.advisorProgressState.lastProjectTotalMonths = state.totalMonths;
    state.advisorProgressState.lastPlayerProjectTotalMonths = null;
    state.player.san = 20;
    const html = renderApp(state, createDefaultAccountProfile());
    const tab = html.match(/<button[^>]*data-ui-play-tab="relationship"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(tab).toContain('aria-label="1 个可用操作">1</span>');
  });

  it("locks the workstation before enrollment", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });

    const html = renderAppWithAnimations(state, createDefaultAccountProfile());
    const readButton = html.match(/<button[^>]*class="compact-action-btn workstation-main-action-btn is-read"[^>]*>/)?.[0] ?? "";

    expect(readButton).toBe("");
    expect(html).toContain("入学后开放");
    const researchTab = html.match(/<button[^>]*data-ui-play-tab="workstation"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(researchTab).not.toContain("center-tab-badge");
  });

  it("shows the enrollment lock before workstation action conditions", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    const noPaperHtml = renderAppWithAnimations(state, createDefaultAccountProfile());
    const ideaButton = noPaperHtml.match(/<button[^>]*data-action="research-paper"[^>]*data-paper-action-type="idea"[^>]*>/)?.[0] ?? "";

    expect(ideaButton).toBe("");
    expect(noPaperHtml).toContain("入学后开放");

    const exhaustedState = {
      ...state,
      actionState: { ...state.actionState, used: state.actionState.limit },
    };
    const exhaustedHtml = renderAppWithAnimations(exhaustedState, createDefaultAccountProfile());
    const restButton = exhaustedHtml.match(/<button[^>]*class="compact-action-btn workstation-main-action-btn is-rest"[^>]*>/)?.[0] ?? "";

    expect(restButton).toBe("");
  });

  it("locks lover dates before enrollment", () => {
    const initial = dispatchAction(createInitialState(), "start-game", { roleId: "normal" });
    const state = {
      ...initial,
      relationshipState: { ...initial.relationshipState, loverCount: 1 },
      loverState: activateLover("smart", initial.totalMonths, "male"),
      loverProgressState: { ...initial.loverProgressState, active: true },
    };
    const html = renderAppWithAnimations(state, createDefaultAccountProfile(), { activePlayTab: "relationship" });
    const loverCard = getRelationshipCardHtml(html, "lover");
    const dateButtons = loverCard.match(/<button class="btn-sm rel-action-btn[^>]*>[\s\S]*?<\/button>/g) ?? [];

    expect(loverCard).toBe("");
    expect(dateButtons).toHaveLength(0);
    expect(html).toContain("入学后开放");
  });

  it("moves the total event count from the center tab to the pending-event heading", () => {
    let state = dispatchAction(createInitialState(), "start-game", { roleId: "normal" });
    const blockingEvent = state.eventQueue[0];
    if (!blockingEvent) throw new Error("blocking event is missing");
    const deferredEvent = {
      ...blockingEvent,
      id: "deferred-event",
      chainId: "deferred-event",
      deadlineMonths: 1,
      queueOrder: blockingEvent.queueOrder + 1,
    };
    const getEventTabHtml = (html: string): string => (
      html.match(/<button[^>]*data-ui-play-tab="events"[^>]*>([\s\S]*?)<\/button>/)?.[0] ?? ""
    );
    const getPendingHeadingHtml = (html: string): string => (
      html.match(/<span class="new-calendar-title">([\s\S]*?<span>待办事件<\/span>[\s\S]*?)<\/span>/)?.[0] ?? ""
    );

    state = { ...state, eventQueue: [blockingEvent, deferredEvent] };
    const mixedHtml = renderApp(state, createDefaultAccountProfile());
    expect(getEventTabHtml(mixedHtml)).not.toContain("center-tab-badge");
    expect(getPendingHeadingHtml(mixedHtml)).toContain('class="center-tab-badge is-blocking"');
    expect(getPendingHeadingHtml(mixedHtml)).toContain('aria-label="2 个待办事件">2</span>');

    state = { ...state, eventQueue: [deferredEvent, { ...deferredEvent, id: "deferred-event-2", queueOrder: deferredEvent.queueOrder + 1 }] };
    const deferredHtml = renderApp(state, createDefaultAccountProfile());
    expect(getEventTabHtml(deferredHtml)).not.toContain("center-tab-badge");
    expect(getPendingHeadingHtml(deferredHtml)).toContain('class="center-tab-badge is-available"');
    expect(getPendingHeadingHtml(deferredHtml)).toContain('aria-label="2 个待办事件">2</span>');
  });

  it("renders interactive shop tabs, AI subscriptions and structured prices", () => {
    let state = createAdmittedTestState();
    state = dispatchAction(state, "next-month");
    state = {
      ...state,
      player: { ...state.player, money: 80 },
      shopState: {
        ...state.shopState,
        gpuLevel: 1,
        chairOwned: true,
        monitorOwned: true,
        bikeOwned: true,
      },
      coffeeState: {
        ...state.coffeeState,
        machineOwned: true,
      },
      eventSupport: {
        ...state.eventSupport,
        hasParasol: true,
        hasBadmintonRacket: true,
      },
    };

    const aiHtml = renderApp(state, createDefaultAccountProfile(), { activeShopTab: "ai" });
    const gptCard = getShopCardHtml(aiHtml, "GPT-3.5");
    const geminiCard = getShopCardHtml(aiHtml, "Gemini 1.5");
    const deepSeekCard = getShopCardHtml(aiHtml, "DeepSeek-V2");
    const doubaoCard = getShopCardHtml(aiHtml, "豆包 Seed 1");
    expect(aiHtml).toContain('data-ui-shop-tab="ai"');
    expect(aiHtml).toContain("GPT-3.5");
    expect(aiHtml).toContain("Claude 2");
    expect(aiHtml).toContain("豆包 Seed 1");
    expect(aiHtml).toContain("Kimi Chat");
    expect(aiHtml).toContain("看论文：");
    expect(aiHtml).toContain("SAN -1");
    expect(aiHtml).toContain("<title>Kimi</title>");
    expect(aiHtml).toContain("#18181b");
    expect(aiHtml).toContain("#1687ff");
    expect(aiHtml).toContain('data-action="buy-ai-month"');
    expect(aiHtml).toContain('data-action="toggle-ai-subscription"');
    expect(aiHtml).toContain('class="shop-subscription-toggle');
    expect(aiHtml).toContain('role="switch"');
    expect(aiHtml).not.toContain("科研效果");
    expect(aiHtml).toContain('class="shop-item-icon-image"');
    expect(doubaoCard).toContain('<img class="shop-item-icon-image is-avatar"');
    expect(doubaoCard).toContain('alt=""');
    expect(doubaoCard).not.toContain("<svg");
    expect(gptCard).toContain("<svg");
    expect(aiHtml).toContain("<span>想idea、做实验、写论文：</span>");
    for (const card of [gptCard, geminiCard, deepSeekCard, doubaoCard]) {
      expect((card.match(/shop-effect-line/g) ?? [])).toHaveLength(1);
      expect(card).not.toContain("shop-effect-line is-value");
    }
    expect(aiHtml).toContain("自动提升可修改论文的分数：");
    expect(aiHtml).toContain("+3分");
    expect(aiHtml).not.toContain("早期通用模型");
    const aiHelp = getHelpText({ activePlayTab: "shop", activeShopTab: "ai" });
    expect(aiHelp).toContain("单次购买只覆盖当月");
    expect(aiHelp).toContain("模型按学年更新时，原有自动续费不会沿用");
    expect(aiHtml).toContain("订购本月");
    expect(aiHtml).not.toContain("购买本月");
    expect(aiHtml).toMatch(/DeepSeek-V2[\s\S]*?class="shop-item-btn-price is-cost"[\s\S]*?<span>1<\/span>/);
    expect(aiHtml).toContain("#10a37f");
    expect(aiHtml).not.toContain("本月费用");
    expect(aiHtml).toContain("自动续费");
    expect(aiHtml).not.toContain("本月状态");
    expect(aiHtml).not.toContain('data-shop-item-id="gpu_buy"');

    const shopTabIds = [...aiHtml.matchAll(/data-ui-shop-tab="([^"]+)"/g)].map((match) => match[1]);
    expect(shopTabIds).toEqual(["ai", "coffee", "gear", "life", "rest"]);

    const upgradeNoticeHtml = renderApp(state, createDefaultAccountProfile(), {
      activePlayTab: "shop",
      activeShopTab: "gear",
      showShopUpgradeNotice: true,
      shopUpgradeNoticeTabs: ["ai", "coffee"],
    });
    const shopTab = upgradeNoticeHtml.match(/<button[^>]*data-ui-play-tab="shop"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    const aiShopTab = upgradeNoticeHtml.match(/<button[^>]*data-ui-shop-tab="ai"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    const coffeeShopTab = upgradeNoticeHtml.match(/<button[^>]*data-ui-shop-tab="coffee"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    const gearShopTab = upgradeNoticeHtml.match(/<button[^>]*data-ui-shop-tab="gear"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(shopTab).toContain('class="center-tab-badge is-available shop-upgrade-badge" aria-label="商店内有提升">↑</span>');
    expect(aiShopTab).toContain('aria-label="AI有提升">↑</span>');
    expect(coffeeShopTab).toContain('aria-label="咖啡有提升">↑</span>');
    expect(gearShopTab).not.toContain("shop-upgrade-badge");

    expect(aiHtml).not.toContain("人际栏操作：");
    const futureAiHtml = renderApp({ ...state, year: 4, month: 1, totalMonths: 37 }, createDefaultAccountProfile(), { activeShopTab: "ai" });
    expect(futureAiHtml).not.toContain("人际栏操作：");
    expect(futureAiHtml).toContain("Kimi K3");
    expect(futureAiHtml).toContain("自动看论文：");
    expect(futureAiHtml).toContain("+1次");
    const futureGeminiCard = getShopCardHtml(futureAiHtml, "Gemini 3");
    expect(futureGeminiCard).toContain("人际操作");
    expect(futureGeminiCard).not.toContain("事件中的科研任务");

    const purchasedAiHtml = renderApp({
      ...state,
      aiShopState: {
        subscriptions: {
          ...state.aiShopState.subscriptions,
          gpt: {
            ...state.aiShopState.subscriptions.gpt,
            enabled: true,
            active: true,
            modelId: "gpt-3.5",
          },
        },
      },
    }, createDefaultAccountProfile(), { activeShopTab: "ai" });
    expect(purchasedAiHtml).toContain("本月已订购");
    expect(purchasedAiHtml).toContain('aria-checked="true"');

    const gearHtml = renderApp(state, createDefaultAccountProfile(), { activeShopTab: "gear" });
    const lifeHtml = renderApp(state, createDefaultAccountProfile(), { activeShopTab: "life" });
    const restHtml = renderApp(state, createDefaultAccountProfile(), { activeShopTab: "rest" });
    const gpuCard = getShopCardHtml(gearHtml, "GTX 1080 Ti 显卡");
    const monitorCard = getShopCardHtml(gearHtml, "2K 显示器");
    const racketCard = getShopCardHtml(lifeHtml, "羽毛球拍");
    const ebikeCard = getShopCardHtml(lifeHtml, "小电驴");
    expect(gearHtml).toContain('data-ui-shop-tab="gear"');
    expect((gearHtml.match(/data-ui-shop-tab=/g) ?? [])).toHaveLength(5);
    expect(gearHtml).not.toContain('data-ui-shop-tab="display"');
    expect(gearHtml).not.toContain('data-ui-shop-tab="outdoor"');
    expect(gearHtml).toContain("设备");
    expect(lifeHtml).toContain("生活");
    expect(restHtml).toContain('data-shop-item-id="chair"');
    expect(getShopCardHtml(lifeHtml, "办公椅")).toBe("");
    expect(getShopCardHtml(restHtml, "羽毛球拍")).toBe("");
    expect(getShopCardHtml(gearHtml, "羽毛球拍")).toBe("");
    expect(getShopCardHtml(lifeHtml, "GTX 1080 Ti 显卡")).toBe("");
    expect(gearHtml).toContain('data-shop-item-id="gpu_buy"');
    expect(gearHtml).toContain('data-lucide="microchip"');
    expect(gearHtml).toContain("GTX 1080 Ti 显卡");
    expect(gpuCard).toContain("可升级");
    expect(gpuCard).not.toContain("起步型号");
    expect(gpuCard).not.toContain("下一档：");
    expect(gearHtml).not.toContain("购入后做实验");
    expect(gearHtml).toContain("做实验：");
    expect(gearHtml).toContain("+1次");
    expect(gpuCard).not.toContain("shop-item-desc");
    expect((gpuCard.match(/shop-effect-line/g) ?? [])).toHaveLength(1);
    expect(gearHtml).toContain("机械键盘");
    expect(gearHtml).toContain("2K 显示器");
    expect(gearHtml).toContain("看论文 SAN -1");
    expect(gearHtml).not.toContain("idea buff");
    expect(gearHtml).not.toContain('data-shop-upgrade-option-id="monitor-4k"');
    expect(gearHtml).not.toContain("智能显示器");
    expect(gearHtml).not.toContain("双屏显示器");
    expect(gearHtml).not.toContain("游戏手柄");
    expect(gearHtml).not.toContain('class="shop-product-group"');
    expect(monitorCard).toContain('data-action="sell-shop-item"');
    expect(monitorCard).not.toContain('data-action="buy-shop-item"');
    expect(monitorCard).toContain("已购买");
    expect(monitorCard).not.toContain("shop-item-status is-owned");

    const fundedState = {
      ...state,
      player: { ...state.player, money: 0 },
      shopState: {
        ...state.shopState,
        entitlements: {
          gpuTransaction: 1,
          workstationTransaction: 1,
        },
      },
    };
    const fundedGearHtml = renderApp(fundedState, createDefaultAccountProfile(), { activeShopTab: "gear" });
    expect(fundedGearHtml).toContain(">显卡报销</button>");
    expect(fundedGearHtml).toContain(">工位报销</button>");
    expect(fundedGearHtml).toContain("购买机械键盘、2K显示器、办公椅、咖啡机，或升级办公椅、咖啡机，任选一次免单");
    expect(fundedGearHtml).toMatch(/<button[^>]*has-free-price[^>]*data-shop-item-id="gpu_buy"[^>]*>[\s\S]*?<span>0<\/span>/);
    expect(fundedGearHtml).toMatch(/<button[^>]*has-free-price[^>]*data-shop-item-id="keyboard"[^>]*>[\s\S]*?<span>0<\/span>/);

    const maxGpuHtml = renderApp({
      ...state,
      shopState: { ...state.shopState, gpuLevel: 10 },
    }, createDefaultAccountProfile(), { activeShopTab: "gear" });
    expect(maxGpuHtml).toContain("B300 显卡");
    expect(maxGpuHtml).toContain("已满级");
    expect(maxGpuHtml).toContain('title="已是最高型号"');

    const coffeeHtml = renderApp(state, createDefaultAccountProfile(), { activeShopTab: "coffee" });
    const coffeeCard = getShopCardHtml(coffeeHtml, "冰美式");
    const coffeeMachineCard = getShopCardHtml(coffeeHtml, "咖啡机");
    expect(coffeeHtml).toContain('data-ui-shop-tab="coffee"');
    const coffeeHelp = getHelpText({ activePlayTab: "shop", activeShopTab: "coffee" });
    expect(coffeeHelp).toContain("无需咖啡机也能自动续费");
    expect(coffeeHelp).toContain("SAN已满时当月跳过");
    expect(coffeeHelp).toContain("金币不足且没有可用礼物券时，当月暂停");
    expect(coffeeHelp).not.toContain("冰美式可直接购买，SAN+2");
    expect(coffeeCard).toContain("SAN +3");
    expect(coffeeCard).not.toContain("本月已生产");
    expect(coffeeMachineCard.replace(/<[^>]+>/g, "").replace(/\s+/g, " ")).toContain("冰美式 SAN+3，每月1杯");
    expect(coffeeHtml).toContain('data-action="buy-coffee"');
    expect(coffeeMachineCard).not.toContain('data-action="buy-coffee-machine"');
    expect(coffeeMachineCard).toContain('class="shop-item-status is-owned">可升级</span>');
    expect(coffeeMachineCard).toContain('data-action="sell-coffee-machine"');
    expect(coffeeMachineCard).toContain('aria-label="升级，? 金币"');
    expect(coffeeMachineCard).toContain('class="shop-item-btn-label">升级</span>');
    expect(coffeeHtml).toContain('data-action="toggle-coffee-subscription"');
    expect(coffeeHtml).toContain('aria-label="开启冰美式自动续费"');
    expect(coffeeCard).toContain('class="shop-item-row has-subscription"');
    expect(coffeeCard.indexOf('data-action="toggle-coffee-subscription"')).toBeLessThan(coffeeCard.indexOf('data-action="buy-coffee"'));
    expect(coffeeHtml).not.toContain('class="shop-title">校园商店</strong>');
    expect(coffeeHtml).not.toContain('class="shop-wallet"');
    expect(coffeeCard).toContain('class="shop-item-btn-label">购买本月</span>');
    expect(coffeeHtml).toMatch(/class="shop-item-btn-price is-cost">\s*<span aria-hidden="true">💰<\/span>\s*<span>2<\/span>/);

    expect(getHelpText({ activePlayTab: "shop", activeShopTab: "gear" }))
      .toContain("详细结算见科研提示");
    expect(getHelpText({ activePlayTab: "shop", activeShopTab: "life" }))
      .toContain("即时SAN损失");
    expect(getHelpText({ activePlayTab: "shop", activeShopTab: "rest" }))
      .toContain("选定后不能直接改选");
    expect(gearHtml).not.toContain("按显卡方式");
    expect(gearHtml).not.toContain("小电驴是独立商品");
    expect(lifeHtml).toContain('class="shop-item-name">小电驴</strong>');
    expect(ebikeCard).toContain("春季、秋季每月 <strong>SAN +1</strong>");
    expect(gearHtml).not.toContain("整装待发");
    expect(lifeHtml).toContain("遮阳伞");
    expect(lifeHtml).toContain("羽毛球拍");
    expect(lifeHtml).not.toContain("未拥有");
    expect(lifeHtml).toContain("羽毛球实力");
    expect(racketCard).toContain("羽毛球实力 <strong>+40</strong>");
    expect(racketCard).not.toContain("+30%");
    expect(lifeHtml).not.toContain('data-ui-select-bike-upgrade=');
    expect(lifeHtml).toContain('data-action="sell-support-item"');
    expect(racketCard).toContain('data-action="sell-support-item"');
    expect(racketCard).not.toContain('data-action="buy-support-item"');
    expect(racketCard).toContain("已购买");
    expect(racketCard).not.toContain("shop-item-status is-owned");
  });

  it("renders five selectable chair routes and confirms the selected upgrade from the chair card", () => {
    let state = createEnrolledTestState();
    state = {
      ...state,
      player: { ...state.player, money: 100 },
      eventQueue: [],
      shopState: { ...state.shopState, chairOwned: true },
    };

    const unselectedHtml = renderApp(state, createDefaultAccountProfile(), { activeShopTab: "rest" });
    const chairCard = getShopCardHtml(unselectedHtml, "办公椅");
    expect(chairCard.replace(/<[^>]+>/g, "").replace(/\s+/g, " ")).toContain("每月 SAN +1，升级路线5选一");
    expect(chairCard.replace(/<[^>]+>/g, "").replace(/\s+/g, " ")).toContain("累计 +0 SAN");
    expect(chairCard).toContain('class="shop-item-status is-owned">可升级</span>');
    expect(unselectedHtml).not.toContain("data-ui-toggle-chair-upgrades");
    expect(unselectedHtml).not.toContain("shop-upgrade-menu");
    expect(unselectedHtml).toContain('aria-label="升级，? 金币"');
    expect(unselectedHtml).toContain('class="shop-item-btn-label">升级</span>');
    expect((unselectedHtml.match(/data-shop-upgrade-option-id="chair-/g) ?? [])).toHaveLength(5);
    expect((unselectedHtml.match(/data-ui-select-chair-upgrade="chair-/g) ?? [])).toHaveLength(5);
    expect((unselectedHtml.match(/shop-upgrade-check"/g) ?? [])).toHaveLength(5);
    expect(unselectedHtml).not.toContain("shop-upgrade-check is-selected");
    expect(unselectedHtml).not.toContain("三选一");

    const selectedHtml = renderApp(state, createDefaultAccountProfile(), {
      activeShopTab: "rest",
      selectedChairUpgradeId: "chair-massage",
    });
    expect((selectedHtml.match(/data-shop-upgrade-option-id="chair-/g) ?? [])).toHaveLength(5);
    expect((selectedHtml.match(/shop-upgrade-check/g) ?? [])).toHaveLength(5);
    expect((selectedHtml.match(/shop-upgrade-check is-selected/g) ?? [])).toHaveLength(1);
    expect(selectedHtml).toContain('data-ui-select-chair-upgrade="chair-massage"');
    expect(selectedHtml).toContain('aria-pressed="true"');
    expect(selectedHtml).toContain('data-action="upgrade-shop-item" data-shop-upgrade-id="chair-massage"');
    expect(selectedHtml).toContain('aria-label="升级，20 金币"');
    expect(selectedHtml).toContain("人体工学椅");
    expect(selectedHtml).toContain("电动按摩椅");
    expect(selectedHtml).toContain("💰");
    expect(selectedHtml).toContain("18");
    expect(selectedHtml).toContain("20");
    expect(selectedHtml).toContain("16");
    expect(selectedHtml).toContain("15");
    expect(selectedHtml).toContain("每月恢复 <strong>20%</strong> 已损失 SAN");
    expect(selectedHtml).toContain("每月恢复当前 SAN 的 <strong>20%</strong>");
    expect((selectedHtml.match(/data-shop-upgrade-option-id="chair-/g) ?? [])).toHaveLength(5);
    expect((selectedHtml.match(/升级费用/g) ?? [])).toHaveLength(5);
    for (const optionId of ["chair-advanced", "chair-massage", "chair-torture", "chair-spike", "chair-hammock"]) {
      const optionCard = selectedHtml.match(new RegExp(`<(?:article|button)[^>]*data-shop-upgrade-option-id="${optionId}"[\\s\\S]*?</(?:article|button)>`))?.[0] ?? "";
      expect(optionCard).toContain('class="shop-device-icon shop-upgrade-route-icon" data-lucide="settings"');
      expect(optionCard).not.toContain("shop-item-btn");
    }

   const upgradedHtml = renderApp({
      ...state,
      shopState: { ...state.shopState, chairUpgrade: "massage", chairSanRecovered: 7 },
    }, createDefaultAccountProfile(), { activeShopTab: "rest" });
   expect(upgradedHtml).toContain('<span class="shop-item-icon" aria-hidden="true">🛋️</span>');
   expect(upgradedHtml).toContain('<strong class="shop-item-name">电动按摩椅</strong>');
   expect(upgradedHtml).toContain('class="shop-item-status is-owned">已升级</span>');
   expect(upgradedHtml).toContain('class="shop-item-btn-label">已升级</span>');
   expect(getShopCardHtml(upgradedHtml, "电动按摩椅").replace(/<[^>]+>/g, "").replace(/\s+/g, " ")).toContain("累计 +7 SAN");
   expect(upgradedHtml).not.toContain('data-action="upgrade-shop-item"');
   expect((upgradedHtml.match(/data-shop-upgrade-option-id="chair-/g) ?? [])).toHaveLength(5);
   expect((upgradedHtml.match(/shop-upgrade-check/g) ?? [])).toHaveLength(5);
   expect((upgradedHtml.match(/shop-upgrade-check is-selected/g) ?? [])).toHaveLength(1);
  });

  it("renders the bicycle as a continuous upgrade card and e-bike separately", () => {
    let state = createEnrolledTestState();
    state = {
      ...state,
      player: { ...state.player, money: 100 },
      eventQueue: [],
      shopState: {
        ...state.shopState,
        bikeOwned: true,
        bikeLevel: 3,
        bikeSanSpent: 12,
        bikeSanCapGains: 2,
      },
    };

    const unselectedHtml = renderApp(state, createDefaultAccountProfile(), { activeShopTab: "life" });
    expect(unselectedHtml).toContain('aria-label="升级，6 金币"');
    expect(unselectedHtml).not.toContain("data-ui-select-bike-upgrade=");
    expect(unselectedHtml).toContain("轻量公路车");
    expect(unselectedHtml).toContain("小电驴");

    const upgradedHtml = renderApp(state, createDefaultAccountProfile(), { activeShopTab: "life" });
    const roadCard = getShopCardHtml(upgradedHtml, "轻量公路车");
    expect(roadCard).toContain("可升级");
    expect(roadCard).toContain("每月 <strong>SAN -2</strong>");
    expect(roadCard).toContain("最多 <strong>+9</strong>");
    expect(roadCard).toContain("累计消耗");
    expect(roadCard).toContain("<strong>12</strong>");
    expect(roadCard).toContain("当前上限 <strong>+2</strong>/<strong>9</strong>");
    expect(roadCard).toContain('aria-label="出售，9 金币"');
  });

  it("always renders the bicycle purchase action inside an unowned card", () => {
    const state = {
      ...createEnrolledTestState(),
      player: { ...createEnrolledTestState().player, money: 6 },
    };
    const html = renderApp(state, createDefaultAccountProfile(), { activeShopTab: "life" });
    const bikeCard = getShopCardHtml(html, "通勤自行车");

    expect(bikeCard).toContain('class="shop-item-row is-bike"');
    expect(bikeCard).toContain('data-action="buy-shop-item" data-shop-item-id="bike"');
    expect(bikeCard).toContain('aria-label="购买，6 金币"');
    expect(bikeCard).not.toContain("未开始累计");
    expect(bikeCard).not.toContain("下一档：");
    expect(bikeCard).toContain('class="shop-item-status is-neutral">可升级</span>');
    expect(bikeCard.replace(/<[^>]+>/g, "").replace(/\s+/g, " ")).toContain(
      "每月 SAN -1；每 -4 SAN，上限 +1（最多 +3）",
    );
  });

  it("renders four selectable coffee routes and confirms the selected upgrade from the machine card", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    state = {
      ...state,
      year: 1,
      month: 1,
      totalMonths: 1,
      eventQueue: [],
    };

    const unownedHtml = renderApp(state, createDefaultAccountProfile(), { activeShopTab: "coffee" });
    const unownedMachineCard = getShopCardHtml(unownedHtml, "咖啡机");
    expect(unownedMachineCard.replace(/<[^>]+>/g, "").replace(/\s+/g, " ")).toContain("冰美式效果提升 1");
    expect((unownedHtml.match(/data-shop-upgrade-option-id=/g) ?? [])).toHaveLength(4);
    expect((unownedHtml.match(/class="shop-item-row[^\"]*is-upgrade-option/g) ?? [])).toHaveLength(4);
    expect((unownedHtml.match(/shop-upgrade-check/g) ?? [])).toHaveLength(4);
    expect((unownedHtml.match(/shop-upgrade-route-icon/g) ?? [])).toHaveLength(4);
    expect(unownedHtml).toContain('class="shop-item-name">手动咖啡机</strong>');
    expect(unownedHtml).toContain('class="shop-item-name">自动咖啡机</strong>');
    expect(unownedHtml).toContain('class="shop-item-name">高级咖啡机</strong>');
    expect(unownedHtml).toContain('class="shop-item-name">无限咖啡机</strong>');
    expect((unownedHtml.match(/升级费用/g) ?? [])).toHaveLength(4);
    expect(unownedHtml).not.toContain('data-ui-select-coffee-upgrade=');
    expect(unownedHtml).not.toContain('data-coffee-upgrade-id=');
    expect(unownedHtml).not.toContain('<strong class="shop-item-name">⚙️ 升级 · </strong>');
    expect(unownedHtml).not.toContain("升级 -0");
    expect(unownedHtml).toContain('data-action="toggle-coffee-subscription"');
    const fundedHtml = renderApp({ ...state, player: { ...state.player, money: 2 } }, createDefaultAccountProfile(), { activeShopTab: "coffee" });
    const unownedCoffee = getShopCardHtml(fundedHtml, "冰美式");
    expect(unownedCoffee).toContain("SAN +2");
    expect(unownedCoffee).not.toContain("基础 SAN");
    const unownedSubscriptionToggle = unownedCoffee.match(/<button[^>]*data-action="toggle-coffee-subscription"[^>]*>/)?.[0] ?? "";
    expect(unownedSubscriptionToggle).not.toContain("disabled");
    const buyCoffeeButton = unownedCoffee.match(/<button[^>]*data-action="buy-coffee"[^>]*>/)?.[0] ?? "";
    expect(buyCoffeeButton).not.toBe("");
    expect(buyCoffeeButton).not.toContain("disabled");

    const ownedState = {
      ...state,
      player: { ...state.player, money: 100 },
      coffeeState: {
        ...state.coffeeState,
        machineOwned: true,
      },
    };
    const unselectedHtml = renderApp(ownedState, createDefaultAccountProfile(), { activeShopTab: "coffee" });
    expect(unselectedHtml).toContain('aria-label="升级，? 金币"');
    expect((unselectedHtml.match(/data-ui-select-coffee-upgrade=/g) ?? [])).toHaveLength(4);
    expect(unselectedHtml).not.toContain("shop-upgrade-check is-selected");

    const retainedProgressHtml = renderApp({
      ...ownedState,
      coffeeState: { ...ownedState.coffeeState, machineTrackedCoffeeCount: 24 },
    }, createDefaultAccountProfile(), { activeShopTab: "coffee" });
    expect(retainedProgressHtml).toContain("已保留累计 <strong>24 杯</strong>");

    const selectedHtml = renderApp(ownedState, createDefaultAccountProfile(), {
      activeShopTab: "coffee",
      selectedCoffeeUpgradeId: "advanced",
    });
    expect((selectedHtml.match(/shop-upgrade-check is-selected/g) ?? [])).toHaveLength(1);
    expect(selectedHtml).toContain('data-ui-select-coffee-upgrade="advanced"');
    expect(selectedHtml).toContain('aria-pressed="true"');
    expect(selectedHtml).toContain('data-action="upgrade-coffee-machine" data-shop-upgrade-id="advanced"');
    expect(selectedHtml).toContain('aria-label="升级，18 金币"');
    expect((selectedHtml.match(/升级费用/g) ?? [])).toHaveLength(4);
    for (const optionId of ["manual", "automatic", "advanced", "unlimited"]) {
      const optionCard = selectedHtml.match(new RegExp(`<(?:article|button)[^>]*data-shop-upgrade-option-id="${optionId}"[\\s\\S]*?</(?:article|button)>`))?.[0] ?? "";
      expect(optionCard).toContain('class="shop-device-icon shop-upgrade-route-icon" data-lucide="settings"');
      expect(optionCard).not.toContain("shop-item-btn");
    }

    const upgradedHtml = renderApp({
      ...ownedState,
      coffeeState: { ...ownedState.coffeeState, machineUpgrade: "advanced", machineTrackedCoffeeCount: 24 },
    }, createDefaultAccountProfile(), { activeShopTab: "coffee" });
    const upgradedMachineCard = getShopCardHtml(upgradedHtml, "高级咖啡机");
    const advancedUpgradeCard = upgradedHtml.match(/<(?:article|button)[^>]*data-shop-upgrade-option-id="advanced"[\s\S]*?<\/(?:article|button)>/)?.[0] ?? "";
    expect(upgradedHtml).toContain('class="shop-item-name">自动咖啡机</strong>');
    expect(upgradedHtml).toContain('class="shop-item-name">高级咖啡机</strong>');
    expect(upgradedHtml).toContain('class="shop-item-name">无限咖啡机</strong>');
    expect(upgradedMachineCard).toContain('data-action="sell-coffee-machine"');
    expect(upgradedMachineCard).toContain("已升级");
    expect(upgradedMachineCard).toContain('class="shop-item-status is-owned">已升级</span>');
    expect(upgradedMachineCard.replace(/<[^>]+>/g, "").replace(/\s+/g, " ")).toContain(
      "每累计生产 8 杯冰美式，效果提升 1（最多 +5）",
    );
    expect(upgradedMachineCard).not.toContain('data-action="buy-coffee-machine"');
    expect(advancedUpgradeCard).not.toContain('class="shop-item-status is-owned"');
    expect(advancedUpgradeCard).toContain("shop-upgrade-check is-selected");
    expect(advancedUpgradeCard).not.toContain("shop-item-btn");
    expect(upgradedHtml).not.toContain("出售会移除当前升级");
    expect(upgradedHtml).not.toContain("出售会同时移除当前升级");
    expect(upgradedHtml).not.toContain("返还总投入");
    expect(upgradedHtml).not.toContain('data-coffee-upgrade-id=');
    expect(upgradedHtml).not.toContain('<strong class="shop-item-name">⚙️ 升级 · </strong>');
    expect(upgradedHtml).not.toContain("升级 -0");

    const automaticHtml = renderApp({
      ...state,
      coffeeState: {
        ...state.coffeeState,
        machineOwned: true,
        machineUpgrade: "automatic",
        subscriptionEnabled: true,
        machineTrackedCoffeeCount: 7,
      },
    }, createDefaultAccountProfile(), { activeShopTab: "coffee" });
    const automaticMachineCard = getShopCardHtml(automaticHtml, "自动咖啡机");
    expect(automaticHtml).toContain('data-action="toggle-coffee-subscription"');
    expect(automaticHtml).toContain('aria-label="关闭冰美式自动续费"');
    expect(automaticMachineCard.replace(/<[^>]+>/g, "").replace(/\s+/g, " ")).toContain(
      "每月初额外生产一杯冰美式，金币 -2",
    );

    const manualHtml = renderApp({
      ...state,
      coffeeState: {
        ...state.coffeeState,
        machineOwned: true,
        machineUpgrade: "manual",
        machineTrackedCoffeeCount: 6,
      },
    }, createDefaultAccountProfile(), { activeShopTab: "coffee" });
    const manualMachineCard = getShopCardHtml(manualHtml, "手动咖啡机");
    expect(manualMachineCard.replace(/<[^>]+>/g, "").replace(/\s+/g, " ")).toContain(
      "冰美式价格降低 1 金币",
    );

    const unlimitedHtml = renderApp({
      ...state,
      coffeeState: {
        ...state.coffeeState,
        machineOwned: true,
        machineUpgrade: "unlimited",
        coffeePurchaseCountThisMonth: 2,
        coffeeProducedCountThisMonth: 2,
        machineTrackedCoffeeCount: 12,
      },
    }, createDefaultAccountProfile(), { activeShopTab: "coffee" });
    const unlimitedMachineCard = getShopCardHtml(unlimitedHtml, "无限咖啡机");
    expect(unlimitedMachineCard.replace(/<[^>]+>/g, "").replace(/\s+/g, " ")).toContain(
      "每月可无限生产冰美式，价格按 2/3/4... 递增",
    );

    const boughtCoffeeHtml = renderApp({
      ...state,
      coffeeState: {
        ...state.coffeeState,
        machineOwned: true,
        coffeePurchaseCountThisMonth: 1,
        coffeeProducedCountThisMonth: 1,
      },
    }, createDefaultAccountProfile(), { activeShopTab: "coffee" });
    const boughtCoffeeCard = getShopCardHtml(boughtCoffeeHtml, "冰美式");
    expect(boughtCoffeeCard).toContain('data-action="toggle-coffee-subscription"');
    expect(boughtCoffeeCard).not.toContain('data-action="buy-coffee"');
    expect(boughtCoffeeCard).toContain("本月已购");
  });

  it("renders the selected play tab and panel directly from UI state", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    const html = renderApp(state, createDefaultAccountProfile(), { activePlayTab: "settings" });

    expect(html).toMatch(/class="center-tab-btn active"[^>]*aria-pressed="true"[^>]*data-ui-play-tab="settings"/);
    expect(html).toMatch(/class="center-tab-btn"[^>]*aria-pressed="false"[^>]*data-ui-play-tab="events"/);
    expect(html).toContain('<section class="center-main-panel active" data-tab-panel="settings">');
    expect(html).toContain('<section class="center-main-panel" data-tab-panel="events" hidden>');
  });

  it("renders workstation actions and four persistent paper cards", () => {
    let state = createAdmittedTestState();
    state = dispatchAction(state, "next-month");

    const firstPaper = {
      ...createDraftPaper(1, 0),
      title: "工作站测试论文",
      idea: 3,
      experiment: 2,
      writing: 1,
    };

    state = {
      ...state,
      illnessProbability: 0,
      papers: [firstPaper],
      selectedPaperId: firstPaper.id,
      paperSlotsUnlocked: 2,
    };

    const defaultHtml = renderApp(state, createDefaultAccountProfile());
    expect(defaultHtml).toContain('class="workstation-action-toolbar"');
    expect(defaultHtml).toContain('new-identity-money-header');
    expect(defaultHtml).toContain(`class="new-player-name" title="${state.playerName}">${state.playerName}</span>`);
    expect(defaultHtml).toContain('class="new-player-role" title="大多数">大多数</span>');
    expect(defaultHtml).toContain('class="new-currency-icon"');
    expect(defaultHtml).not.toContain('class="out-of-game-role-name"');
    expect(defaultHtml).not.toContain('class="out-of-game-role-portrait"');
    expect(defaultHtml).toContain('class="play-help-panel');
    expect(defaultHtml).toContain('aria-label="行动点 1/1"');
    expect(defaultHtml).not.toContain("本月剩余");
    expect(defaultHtml).not.toContain('data-ui-conference-offset');
    expect(defaultHtml).not.toContain('class="conference-overview-card"');
    expect(defaultHtml).not.toContain("会议信息");

    const slotHtml = defaultHtml;
    expect(slotHtml).not.toContain("研究工作站");
    expect((slotHtml.match(/class="paper-card paper-slot-card/g) ?? [])).toHaveLength(4);
    expect(slotHtml).not.toContain("论文 1");
    expect(slotHtml).not.toContain("论文 2");
    expect(slotHtml).not.toContain("论文 3");
    expect(slotHtml).not.toContain("论文 4");
    expect(slotHtml).not.toContain('data-ui-workstation-panel-index');
    expect(slotHtml).not.toContain("毕业进度");
    expect(slotHtml).toContain('data-action="part-time-work"');
    expect(slotHtml).toMatch(/SAN-\d+ · <span class="workstation-income">金币\+2<\/span>/);
    expect(slotHtml).toContain("SAN+2");
    expect(slotHtml).toContain(firstPaper.title);
    expect(slotHtml).toContain(firstPaper.topicLabel);
    expect(slotHtml).toContain(`热度 ×${firstPaper.heatMultiplier.toFixed(2)}`);
    expect(slotHtml).toContain('title="发表前衰减');
    const heatTitle = slotHtml.match(/title="(发表前衰减[^"]*)"/)?.[1] ?? "";
    expect(heatTitle).toMatch(/^发表前衰减 \d+(?:\.\d+)?%\/月$/);
    expect(heatTitle).not.toContain("引用倍率");
    expect(slotHtml).not.toContain("热度只影响论文公开后的引用");
    expect(slotHtml).toContain("发表前衰减");
    expect(slotHtml).toContain('class="paper-topic-meta"');
    expect(slotHtml).toMatch(/class="paper-title-meta-row"[\s\S]*?class="paper-title-meta-content"[\s\S]*?class="paper-title"[\s\S]*?class="paper-topic-meta"/);
    expect(slotHtml).toContain('data-ui-select-workstation-paper="paper-1-1"');
    expect(slotHtml).toContain('<article\n        class="paper-card paper-slot-card paper-card-filled paper-card-selectable');
    expect(slotHtml).not.toContain('<button\n      class="paper-select-toggle"');
    expect(slotHtml).toContain('class="paper-select-check is-selected"');
    expect(slotHtml).toContain('class="workstation-main-row"');
    expect((slotHtml.match(/class="compact-action-btn workstation-main-action-btn/g) ?? [])).toHaveLength(6);
    expect(slotHtml).toContain('class="workstation-paper-toolbar"');
    expect(slotHtml).not.toContain('class="workstation-paper-target"');
    expect(slotHtml).toContain('<small>总分</small><strong>6</strong>');
    expect(slotHtml).toContain('<span class="btn-desc">想idea</span>');
    expect(slotHtml).toContain('class="workstation-submit-target-grid"');
    expect((slotHtml.match(/data-action="submit-paper"/g) ?? [])).toHaveLength(3);
    expect(slotHtml).not.toContain('data-action="idea"');
    expect(slotHtml).toContain('class="paper-score-strip"');
    expect(getHelpText({ activePlayTab: "workstation" }))
      .not.toContain("分数格上行是自身分，下行是协作分，右侧总分为六格之和");
    expect(slotHtml.indexOf('id="workstation-paper-grid"')).toBeLessThan(slotHtml.indexOf('class="workstation-paper-toolbar"'));
    expect(slotHtml).not.toContain('class="paper-score-track"');
    expect(slotHtml).not.toContain("通常消耗 1 个行动");
    expect(slotHtml).not.toContain("三项均有分即可投稿");
    expect(slotHtml).not.toContain("投稿约");
    expect(slotHtml).not.toContain("录用率约");
    expect(slotHtml).not.toContain("当前槽位为空");
    expect(slotHtml).toContain("新建论文</button>");
    expect(slotHtml).toContain('data-action="create-paper"');
    expect((slotHtml.match(/class="paper-card paper-slot-card paper-card-empty paper-card-locked paper-slot-compact/g) ?? [])).toHaveLength(2);
    expect(slotHtml).not.toContain("尚未选题");
    expect(slotHtml).not.toContain("新建后生成研究方向");
    expect(slotHtml).not.toContain("解锁后创建论文");
    expect(slotHtml).not.toContain("完成科研积累后开放");
    expect(slotHtml).toContain("科研能力达到12");
    expect(slotHtml).toContain("科研能力达到18");
    expect(slotHtml).toContain('class="new-attr-level attr-level-research paper-lock-tier"');
    expect(slotHtml).not.toContain('paper-lock-tier" tabindex=');
    expect(slotHtml).not.toContain('paper-lock-tier" aria-label=');
    expect(slotHtml).not.toContain('paper-lock-tier" data-tooltip=');

    const lockedSlot = getPaperSlotCardHtml(slotHtml, 2);
    expect(lockedSlot).toContain('class="paper-empty-body paper-locked-body"');
    expect(lockedSlot).toContain('class="paper-card-header paper-empty-card-header"');
    expect(lockedSlot).toContain('class="paper-card-lock-message"');
    expect(lockedSlot).not.toContain('待想 idea');
    expect(lockedSlot).not.toContain('class="paper-score-strip"');
    expect(lockedSlot).not.toContain('新建论文');
    expect(lockedSlot).not.toContain('data-action="create-paper"');

    const emptySlotHtml = renderApp({
      ...state,
      papers: [],
      selectedPaperId: null,
      paperSlotsUnlocked: 1,
      player: { ...state.player, research: 1 },
    }, createDefaultAccountProfile());
    const firstEmptySlot = emptySlotHtml.match(/<article class="paper-card paper-slot-card paper-card-empty paper-slot-compact" data-paper-slot-index="0">[\s\S]*?<\/article>/)?.[0] ?? "";
    expect(firstEmptySlot).toContain('data-action="create-paper"');
    expect(firstEmptySlot).not.toContain("论文 1");
    expect(firstEmptySlot).toContain('class="paper-card-header paper-empty-card-header"');
    expect(firstEmptySlot).toContain('class="paper-empty-body"');
    expect(firstEmptySlot).toMatch(/class="[^"]*paper-empty-create-btn/);
    expect(firstEmptySlot).not.toContain('class="paper-score-strip"');
    expect(firstEmptySlot).not.toContain("尚未选题");
    expect(emptySlotHtml).toContain("科研能力达到6");
    expect(emptySlotHtml).toContain(">入门</span>");
    expect(slotHtml).toContain('class="paper-title-meta-row"');
    expect(slotHtml).not.toContain('class="paper-empty-action"');
    expect(slotHtml).toContain('aria-label="换选题"');
    expect(slotHtml).toMatch(/<select\s+class="paper-draft-action-btn paper-topic-select"\s+disabled aria-disabled="true"/);
    expect(slotHtml).toContain("选题越热门，引用越高、发表前衰减越快");
    expect(slotHtml).toContain("硕士2篇／博士3篇");
    expect(slotHtml).toContain('aria-label="丢弃论文"');
    expect(slotHtml).toContain('<span aria-hidden="true">🗑️</span></button>');
    expect(slotHtml).not.toContain(">丢弃</button>");
    expect(slotHtml).toContain('data-tooltip="已有进度，无法换题。');
    expect(slotHtml).toContain(`data-action="discard-paper" data-paper-id="${firstPaper.id}"`);

    const zeroProgressPaper = { ...firstPaper, idea: 0, experiment: 0, writing: 0 };
    const zeroProgressHtml = renderApp({
      ...state,
      papers: [zeroProgressPaper],
      selectedPaperId: zeroProgressPaper.id,
    }, createDefaultAccountProfile());
    expect(zeroProgressHtml).toContain(`data-action="reroll-paper-topic" data-paper-id="${firstPaper.id}"`);
    expect(zeroProgressHtml).toMatch(/<option value="image-classification"[^>]*>图像分类 · 热度 ×\d\.\d\d · 衰减 \d+(?:\.\d+)?%\/月/);

    const recoveredSelectionHtml = renderApp({
      ...state,
      selectedPaperId: null,
    }, createDefaultAccountProfile());
    expect(recoveredSelectionHtml).toContain('data-paper-selected="true"');
    expect(recoveredSelectionHtml).toContain('class="paper-select-check is-selected"');
    expect(recoveredSelectionHtml).toContain(`data-action="research-paper" data-paper-id="${firstPaper.id}" data-paper-action-type="idea"`);

    const submitHtml = renderApp(state, createDefaultAccountProfile());
    expect((submitHtml.match(/data-action="submit-paper"/g) ?? [])).toHaveLength(3);
    expect(submitHtml).not.toContain('data-ui-toggle-workstation-submit');
    expect(submitHtml).not.toContain('class="workstation-submit-guide"');
    expect(submitHtml).not.toContain("投稿不消耗行动点");
    expect(submitHtml).not.toContain("投稿信息");
    expect(submitHtml).toContain('class="workstation-submit-target-grid"');
    expect(submitHtml).toContain("ICLR 2023");
    const runLocation = getConferenceLocation(state.month, "A", state.year, state.conferenceLocationSeed);
    expect(submitHtml).toContain(`${runLocation.city} · `);
    expect(submitHtml).toContain("影响力 1.40\n参考分 82");
    expect(submitHtml).toContain(">Nature</strong>");
    expect(submitHtml).toContain("送审分 150");
    expect(submitHtml).toContain("达标分 500\n点击送审，达标后再次点击发表");
    expect(submitHtml).not.toContain("workstation-submit-info-item");
    expect(submitHtml).toContain('class="workstation-submit-target-grid" role="group"');
    expect((submitHtml.match(/class="paper-submit-option paper-submit-conference grade-/g) ?? [])).toHaveLength(3);
    expect(submitHtml).not.toContain('class="paper-submit-target-btn"');
    expect(submitHtml).not.toContain("↗");
    expect(submitHtml).toMatch(/class="paper-submit-option paper-submit-conference grade-a"/);
    expect((submitHtml.match(/class="paper-submit-destination"/g) ?? [])).toHaveLength(6);
    expect((submitHtml.match(/class="paper-submit-grade-mark"/g) ?? [])).toHaveLength(3);
    expect(submitHtml).not.toContain('title="International Conference on Learning Representations');
    expect((submitHtml.match(/class="paper-journal-btn(?:\s|\")/g) ?? [])).toHaveLength(3);
    expect(submitHtml).toContain('aria-label="投稿 Nature"');
    expect(submitHtml).toContain('aria-label="投稿 子刊NMI"');
    expect(submitHtml).toContain('aria-label="投稿 顶刊PAMI"');
    expect(submitHtml).toContain('data-tooltip="送审分 150\n达标分 500\n点击送审，达标后再次点击发表"');
    expect(submitHtml).not.toContain('class="paper-journal-meta"');
    expect(submitHtml).not.toContain('class="paper-journal-acceptance"');
    expect(submitHtml).not.toContain("投稿 <span aria-hidden=\"true\">|</span>");
    expect((submitHtml.match(/class="paper-submit-cta"/g) ?? [])).toHaveLength(0);
    expect((submitHtml.match(/class="paper-journal-cta"/g) ?? [])).toHaveLength(0);
    expect(submitHtml).not.toContain("投稿期刊");

    const hammockHtml = renderApp({
      ...state,
      shopState: {
        ...state.shopState,
        chairOwned: true,
        chairUpgrade: "hammock",
      },
    }, createDefaultAccountProfile());
    expect(hammockHtml).toContain("SAN+5");
  });

  it("updates the research badge as regular action points are spent", () => {
    let state = createEnrolledTestState();
    state.eventQueue = [];
    state.player.san = 20;
    state.actionState = { ...state.actionState, limit: 2, used: 0 };
    const getResearchTab = (current: GameState): string => (
      renderApp(current, createDefaultAccountProfile())
        .match(/<button[^>]*data-ui-play-tab="workstation"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? ""
    );

    expect(getResearchTab(state)).toContain('aria-label="行动点 2 · AI行动 0 次 · 可投稿 0 篇">2</span>');
    state = dispatchAction(state, "read-paper");
    expect(getResearchTab(state)).toContain('aria-label="行动点 1 · AI行动 0 次 · 可投稿 0 篇">1</span>');
    state = dispatchAction(state, "read-paper");
    expect(getResearchTab(state)).not.toContain("center-tab-badge");
  });

  it("keeps submission reminders alongside remaining research actions", () => {
    const state = createEnrolledTestState();
    state.actionState = { ...state.actionState, limit: 2, used: 1 };
    state.papers = [{ ...createDraftPaper(1, state.totalMonths), idea: 1, experiment: 1, writing: 1 }];
    const tab = renderApp(state, createDefaultAccountProfile())
      .match(/<button[^>]*data-ui-play-tab="workstation"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(tab).toContain('aria-label="行动点 1 · AI行动 0 次 · 可投稿 1 篇">2</span>');
  });

  it("shows the green AI action count after regular action points are exhausted", () => {
    const base = createEnrolledTestState();
    const state = {
      ...base,
      actionState: { ...base.actionState, used: base.actionState.limit, aiResearchBonusUsed: false },
      aiShopState: {
        ...base.aiShopState,
        subscriptions: {
          ...base.aiShopState.subscriptions,
          gpt: { ...base.aiShopState.subscriptions.gpt, active: true, modelId: getAiModelForTotalMonths(base.totalMonths, "gpt").id },
          deepseek: { ...base.aiShopState.subscriptions.deepseek, active: true, modelId: getAiModelForTotalMonths(base.totalMonths, "deepseek").id },
          doubao: { ...base.aiShopState.subscriptions.doubao, active: true, modelId: getAiModelForTotalMonths(base.totalMonths, "doubao").id },
        },
      },
    };
    const html = renderApp(state, createDefaultAccountProfile());
    expect(html).toContain('aria-label="行动点 0 · AI行动 1 次 · 可投稿 0 篇"');
    expect(html).toMatch(/data-ui-play-tab="workstation"[\s\S]*class="center-tab-badge is-available"[^>]*>1<\/span>/);
  });

  it("shows threshold-unlocked research slots even before another state sync", () => {
    const state = {
      ...createEnrolledTestState(),
      paperSlotsUnlocked: 1,
      player: {
        ...createEnrolledTestState().player,
        research: 12,
      },
    };
    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).not.toContain("科研能力达到12（熟练档位）解锁");
    expect(html).toContain("科研能力达到18");
    expect(html).not.toContain("当前槽位为空");
    expect((html.match(/class="paper-card paper-slot-card paper-card-empty/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(html).not.toContain("科研达到 12 后解锁");
  });

  it("enables creating a paper in any unlocked empty slot", () => {
    const base = createEnrolledTestState();
    const paper = {
      ...createDraftPaper(1, 0),
      paperSlotIndex: 2,
      title: "跳槽位测试论文",
    };
    const html = renderApp({
      ...base,
      paperSlotsUnlocked: 3,
      player: { ...base.player, research: 12 },
      papers: [paper],
      selectedPaperId: paper.id,
    }, createDefaultAccountProfile());
    const slotZero = getPaperSlotCardHtml(html, 0);
    const slotOne = getPaperSlotCardHtml(html, 1);
    const slotTwo = getPaperSlotCardHtml(html, 2);

    expect(slotZero).toContain('data-action="create-paper" data-paper-slot-index="0"');
    expect(slotOne).toContain('data-action="create-paper" data-paper-slot-index="1"');
    expect(slotTwo).toContain("跳槽位测试论文");
    expect(slotTwo).not.toContain('data-action="create-paper"');
    expect(html).not.toContain("请先使用前面的论文槽");
  });

  it("renders reviewing and published workstation states without editable controls", () => {
    const base = createEnrolledTestState();
    const draft = {
      ...createDraftPaper(2, 0),
      title: "状态测试论文",
      idea: 8,
      experiment: 7,
      writing: 6,
      submittedIdea: 9,
      submittedExperiment: 8,
      submittedWriting: 7,
      target: "A" as const,
    };
    const reviewing = {
      ...draft,
      status: "reviewing" as const,
      reviewMonthsLeft: 2,
      submittedMonth: 2,
      submittedYear: 1,
    };
    const reviewingHtml = renderApp({
      ...base,
      papers: [reviewing],
      selectedPaperId: reviewing.id,
    }, createDefaultAccountProfile());

    expect(reviewingHtml).toContain("审稿中");
    expect(reviewingHtml).toContain('class="paper-card-header paper-review-card-header"');
    expect(reviewingHtml).toContain("A类 · WWW审稿中");
    expect(reviewingHtml).toContain("剩余 2 月");
    expect(reviewingHtml).not.toContain('class="paper-review-meta"');
    expect(reviewingHtml).not.toContain("投稿已进入审稿流程");
    expect(reviewingHtml).not.toContain("结果将在 2 个月后结算");
    expect(reviewingHtml).toContain('data-action="withdraw-paper"');
    expect(reviewingHtml).toContain('title="撤稿" aria-label="撤稿"');
    expect(reviewingHtml).toContain('<span aria-hidden="true">📥</span></button>');
    expect(reviewingHtml).toMatch(/paper-review-card-header[\s\S]*data-action="withdraw-paper"/);
    expect(reviewingHtml).not.toContain('class="paper-card-terminal-action"');
    expect(reviewingHtml).toContain('class="paper-score-total"');
    expect(reviewingHtml).toContain('<small>总分</small><strong>21</strong>');
    expect(reviewingHtml).not.toContain('data-action="research-paper"');
    expect(reviewingHtml).not.toContain('data-action="submit-paper"');

    const published = attachPaperPublication({
      ...reviewing,
      status: "published" as const,
      reviewMonthsLeft: 0,
    });
    const publishedHtml = renderApp({
      ...base,
      papers: [published],
      selectedPaperId: published.id,
    }, createDefaultAccountProfile());

    expect(publishedHtml).toContain("A 类 · 已发表");
    expect(publishedHtml).toContain("录用 24 分");
    expect(publishedHtml).toContain("引用 0");
    expect(publishedHtml).not.toContain("已发表，推广与引用统计请在成果页查看");
  });

  it.each(["draft", "reviewing", "journal-reviewing", "published"] as const)("shows own scores above collaboration scores with their combined total on %s workstation cards", (status) => {
    const base = { ...createEnrolledTestState(), playerName: "王知行" };
    const paper = {
      ...createDraftPaper(1, 0),
      status,
      idea: 30,
      experiment: 40,
      writing: 50,
      journalTarget: status === "journal-reviewing" ? "nmi" as const : null,
      collaborationScores: { idea: 3, experiment: 40, writing: 7 },
      collaborators: [
        { id: "former-peer", name: "张雅琪" },
        { id: "another-peer", name: "张雅琪" },
        { id: "former-senior", name: "Alice Wang" },
        { id: "former-lover", name: '<img src="x">&\'姓名' },
        { id: "blank-name", name: "   " },
      ],
    };
    const html = renderApp({ ...base, papers: [paper], fellowProgressState: [] }, createDefaultAccountProfile());
    const card = getPaperSlotCardHtml(html, 0);
    const ownScores = card.match(/<div class="paper-score-strip"[\s\S]*?<\/div>/)?.[0] ?? "";
    const collaborationScores = card.match(/<div class="paper-collaboration-score-strip"[\s\S]*?<\/div>/)?.[0] ?? "";
    const collaborators = card.match(/<div class="paper-collaborators"[^>]*>[\s\S]*?<\/div>\s*<\/div>/)?.[0] ?? "";
    const [playerAvatar, ...avatars] = collaborators.match(/<span class="paper-collaborator-avatar"[^>]*>[\s\S]*?<\/span>/g) ?? [];
    if (!playerAvatar) throw new Error("player avatar is missing");

    expect(ownScores).toContain('aria-label="自身分：idea 27，实验 0，写作 43，总分 120"');
    expect(ownScores).toContain('<span><small>idea</small><strong>27</strong></span>');
    expect(ownScores).toContain('<span><small>实验</small><strong>0</strong></span>');
    expect(ownScores).toContain('<span><small>写作</small><strong>43</strong></span>');
    expect(ownScores).toContain('<small>总分</small><strong>120</strong>');
    expect(collaborationScores).toContain('aria-label="协作分：idea 3，实验 40，写作 7"');
    expect(collaborationScores).toContain('<span><small>协作</small><strong>3</strong></span>');
    expect(collaborationScores).toContain('<span><small>协作</small><strong>40</strong></span>');
    expect(collaborationScores).toContain('<span><small>协作</small><strong>7</strong></span>');
    expect((ownScores.match(/<strong>/g) ?? [])).toHaveLength(4);
    expect((collaborationScores.match(/<strong>/g) ?? [])).toHaveLength(3);
    expect(collaborationScores).not.toMatch(/总分|\+|—/);
    expect(ownScores + collaborationScores).not.toContain('title=');
    expect(card.indexOf(ownScores)).toBeLessThan(card.indexOf(collaborationScores));
    expect(card).not.toMatch(/paper-own-score-strip|paper-collaboration-strip/);
    expect(collaborators).toContain('aria-label="论文参与者"');
    expect(playerAvatar).toContain('data-player-avatar="true"');
    expect(playerAvatar).toContain('title="王知行（你）"');
    expect(playerAvatar).toMatch(/>王<\/span>$/);
    expect(collaborators).not.toContain('<small>协作者</small>');
    expect(card.indexOf(collaborators)).toBeLessThan(card.indexOf('class="paper-title-meta-row"'));
    expect(card.match(/class="paper-collaborators"/g)).toHaveLength(1);
    expect(collaborators).toContain('class="paper-collaborator-list"');
    expect(avatars).toHaveLength(5);
    for (const avatar of avatars.slice(0, 2)) {
      expect(avatar).toContain('title="张雅琪"');
      expect(avatar).toContain('aria-label="张雅琪"');
      expect(avatar).toMatch(/>张<\/span>$/);
    }
    expect(avatars[2]).toContain('title="Alice Wang"');
    expect(avatars[2]).toContain('aria-label="Alice Wang"');
    expect(avatars[2]).toMatch(/>A<\/span>$/);
    expect(avatars[3]).toContain('title="&lt;img src=&quot;x&quot;&gt;&amp;&#39;姓名"');
    expect(avatars[3]).toContain('aria-label="&lt;img src=&quot;x&quot;&gt;&amp;&#39;姓名"');
    expect(avatars[3]).toMatch(/>&lt;<\/span>$/);
    expect(avatars[4]).toContain('data-paper-participant-id="advisor"');
    expect(avatars[4]).toContain('· 导师');
    for (const avatar of avatars) {
      expect(avatar).toMatch(/style="--collaborator-color:hsl\(\d+ 62% 42%\)"/i);
    }
    expect(new Set([playerAvatar, ...avatars].map((avatar) => avatar.match(/--collaborator-color:([^\"]+)/)?.[1])).size).toBe(6);
    const reorderedCard = getPaperSlotCardHtml(renderApp({
      ...base,
      papers: [{ ...paper, collaborators: [...paper.collaborators].reverse() }],
      fellowProgressState: [],
    }, createDefaultAccountProfile()), 0);
    expect(reorderedCard.match(/<span class="paper-collaborator-avatar"[^>]*>[\s\S]*?<\/span>/g))
      .toEqual([playerAvatar, ...[...avatars.slice(0, -1)].reverse(), avatars.at(-1)]);
    expect(collaborators).not.toContain('<img');
    expect(collaborators).not.toMatch(/<strong>|\+\d|data-ui-select-workstation-paper|paper-collaborator-empty/);
    expect(card).not.toMatch(/<details class="paper-collaborators"|<summary>协作者/);
    expect(card.match(/<article\b[^>]*>/)?.[0]).not.toContain('data-ui-select-workstation-paper');
    if (status === "draft" || status === "journal-reviewing") {
      expect(card).toContain(`class="paper-card-selection-content" data-ui-select-workstation-paper="${paper.id}"`);
    }
  });

  it("orders the player, credited collaborators and advisor without changing authorship", () => {
    const state = { ...createEnrolledTestState(), playerName: "王知行", selectedAdvisorName: "赵导师" };
    let paper = createDraftPaper(1, 0);
    for (const [id, name, scores] of [
      ["peer-a", "林同学", { idea: 5 }],
      ["peer-b", "陈同学", { experiment: 12 }],
      ["advisor", "赵导师", { writing: 30 }],
      ["peer-a", "林同学", { writing: 10 }],
    ] as const) {
      paper = addPaperCollaboration(paper, { paperId: paper.id, collaborator: { id, name }, scores });
    }
    const participantIds = (sample: typeof paper) => {
      const card = getPaperSlotCardHtml(renderApp({ ...state, papers: [sample] }, createDefaultAccountProfile()), 0);
      return {
        ids: [...card.matchAll(/data-paper-participant-id="([^"]+)"/g)].map((match) => match[1]),
        card,
      };
    };
    expect(participantIds(paper).ids).toEqual(["player", "peer-a", "peer-b", "advisor"]);
    expect(participantIds({ ...paper, collaborators: [...paper.collaborators!].reverse() }).ids)
      .toEqual(["player", "peer-a", "peer-b", "advisor"]);
    const coauthored = participantIds({ ...paper, nonFirstAuthor: true, leadAuthorId: "peer-b", leadAuthorName: "陈同学" });
    expect(coauthored.ids).toEqual(["player", "peer-a", "peer-b", "advisor"]);
    expect(coauthored.card).toContain('title="陈同学 · 第一作者 · 贡献12分"');
    expect(coauthored.card).toContain('title="赵导师 · 导师 · 贡献30分"');
    const solo = participantIds(createDraftPaper(1, 0));
    expect(solo.ids).toEqual(["player", "advisor"]);
    expect(solo.card).toContain('title="赵导师 · 导师"');
  });

  it.each(["draft", "reviewing", "journal-reviewing", "published"] as const)("shows own scores and a zero collaboration row without collaborator placeholders on %s cards", (status) => {
    const base = createEnrolledTestState();
    for (const { total, ...paperData } of [
      { idea: 4, experiment: 5, writing: 6, total: 15, collaborationScores: { idea: 0, experiment: 0, writing: 0 }, collaborators: [] },
      { idea: 4, experiment: 5, writing: 6, total: 15, collaborationScores: undefined, collaborators: undefined },
      { idea: 0, experiment: 0, writing: 0, total: 0, collaborationScores: { idea: 0, experiment: 0, writing: 0 }, collaborators: [] },
      { idea: 0, experiment: 0, writing: 0, total: 0, collaborationScores: { idea: 0, experiment: 0, writing: 0 }, collaborators: [{ id: "blank-name", name: "   " }] },
    ]) {
      const paper = {
        ...createDraftPaper(1, 0),
        ...paperData,
        status,
        journalTarget: status === "journal-reviewing" ? "nmi" as const : null,
      };
      const card = getPaperSlotCardHtml(renderApp({ ...base, papers: [paper] }, createDefaultAccountProfile()), 0);
      const ownScores = card.match(/<div class="paper-score-strip"[\s\S]*?<\/div>/)?.[0] ?? "";
      const collaborationScores = card.match(/<div class="paper-collaboration-score-strip"[\s\S]*?<\/div>/)?.[0] ?? "";
      const collaborators = card.match(/<div class="paper-collaborators"[^>]*>[\s\S]*?<\/div>\s*<\/div>/)?.[0] ?? "";

      expect(ownScores).toContain(`aria-label="自身分：idea ${paper.idea}，实验 ${paper.experiment}，写作 ${paper.writing}，总分 ${total}"`);
      expect(ownScores).toContain(`<small>总分</small><strong>${total}</strong>`);
      expect((ownScores.match(/<strong>(\d+)<\/strong>/g) ?? [])).toEqual([
        `<strong>${paper.idea}</strong>`,
        `<strong>${paper.experiment}</strong>`,
        `<strong>${paper.writing}</strong>`,
        `<strong>${total}</strong>`,
      ]);
      expect(collaborationScores).toContain('aria-label="协作分：idea 0，实验 0，写作 0"');
      expect(collaborationScores.match(/<small>协作<\/small><strong>0<\/strong>/g)).toHaveLength(3);
      expect(ownScores + collaborationScores).not.toContain('title=');
      expect(card.indexOf(ownScores)).toBeLessThan(card.indexOf(collaborationScores));
      expect(collaborators.match(/class="paper-collaborator-avatar"/g)).toHaveLength(2);
      expect(collaborators).toContain('data-player-avatar="true"');
      expect(collaborators).toContain('data-paper-participant-id="advisor"');
      expect(card).not.toContain('paper-collaborator-empty');
      expect(card).not.toContain('<details class="paper-collaborators"');
    }
  });

  it("keeps empty and locked paper slots free of score rows and collaborator lists", () => {
    const state = createEnrolledTestState();
    const html = renderApp({ ...state, papers: [], paperSlotsUnlocked: 1, player: { ...state.player, research: 0 } }, createDefaultAccountProfile());

    for (const slotIndex of [0, 1, 2, 3]) {
      const card = getPaperSlotCardHtml(html, slotIndex);
      expect(card).toContain('paper-card-empty');
      expect(card).not.toMatch(/paper-score-strip|paper-own-score-strip|paper-collaboration-score-strip|paper-collaboration-strip|paper-collaborators|paper-collaborator-avatar/);
    }
  });

  it("renders compact research results and the selected paper", () => {
    let state = createAdmittedTestState();
    state = dispatchAction(state, "next-month");
    state = {
      ...state,
      year: 3,
      month: 1,
      totalMonths: 25,
      totalResearchScore: 61,
      totalCitations: 18,
      citationHistoryByYear: { 2023: 3, 2024: 6 },
      papers: [
        createPublishedPaper(0, "C 论文一号", "C", 15, 3, 14),
        createPublishedPaper(1, "A 论文唯一", "A", 24, 7, 22),
        createPublishedPaper(2, "C 论文二号", "C", 18, 8, 16, true),
      ],
      externalPublications: [],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      currentResearchPaperIndex: 1,
    });

    expect((html.match(/data-ui-research-index=/g) ?? []).length).toBe(3);
    expect(html).not.toContain("data-ui-research-filter");
    expect((html.match(/data-ui-research-authorship=/g) ?? []).length).toBe(0);
    expect(html).toContain("A 论文唯一");
    expect(html).not.toContain('class="research-paper-grade');
    expect(html).toContain('class="research-paper-author is-player"');
    expect(html).toContain('class="research-paper-venue"');
    expect(html).not.toContain("一作：");
    expect(html).not.toContain("合作 1 篇");
    expect(html).toContain('data-ui-research-sort="year"');
    expect(html).toContain('data-ui-research-sort="citations"');
    expect(html.indexOf('data-ui-research-sort="citations"')).toBeLessThan(html.indexOf('data-ui-research-sort="year"'));
    const researchHelp = getHelpText({ activePlayTab: "research" });
    expect(researchHelp).toContain("会议论文在开会、挂arXiv或VALSE展示海报后开始被引");
    expect(researchHelp).toContain("期刊接收后直接开始");
    expect(researchHelp).toContain("当前分每4个月衰减10%");
    expect(researchHelp).toContain("科研分只计一作，按录用等级累加");
    expect(html).toContain('id="research-current-title">A 论文唯一</h3>');
    expect(html).toContain('id="citation-profile-title">引用统计</h3>');
    expect(html.indexOf('id="research-current-title"')).toBeLessThan(html.indexOf('id="citation-profile-title"'));
    const unselectedHtml = renderApp(state, createDefaultAccountProfile(), { currentResearchPaperIndex: null });
    const unselectedResearch = unselectedHtml.split('id="research-section"')[1]?.split('</aside>')[0] ?? "";
    expect(unselectedResearch).not.toContain('class="research-current-card"');
    expect(unselectedResearch).toContain('id="citation-profile-title">引用统计</h3>');
    expect(unselectedResearch).not.toContain('class="research-paper-row active"');
    expect(html).toContain('class="citation-count-strip"');
    expect(html).toContain("2023 年至今");
    expect(html).toMatch(/<strong>61<\/strong>\s*<small>科研分<\/small>/);
    expect(html).toMatch(/<strong>18<\/strong><small>引用<\/small>/);
    expect(html).toMatch(/<strong>3<\/strong><small>h 指数<\/small>/);
    expect(html).toContain("i10 指数");
    expect(html).toContain('class="citation-venue-grid research-global-summary"');
    expect(html).toContain('class="research-promotion-block"');
    expect(html).toContain('data-lucide="git-fork"');
    expect(html).toContain('<i data-lucide="book-open" aria-hidden="true"></i> 小红书');
    expect(html).toContain('data-action="promote-paper"');
    expect(html).toContain('data-promotion-id="arxiv"');
    expect(html).toContain('data-promotion-id="github"');
    expect(html).toContain('data-promotion-id="xiaohongshu"');
    expect(html).toMatch(/<strong>1<\/strong>\s*<small>A<span>（4分）<\/span><\/small>/);
    expect(html).toMatch(/<strong>0<\/strong>\s*<small>B<span>（2分）<\/span><\/small>/);
    expect(html).toMatch(/<strong>2<\/strong>\s*<small>C<span>（1分）<\/span><\/small>/);
    expect(html).toMatch(/<strong>0<\/strong>\s*<small>Nature<span>（20分）<\/span><\/small>/);
    expect(html).toMatch(/<strong>0<\/strong>\s*<small>NMI<span>（10分）<\/span><\/small>/);
    expect(html).toMatch(/<strong>0<\/strong>\s*<small>PAMI<span>（5分）<\/span><\/small>/);
    expect(html).toContain('title="2023 年：3 次引用"');
    expect(html).toContain('title="2024 年：6 次引用"');
    expect(html).toContain('title="2025 年：9 次引用"');

    const firstOnlyHtml = renderApp(state, createDefaultAccountProfile(), {
      researchAuthorshipFilter: "first",
    });
    expect((firstOnlyHtml.match(/data-ui-research-index=/g) ?? []).length).toBe(2);
    expect(firstOnlyHtml).not.toContain("C 论文二号");

    const coauthorOnlyHtml = renderApp(state, createDefaultAccountProfile(), {
      researchAuthorshipFilter: "coauthor",
    });
    expect((coauthorOnlyHtml.match(/data-ui-research-index=/g) ?? []).length).toBe(1);
    expect(coauthorOnlyHtml).toContain("C 论文二号");

    const fullyPromotedState = {
      ...state,
      papers: state.papers.map((paper) => paper.publication
        ? {
            ...paper,
            publication: {
              ...paper.publication,
              promotions: { arxiv: true, github: true, xiaohongshu: true },
            },
          }
        : paper),
    };
    const fullyPromotedHtml = renderApp(fullyPromotedState, createDefaultAccountProfile());
    expect(fullyPromotedHtml).not.toContain('class="research-promotion-block"');
    expect(fullyPromotedHtml).not.toContain('data-promotion-id="arxiv"');
    expect(fullyPromotedHtml).not.toContain('data-promotion-id="github"');
    expect(fullyPromotedHtml).not.toContain('data-promotion-id="xiaohongshu"');
    expect(fullyPromotedHtml).not.toContain('class="research-current-promotions"');
  });

  it("renders every citation factor for a paper added from the debug bar", () => {
    const state = dispatchAction(createEnrolledTestState(), "debug-add-paper", {
      debugPaperTarget: "A",
      debugPaperAuthorship: "first",
    });
    const paper = state.externalPublications[0]!;
    expect(paper.publication?.citations).toBe(0);
    const conference = getConferenceInfo(paper.submittedMonth!, paper.target!, paper.submittedYear!);
    const html = renderApp(state, createDefaultAccountProfile(), { currentResearchPaperIndex: 0 });

    expect(html).toContain(`class="research-paper-title" title="${paper.title}">${paper.title}</strong>`);
    expect(html).toContain(`title="${conference.fullName} (${conference.name})"`);
    expect(html).toContain(`(${conference.name})`);
    expect(html).not.toContain('class="research-paper-grade');
    expect(html).not.toContain('class="research-paper-tags"');
    expect(html).not.toContain('class="research-detail-kicker"');
    expect(html).toContain('class="research-paper-row-stat" aria-label="引用');
    expect(html).toContain('class="research-paper-row-stat" aria-label="年份');
  });

  it("shows the highly cited label after a paper title", () => {
    const base = createEnrolledTestState();
    const paper = createPublishedPaper(0, "高被引测试论文", "C", 20, 140);
    const published = {
      ...paper,
      publication: { ...paper.publication!, highlyCited: true },
    };
    const html = renderApp({ ...base, papers: [published], externalPublications: [] }, createDefaultAccountProfile());

    expect(html).toContain('class="research-paper-achievement">🏆ESI高被引</span>');
    expect(html.indexOf("高被引测试论文")).toBeLessThan(html.indexOf("🏆ESI高被引"));
  });

  it("paginates the research paper list without rendering a scrollbar", () => {
    const base = createEnrolledTestState();
    const papers = Array.from({ length: 6 }, (_, index) => createPublishedPaper(
      index,
      `分页论文${index + 1}`,
      index % 3 === 0 ? "A" : index % 3 === 1 ? "B" : "C",
      10,
      index,
    ));
    const firstPageHtml = renderApp({ ...base, papers, externalPublications: [] }, createDefaultAccountProfile());

    expect(firstPageHtml).toContain('class="research-pagination"');
    expect(firstPageHtml).toContain('data-ui-research-page="5"');
    expect((firstPageHtml.match(/class="research-paper-row(?:"|\s)/g) ?? []).length).toBe(5);
    const firstPageListStart = firstPageHtml.indexOf('<div class="research-switch-btns research-paper-list"');
    const firstPageListEnd = firstPageHtml.indexOf('</section>', firstPageListStart);
    const firstPageList = firstPageHtml.slice(firstPageListStart, firstPageListEnd);
    expect(firstPageList).toContain("分页论文6");
    expect(firstPageList).not.toContain("分页论文1");

    const secondPageHtml = renderApp({ ...base, papers, externalPublications: [] }, createDefaultAccountProfile(), {
      currentResearchPaperIndex: 5,
    });
    const secondPageListStart = secondPageHtml.indexOf('<div class="research-switch-btns research-paper-list"');
    const secondPageListEnd = secondPageHtml.indexOf('</section>', secondPageListStart);
    const secondPageList = secondPageHtml.slice(secondPageListStart, secondPageListEnd);
    expect(secondPageList).toContain("分页论文1");
    expect(secondPageList).not.toContain("分页论文6");
  });

  it("generates a fresh lead name for unlinked coauthor papers and keeps the player in the middle", () => {
    const state = {
      ...createEnrolledTestState(),
      playerName: "李旭旭",
      selectedAdvisorName: "李旭霖",
      papers: [{ ...createPublishedPaper(0, "合作论文测试", "B", 20, 4, 20, true), collaborators: undefined }],
      externalPublications: [],
    };
    const html = renderApp(state, createDefaultAccountProfile());
    const row = html.match(/<button\s+class="research-paper-row[\s\S]*?合作论文测试[\s\S]*?<\/button>/)?.[0] ?? "";
    const authors = row.match(/<span class="research-paper-authors">([\s\S]*?)<span class="research-paper-venue"/)?.[1] ?? "";

    expect(authors).toMatch(/^<span class="research-paper-author">[^<]+<\/span>/);
    expect(authors).toContain('<strong class="research-paper-author is-player">X Li</strong>');
    expect(authors).toContain('<span class="research-paper-author">X Li</span>');
    expect(authors).not.toContain("Collaborator");
    expect(authors).not.toContain("Advisor");
    expect(authors).not.toContain(">Ni<");
  });

  it("deduplicates the player by identity and formats short and full author names separately", () => {
    const state = createEnrolledTestState();
    state.playerName = "李旭霖";
    state.selectedAdvisorName = "赵志伟";
    state.externalPublications = [{
      ...createPublishedPaper(0, "姓名回归论文", "A", 30, 4, 30, true),
      leadAuthorName: "马婉仪",
      collaborators: [{ id: "player", name: "你" }, { id: "player", name: "李旭霖" }, { id: "senior", name: "Alice Wang" }],
    }];
    const html = renderApp(state);
    const row = html.match(/<button\s+class="research-paper-row[\s\S]*?姓名回归论文[\s\S]*?<\/button>/)?.[0] ?? "";
    const detail = html.match(/<section class="research-current-card"[\s\S]*?<\/section>/)?.[0] ?? "";
    expect(row).toContain('>W Ma</span>');
    expect(row).toContain('>A Wang</span>');
    expect(row).toContain('>X Li</strong>');
    expect(detail).toContain('>Wanyi Ma</span>');
    expect(detail).toContain('>Alice Wang</span>');
    expect(detail).toContain('>Xulin Li</strong>');
    for (const content of [row, detail]) {
      expect(content).not.toContain(">Ni<");
      expect(content.match(/class="research-paper-author is-player"/g)).toHaveLength(1);
      expect(content.match(/class="research-paper-author(?: is-player)?"/g)).toHaveLength(4);
    }
  });

  it("hides previous rejection summaries while preserving the compact rejection badge", () => {
    const state = createEnrolledTestState();
    state.papers = [{ ...createDraftPaper(1, 0), rejectionCount: 1,
      lastReview: { reports: [], totalReviewScore: -1, accepted: false, borderlineChance: 0.15 },
    }];
    const html = renderApp(state);
    expect(html).toContain('>rej×1</span>');
    expect(html).not.toContain("上轮退稿");
    expect(html).not.toContain('class="paper-review-summary');
  });

  it("uses saved collaborators for published authors after relationships end", () => {
    const base = createRelationshipCardTestState();
    const paper = {
      ...createPublishedPaper(0, "真实作者论文", "A", 30, 4),
      collaborators: [
        { id: "former-peer", name: "张雅琪" },
        { id: "former-lover", name: "刘斌" },
        { id: "former-senior", name: "庄婉仪" },
        { id: "former-junior", name: "赵志伟" },
      ],
    };
    const renderAuthors = (state: GameState) => {
      const html = renderApp(state, createDefaultAccountProfile(), { activePlayTab: "research" });
      const row = html.match(/<button\s+class="research-paper-row[\s\S]*?真实作者论文[\s\S]*?<\/button>/)?.[0] ?? "";
      return row.match(/<span class="research-paper-authors">([\s\S]*?)<span class="research-paper-venue"/)?.[1] ?? "";
    };
    const state = { ...base, playerName: "李旭旭", selectedAdvisorName: "李旭霖", papers: [], externalPublications: [paper] };
    const authors = renderAuthors(state);
    const afterEndingRelationships = renderAuthors({
      ...state,
      fellowProgressState: [],
      loverState: { ...state.loverState, active: false },
      loverProgressState: { ...state.loverProgressState, active: false },
    });

    expect(authors).toMatch(/^<strong class="research-paper-author is-player">X Li<\/strong>/);
    expect(authors.match(/class="research-paper-author(?: is-player)?"/g)).toHaveLength(6);
    expect(authors).toContain('<span class="research-paper-author">Y Zhang</span>');
    expect(authors).toContain('<span class="research-paper-author">B Liu</span>');
    expect(authors).toContain('<span class="research-paper-author">W Zhuang</span>');
    expect(authors).toContain('<span class="research-paper-author">Z Zhao</span>');
    expect(authors).toContain('<span class="research-paper-author">X Li</span></span>');
    expect(afterEndingRelationships).toBe(authors);
  });

  it.each([
    { nonFirstAuthor: false, guided: false },
    { nonFirstAuthor: false, guided: true },
    { nonFirstAuthor: true, guided: false },
    { nonFirstAuthor: true, guided: true },
  ])("always credits the advisor exactly once without inventing collaborators for %j", ({ nonFirstAuthor, guided }) => {
    const base = createRelationshipCardTestState();
    const paper = {
      ...createPublishedPaper(0, "导师署名论文", "B", 20, 4, 20, nonFirstAuthor),
      leadAuthorName: nonFirstAuthor ? "张雅琪" : undefined,
      collaborators: guided ? [{ id: "advisor", name: "赵志伟" }] : [],
    };
    const html = renderApp({ ...base, playerName: "李旭霖", selectedAdvisorName: "赵志伟", papers: [paper], externalPublications: [] }, createDefaultAccountProfile());
    const row = html.match(/<button\s+class="research-paper-row[\s\S]*?导师署名论文[\s\S]*?<\/button>/)?.[0] ?? "";
    const detail = html.match(/<section class="research-current-card"[\s\S]*?<\/section>/)?.[0] ?? "";

    expect(row).toContain('<strong class="research-paper-author is-player">X Li</strong>');
    expect(detail).toContain('<strong class="research-paper-author is-player">Xulin Li</strong>');
    expect(row.match(/>Z Zhao<\/span>/g)).toHaveLength(1);
    expect(detail.match(/>Zhiwei Zhao<\/span>/g)).toHaveLength(1);
    for (const content of [row, detail]) {
      expect(content.match(/class="research-paper-author(?: is-player)?"/g)).toHaveLength(nonFirstAuthor ? 3 : 2);
    }
  });

  it.each([{ debugPaperTarget: "B" as const }, { debugJournalTarget: "nmi" as const }])("gives a new debug coauthor paper a stable distinct lead author for %j", (target) => {
    const base = createRelationshipCardTestState();
    const state = dispatchAction({
      ...base,
      playerName: "李旭旭",
      selectedAdvisorName: "李旭霖",
      papers: [],
      externalPublications: [],
    }, "debug-add-paper", { ...target, debugPaperAuthorship: "coauthor" });
    const renderAuthorNames = (renderState: GameState) => {
      const html = renderApp(renderState, createDefaultAccountProfile(), { activePlayTab: "research" });
      const row = html.match(/<button\s+class="research-paper-row[\s\S]*?<\/button>/)?.[0] ?? "";
      const authors = row.match(/<span class="research-paper-authors">([\s\S]*?)<span class="research-paper-venue"/)?.[1] ?? "";
      expect(authors).toMatch(/^<span class="research-paper-author">[^<]+<\/span>/);
      expect(authors).toContain('<strong class="research-paper-author is-player">X Li</strong>');
      return [...authors.matchAll(/class="research-paper-author(?: is-player)?">([^<]+)</g)].map((match) => match[1]);
    };
    const authorNames = renderAuthorNames(state);

    expect(authorNames).toHaveLength(3);
    expect(authorNames.slice(1)).toEqual(["X Li", "X Li"]);
    expect(authorNames[0]).not.toBe("X Li");
    expect(renderAuthorNames({ ...state, totalMonths: state.totalMonths + 1, fellowProgressState: [] })).toEqual(authorNames);
  });

  it.each([undefined, [], [{ id: "former-lead", name: "张雅琪" }, { id: "former-peer", name: "刘斌" }]])("preserves a saved lead author without an active relationship for collaborators %j", (collaborators) => {
    const paper = {
      ...createPublishedPaper(0, "保留一作论文", "B", 20, 4, 20, true),
      leadAuthorName: "张雅琪",
      collaborators,
    };
    const state = { ...createEnrolledTestState(), playerName: "李旭旭", selectedAdvisorName: "李旭霖", fellowProgressState: [], papers: [paper], externalPublications: [] };
    const html = renderApp(state, createDefaultAccountProfile());
    const row = html.match(/<button\s+class="research-paper-row[\s\S]*?保留一作论文[\s\S]*?<\/button>/)?.[0] ?? "";
    const authors = row.match(/<span class="research-paper-authors">([\s\S]*?)<span class="research-paper-venue"/)?.[1] ?? "";

    expect(authors).toMatch(/^<span class="research-paper-author">Y Zhang<\/span>/);
    expect(authors.match(/>Y Zhang<\/span>/g)).toHaveLength(1);
    expect(authors).toContain('<strong class="research-paper-author is-player">X Li</strong>');
    expect(authors).toContain('<span class="research-paper-author">X Li</span></span>');
    if (collaborators?.length) expect(authors).toContain('<span class="research-paper-author">B Liu</span>');
  });

  it("renders the compact research empty state without filter controls", () => {
    let state = createAdmittedTestState();
    state = dispatchAction(state, "next-month");
    state = {
      ...state,
      totalResearchScore: 0,
      totalCitations: 0,
      papers: [],
      externalPublications: [],
    };

    const html = renderApp(state, createDefaultAccountProfile(), { currentResearchPaperIndex: 0 });

    expect(html).not.toContain("data-ui-research-filter");
    expect((html.match(/data-ui-research-authorship=/g) ?? []).length).toBe(0);
    expect(html).toContain("暂无已发表论文");
    expect(getHelpText({ activePlayTab: "research" }))
      .toContain("每月引用增长");
    expect(html).not.toContain("成果说明");
    expect(html).not.toContain("ABC 为会议");
    expect(html).not.toContain("data-ui-research-index=");
  });

  it("renders current event choices as clickable resolve buttons", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: state.eventQueue[0]?.id ?? null,
    });
    const eventButtonsBlock = html.match(/<div class="event-content-buttons" id="event-content-buttons"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";

    expect(html).toContain('class="event-content-close"');
    expect(html).toContain('<span class="new-time-item new-time-enrollment" id="new-time-month">入学前</span>');
    expect(html).not.toContain('id="new-time-year"');
    expect(html).not.toContain('id="new-time-remaining"');
    expect(html).not.toContain('class="new-time-display-toggle"');
    expect(html).not.toContain("待开学");
    expect(html).not.toContain('id="new-time-season"');
    expect(html).toContain('class="event-scene-tabs"');
    expect(html).toContain('class="event-scene-tab is-active"');
    expect(html).toContain('data-ui-event-scene-index="0"');
    expect(eventButtonsBlock).toContain('class="event-choice-btn event-action-btn"');
    expect(html).toMatch(/你叫<mark class="event-name-highlight">[^<]+<\/mark>，是人工智能专业学生/);
    expect(eventButtonsBlock).toContain('data-action="resolve-event"');
    expect(eventButtonsBlock).toMatch(/data-event-id="[^"]+"/);
    expect(eventButtonsBlock).toMatch(/data-event-choice-id="[^"]+"/);
    expect(eventButtonsBlock).not.toContain("disabled");
  });

  it.each(["self", "advisor"] as const)("renders all three journal payment scenes with separate %s confirmation", (paymentMode) => {
    let state = createEnrolledTestState();
    state.player.money = 10;
    state.advisorProgressState.funding = 10;
    const paper = attachPaperPublication({
      ...createDraftPaper(1, 0), status: "published", target: null, journalTarget: "pami",
    }, 1);
    state.papers = [paper];
    const event = createJournalFeeEvent(state, paper)!;
    expect(event).not.toBeNull();
    state.eventQueue = [createEventQueueItem(event, state.totalMonths)];
    for (const scene of [1, 2, 3]) {
      const before = structuredClone(state);
      const current = state.eventQueue.find((entry) => entry.chainId === event.chainId)!;
      expect(current.stage).toBe(`act${scene}`);
      const html = renderApp(state, undefined, { isEventContentOpen: true, activeEventId: current.id });
      const panel = html.split('id="event-content-box">')[1]!.split('class="event-content-buttons"')[0]!;
      const buttons = html.match(/<div class="event-content-buttons" id="event-content-buttons"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";
      expect(panel.match(/class="event-scene-tab(?: is-active)?"/g)).toHaveLength(scene);
      expect(panel.match(/aria-current="step"/g)).toHaveLength(1);
      expect(buttons.match(/class="event-choice-btn event-action-btn"/g)).toHaveLength(scene === 2 ? 2 : 1);
      if (scene === 1) expect(buttons).toContain(">继续</span>");
      if (scene === 2) {
        expect(buttons).toContain('data-event-choice-id="self"');
        expect(buttons).toContain('data-event-choice-id="advisor"');
      }
      if (scene === 3) {
        expect(panel).toContain(`>${paymentMode === "self" ? "金币" : "科研经费"} -5</span>`);
        expect(buttons).toContain('data-event-choice-id="confirm"');
        expect(buttons).toContain(">确定</span>");
        expect(buttons).not.toContain('data-event-choice-id="change-payment-method"');
      }
      expect(state).toEqual(before);
      expect(state.player.money).toBe(10);
      expect(state.advisorProgressState.funding).toBe(10);
      if (scene < 3) state = dispatchAction(state, "resolve-event", { eventId: current.id, eventChoiceId: scene === 1 ? "continue" : paymentMode });
    }
  });

  it("shows the player name in the attribute panel only after opening-event confirmation", () => {
    let state = dispatchAction(createInitialState(), "start-game", { roleId: "normal" });
    const candidateName = state.eventQueue[0]?.choices[0]?.effects.fixedEventResolution?.studentName;
    expect(candidateName).toBeTruthy();
    const attributeIdentity = () => renderApp(state, createDefaultAccountProfile())
      .match(/<span class="new-player-identity"><span class="new-player-name" title="[^"]*">([^<]*)<\/span><span class="new-player-role" title="[^"]*">([^<]*)<\/span><\/span>/)?.slice(1);

    expect(attributeIdentity()).toEqual(["？？？", "大多数"]);
    state = dispatchAction(state, "resolve-event", { eventChoiceId: "before-grad-school-open-advisor-info" });
    expect(attributeIdentity()).toEqual(["？？？", "大多数"]);
    state = dispatchAction(state, "resolve-event", { eventChoiceId: "before-grad-school-confirm" });
    expect(attributeIdentity()).toEqual(["？？？", "大多数"]);
    state = dispatchAction(state, "resolve-event", { eventChoiceId: "before-grad-school-finish" });
    expect(attributeIdentity()).toEqual([candidateName, "大多数"]);
  });

  it.each([
    { mode: "self", balance: 0, ending: "poor" },
    { mode: "advisor", balance: 0, ending: "lab-bankrupt" },
    { mode: "self", balance: 5, ending: null },
    { mode: "advisor", balance: 5, ending: null },
  ] as const)("keeps journal $mode payment clickable at balance $balance and settles only on confirmation", ({ mode, balance, ending }) => {
    let state = createEnrolledTestState();
    state.pendingRandomEvents = [];
    state.player.money = mode === "self" ? balance : 10;
    state.advisorProgressState.funding = mode === "advisor" ? balance : 10;
    const paper = attachPaperPublication({
      ...createDraftPaper(1, 0), status: "published", target: null, journalTarget: "pami",
    }, 1);
    state.papers = [paper];
    state.eventQueue = [createEventQueueItem(createJournalFeeEvent(state, paper)!, state.totalMonths)];
    state = dispatchAction(state, "resolve-event", { eventId: state.eventQueue[0]!.id, eventChoiceId: "continue" });
    for (const stage of ["act2", "act3"]) {
      const event = state.eventQueue[0]!;
      expect(event.stage).toBe(stage);
      const before = structuredClone(state);
      const html = renderApp(state, undefined, { isEventContentOpen: true, activeEventId: event.id });
      const choiceId = stage === "act2" ? mode : "confirm";
      const button = html.match(new RegExp(`<button\\b[^>]*data-event-choice-id="${choiceId}"[^>]*>[\\s\\S]*?</button>`))?.[0] ?? "";
      expect(button).toContain('data-action="resolve-event"');
      expect(button).not.toMatch(/\sdisabled(?:\s|>)/);
      expect(button.includes('event-choice-risk is-certain')).toBe(balance < 5);
      if (balance < 5) expect(button).toMatch(/class="event-choice-risk is-certain"[^>]*>[！!]<\/span>/);
      expect(html).not.toContain('data-event-choice-id="change-payment-method"');
      expect(state).toEqual(before);
      expect(state.player.money).toBe(mode === "self" ? balance : 10);
      expect(state.advisorProgressState.funding).toBe(mode === "advisor" ? balance : 10);
      state = dispatchAction(state, "resolve-event", { eventId: event.id, eventChoiceId: choiceId });
    }
    expect(state.player.money).toBe(mode === "self" ? balance - 5 : 10);
    expect(state.advisorProgressState.funding).toBe(mode === "advisor" ? balance - 5 : 10);
    expect(state.advisorProgressState.paidJournalPaperIds).toContain(paper.id);
    expect(state.phase).toBe(ending ? "finished" : "playing");
    expect(state.ending).toBe(ending);
  });

  it.each([1, 2])("warns for the VALSE meal on both the decision and pending result, including revisiting the selected decision at money %s", (money) => {
    let state = createEnrolledTestState();
    state.pendingRandomEvents = [];
    state.player.money = money;
    const decision = createCcigActivityDecisionEvent(state, "self", []);
    state.eventQueue = [createEventQueueItem(decision, 0)];
    const meal = decision.choices.find((choice) => choice.label === "品尝当地美食")!;
    const buttonFor = (html: string, choiceId: string) => html.match(new RegExp(`<button\\b[^>]*data-event-choice-id="${choiceId}"[^>]*>[\\s\\S]*?</button>`))?.[0] ?? "";
    const initial = buttonFor(renderApp(state, undefined, { isEventContentOpen: true, activeEventId: decision.id }), meal.id);
    expect(initial.includes("event-choice-risk is-certain")).toBe(money < 2);
    state = dispatchAction(state, "resolve-event", { eventId: decision.id, eventChoiceId: meal.id });
    const result = state.eventQueue.find((event) => event.chainId === decision.chainId)!;
    const confirmation = buttonFor(renderApp(state, undefined, { isEventContentOpen: true, activeEventId: result.id }), result.choices[0]!.id);
    expect(confirmation.includes("event-choice-risk is-certain")).toBe(money < 2);
    const previous = renderApp(state, undefined, { isEventContentOpen: true, activeEventId: result.id, activeEventHistoryIndex: 0 });
    const selected = [...previous.matchAll(/<button\b[^>]*class="event-choice-btn[^>]*>[\s\S]*?<\/button>/g)]
      .map((match) => match[0]).find((button) => button.includes("品尝当地美食"))!;
    expect(selected).toContain('aria-label="已选择"');
    expect(selected.includes("event-choice-risk is-certain")).toBe(money < 2);
    if (money < 2) {
      expect(selected).toContain("金币不足，结算后为-1，将进入失败结局：穷困潦倒。");
      expect(selected).toContain("data-event-risk-tooltip");
      expect(selected).not.toContain("本次结算必定");
    }
    expect(state.player.money).toBe(money);
  });

  it("renders a possible-risk question mark without disabling or resolving the choice", () => {
    const state = createEnrolledTestState();
    state.month = 1;
    state.player.san = 0;
    state.player.favor = 0;
    state.eventCounters.teachersDayErrandCount = 0;
    const event = createEventQueueItem({
      id: "teachers-day-risk", chainId: "teachers-day", title: "教师节", description: "给导师发祝福。",
      source: "fixed", stage: "act2", blocking: true, deadlineMonths: 0,
      choices: [{ id: "message", label: "发祝福", outcome: "等待回复", effects: {
        fixedEventResolution: { kind: "teachers-day-message" },
      } }],
    }, state.totalMonths);
    state.eventQueue = [event];
    const before = structuredClone(state);
    const html = renderApp(state, undefined, { isEventContentOpen: true, activeEventId: event.id });
    const button = html.match(/<button\b[^>]*data-event-choice-id="message"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(button).toContain('data-action="resolve-event"');
    expect(button).toMatch(/class="event-choice-risk is-possible"[^>]*>[？?]<\/span>/);
    expect(button).not.toMatch(/\sdisabled(?:\s|>)/);
    expect(state).toEqual(before);
  });

  it("highlights the advisor name in the advisor information event", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    const openingEvent = state.eventQueue[0];
    if (!openingEvent) throw new Error("opening event missing");

    state = dispatchAction(state, "resolve-event", {
      eventId: openingEvent.id,
      eventChoiceId: "before-grad-school-open-advisor-info",
    });
    const advisorEvent = state.eventQueue.find((event) => event.id === "before-grad-school-advisor-info");
    if (!advisorEvent) throw new Error("advisor information event missing");
    const advisorName = advisorEvent.description.split("\n")[0]?.split(" · ")[0];
    if (!advisorName) throw new Error("advisor name missing");

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: advisorEvent.id,
    });

    expect(html).toContain(`<mark class="event-name-highlight">${advisorName}</mark> · 讲师`);
  });

  it("renders the action point badge with a footprint icon", () => {
    const html = renderApp(createEnrolledTestState(), createDefaultAccountProfile());

    expect(html).toContain(`class="workstation-action-points-icon"`);
  });

  it("preserves explicit disabled reasons on event choices", () => {
    const initial = createAdmittedTestState();
    const state = {
      ...initial,
      eventQueue: [createEventQueueItem({
        id: "disabled-choice-event",
        title: "费用选择",
        description: "测试不可用选项。",
        source: "random" as const,
        blocking: true,
        deadlineMonths: 0,
        chainId: "disabled-choice-event",
        stage: "act1" as const,
        choices: [{
          id: "disabled-choice",
          label: "付费处理",
          outcome: "金币不足。",
          disabledReason: "金币不足 4，无法处理。",
          effects: {},
        }],
      }, 1)],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "disabled-choice-event",
    });
    const eventButtonsBlock = html.match(/<div class="event-content-buttons" id="event-content-buttons"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";

    expect(eventButtonsBlock).toContain('disabled aria-disabled="true"');
    expect(eventButtonsBlock).toContain('title="金币不足 4，无法处理。"');
    expect(eventButtonsBlock).not.toContain('data-action="resolve-event"');
  });

  it("omits the event action footer when a displayed stage has no choices", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    state = {
      ...state,
      eventQueue: [createEventQueueItem({
        id: "no-choice-event",
        title: "仅供查看",
        description: "这一幕没有操作。",
        source: "fixed",
        blocking: false,
        deadlineMonths: 0,
        chainId: "no-choice-event",
        stage: "act1",
        choices: [],
      }, 1)],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "no-choice-event",
    });
    expect(html).toContain("这一幕没有操作。");
    expect(html).not.toContain('id="event-content-buttons"');
  });

  it("renders resolved event stages as clickable scene tabs", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    state = {
      ...state,
      eventQueue: [createEventQueueItem({
        id: "act2-event",
        title: "Act 2",
        description: "Current stage.",
        source: "fixed",
        blocking: true,
        deadlineMonths: 0,
        chainId: "history-chain",
        stage: "act2",
        choices: [{ id: "continue", label: "Continue", outcome: "Continue.", effects: {} }],
        history: [{
          title: "Act 1",
          description: "Resolved stage.",
          choices: [
            { id: "left", label: "Left", outcome: "Left result." },
            { id: "right", label: "Right", outcome: "Right result." },
          ],
          selectedChoiceId: "right",
        }],
      }, 1)],
    };

    const currentHtml = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "act2-event",
    });
    expect(currentHtml).toContain("Act 2");
    expect(currentHtml).toContain('class="event-scene-tabs"');
    expect(currentHtml).toContain('data-ui-event-scene-index="0"');
    expect(currentHtml).toContain('data-ui-event-scene-index="1"');
    expect(currentHtml).toContain('aria-current="step"');
    expect(currentHtml).toContain('data-lucide="chevron-right"');
    expect(currentHtml).not.toContain("data-ui-event-history-nav");
    expect(currentHtml).toContain('data-action="resolve-event"');

    const historyHtml = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "act2-event",
      activeEventHistoryIndex: 0,
    });
    const historyButtons = historyHtml.match(/<div class="event-content-buttons" id="event-content-buttons"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";
    expect(historyHtml).toContain("Act 1");
    expect(historyHtml).toContain('class="event-scene-tab is-active"');
    expect(historyHtml).not.toContain("当时结果");
    expect(historyButtons.match(/\sdisabled\s/g)).toHaveLength(2);
    expect(historyButtons).not.toContain('data-action="resolve-event"');
    expect(historyButtons).toContain('class="event-choice-btn event-action-btn is-selected"');
    expect(historyButtons).toContain('aria-label="已选择"');
    expect(historyButtons.indexOf(">Left</span>")).toBeLessThan(historyButtons.indexOf(">Right</span>"));
  });

  it("preserves narrative paragraphs and separates candidate rows and paper titles safely", () => {
    const state = dispatchAction(createInitialState(), "start-game", { roleId: "normal" });
    const story = ["第一段。", "第二段。", "第三段。", "长段落。".repeat(40)];
    const event = createEventQueueItem({
      id: "reading-layout", title: "指导新生", source: "fixed", stage: "act2",
      description: [...story, "**师妹 <甲>**：喜欢读源码。\n**师弟 乙**：能复现实验。", "涉及论文：**《<script>alert(1)</script>》**", "备注：", "机制结算\n结果：金币 +2"].join("\n\n"),
      blocking: true, deadlineMonths: 0, chainId: "reading-layout", choices: [],
    }, 1);
    const html = renderApp({ ...state, eventQueue: [event] }, undefined, {
      isEventContentOpen: true, activeEventId: event.id,
    });
    const paragraphs = html.match(/<p class="event-description-story">[\s\S]*?<\/p>/gu) ?? [];
    expect(paragraphs).toHaveLength(4);
    for (const [index, text] of story.entries()) expect(paragraphs[index]).toContain(text);
    expect(html).toContain('<dt>师妹 &lt;甲&gt;</dt><dd>喜欢读源码。</dd>');
    expect(html).toContain('<dt>师弟 乙</dt><dd>能复现实验。</dd>');
    expect(html).toContain('class="event-description-paper"');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).not.toContain("小提示：");
    expect(html).toContain("event-settlement-summary");
  });

  it("renders inline settlement details in a dedicated result row", () => {
    let state = dispatchAction(createInitialState(), "start-game", { roleId: "normal" });
    state = {
      ...state,
      eventQueue: [createEventQueueItem({
        id: "inline-settlement-event",
        title: "结算展示",
        description: "你送出一份礼物。\n\n机制结算\n金币 -1。\n导师好感 +1。",
        source: "fixed",
        blocking: true,
        deadlineMonths: 0,
        chainId: "inline-settlement-event",
        stage: "result",
        choices: [],
      }, 1)],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "inline-settlement-event",
    });
    const summaryStart = html.indexOf('<div class="event-settlement-summary">');
    const summary = html.slice(summaryStart, html.indexOf('</section>', summaryStart));

    expect(html).not.toContain("机制结算");
    expect(html.match(/class="event-settlement-summary"/g)).toHaveLength(1);
    expect(summary).toContain('<span class="event-settlement-label">结果</span>');
    expect(summary).not.toContain('<span class="event-settlement-label">条件</span>');
    expect(summary).toMatch(/<span class="event-settlement-effect is-money"[^>]*>金币 -1<\/span>/u);
    expect(summary).not.toContain("event-settlement-divider");
    expect(summary).toMatch(/<span class="event-settlement-effect is-relationship"[^>]*>导师好感 \+1<\/span>/u);
    expect(summary).not.toContain("。");
  });

  it("separates a resolved condition from its result effects", () => {
    let state = dispatchAction(createInitialState(), "start-game", { roleId: "normal" });
    state = {
      ...state,
      eventQueue: [createEventQueueItem({
        id: "conditional-settlement-event",
        title: "条件结算",
        description: "导师来参加组会。\n\n机制结算\n导师到场｜SAN -2｜导师好感 +1。",
        source: "random",
        blocking: true,
        deadlineMonths: 0,
        chainId: "conditional-settlement-event",
        stage: "result",
        choices: [],
      }, 1)],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "conditional-settlement-event",
    });
    expect(html).toContain('<span class="event-settlement-label">条件</span>');
    expect(html).toContain('<span class="event-settlement-item">导师到场</span>');
    expect(html).toContain('<span class="event-settlement-label">结果</span>');
    expect(html).toMatch(/<span class="event-settlement-effect is-san"[^>]*>SAN -2<\/span>/u);
    expect(html).toMatch(/<span class="event-settlement-effect is-relationship"[^>]*>导师好感 \+1<\/span>/u);
  });

  it.each([
    ["报销跑腿 40%→50%", "is-general"],
    ["基础SAN消耗 4→3", "is-san"],
    ["异色 50%→60%", "is-general"],
    ["德州扑克 0→1次", "is-general"],
    ["胜率 40%→50%", "is-general"],
    ["国内参会 2→3次", "is-general"],
    ["费用减免 0→1金币", "is-money"],
    ["全组实验费用 +1（每次，持续6个月）", "is-money"],
    ["SAN -2（每月，持续6个月）", "is-san"],
    ["金币 +1（每月，持续6个月）", "is-money"],
    ["科研经费 -1", "is-advisor-funding"],
    ["实验 ×1.25（持续6个月）", "is-research"],
    ["实验 +4（下月起每月，持续3个月）", "is-research"],
  ])("keeps compact growth %s together in the result row", (effect, tone) => {
    const event = createEventQueueItem({
      id: "compact-growth", title: "事件结果", source: "random", blocking: true, deadlineMonths: 0,
      chainId: "compact-growth", stage: "result", choices: [],
      description: `事情有了结果。\n\n机制结算\n条件：获胜（40%）｜结果：${effect}`,
    }, 1);
    const state = { ...createEnrolledTestState(), eventQueue: [event] };
    const html = renderApp(state, undefined, { isEventContentOpen: true, activeEventId: event.id });
    const results = html.split('class="event-settlement-row is-result"')[1]?.split('</div>')[0] ?? "";
    const chips = [...results.matchAll(/<span class="event-settlement-effect ([^"]+)"[^>]*>([^<]*)<\/span>/gu)];
    expect(chips.map((match) => [match[1], match[2]])).toContainEqual([tone, effect]);
    expect(results).not.toMatch(/成长：|推进：|后续|当前/u);
  });

  it.each([
    ["永久想 idea +1", ["永久想 idea +1"]],
    ["idea×0.25（17→4）", ["idea×0.25（17→4）"]],
    ["idea×0.5（17→9）", ["idea×0.5（17→9）"]],
    ["idea×1.25（17→21）", ["idea×1.25（17→21）"]],
    ["实验×0.25（17→4）", ["实验×0.25（17→4）"]],
    ["实验×0.5（17→9）", ["实验×0.5（17→9）"]],
    ["实验×0.75（17→13）", ["实验×0.75（17→13）"]],
    ["实验×1.25（17→21）", ["实验×1.25（17→21）"]],
    ["大论文进度 +0", ["大论文进度 +0"]],
    ["永久：想 idea +5分、写论文 +5分", ["永久：想 idea +5分、写论文 +5分"]],
    ["想idea、写论文永久各+5分", ["想idea、写论文永久各+5分"]],
    ["idea +5（永久）｜写作 +5（永久）", ["idea +5（永久）", "写作 +5（永久）"]],
    ["idea +3，实验 +2，写作 +1", ["idea +3", "实验 +2", "写作 +1"]],
    ["毕业要求：科研分7", ["毕业要求：科研分7"]],
    ["获得永久效果“读博压力”：每月 SAN -1", ["获得永久效果“读博压力”：每月 SAN -1"]],
    ["永久：每月 SAN -1", ["永久：每月 SAN -1"]],
    ["SAN -1（永久，每月）", ["SAN -1（永久，每月）"]],
    ["每月 SAN +1", ["每月 SAN +1"]],
    ["导师好感 +0（上限）｜社交 +0（上限）｜科研 +0（上限）", ["导师好感 +0（上限）", "社交 +0（上限）", "科研 +0（上限）"]],
    ["师弟 +1（师弟科研 +1，师弟默契 +2）", ["师弟 +1", "师弟科研 +1", "师弟默契 +2"]],
    ["师妹 +1（师妹科研 +1，师妹默契 +2）", ["师妹 +1", "师妹科研 +1", "师妹默契 +2"]],
    ["新增师妹 +1（科研 +2，默契 +3）", ["新增师妹 +1", "师妹科研 +2", "师妹默契 +3"]],
    ["新增师弟｜该同学科研 +1｜该同学默契 +2", ["新增师弟", "该同学科研 +1", "该同学默契 +2"]],
    ["休息（SAN +2｜行动点 -1）", ["SAN +2", "行动点 -1"]],
    ["SAN -3（疾病增加1）｜休息（SAN +2｜行动点 -1）｜生病概率 ×0.5", ["SAN -3（疾病增加1）", "SAN +2", "行动点 -1", "生病概率 ×0.5"]],
    ["下次写论文 +8，收到联合培养邀请", ["下次写论文 +8", "收到联合培养邀请"]],
    ["SAN +8，SAN上限 +3，触发关系事件", ["SAN +8", "SAN上限 +3", "触发关系事件"]],
    ["SAN +1，科研 +1，触发关系事件", ["SAN +1", "科研 +1", "触发关系事件"]],
    ["实验费用 +1（全组，持续6个月）", ["实验费用 +1（全组，持续6个月）"]],
    ["《多模态，科研与协作》：会后引用倍率 ×1.50（+50%）", ["《多模态，科研与协作》：会后引用倍率 ×1.50（+50%）"]],
    ["金币 -6｜科研经费 -1（注册费）", ["金币 -6", "科研经费 -1（注册费）"]],
    ["论文1：Oral 展示完成，会后引用倍率 ×1.50｜论文2：Poster 展示完成", ["论文1：Oral 展示完成，会后引用倍率 ×1.50", "论文2：Poster 展示完成"]],
    ["下次写论文 +8；联培邀约", ["下次写论文 +8", "联培邀约"]],
    ["SAN +8，SAN 上限 +3；会后有约", ["SAN +8", "SAN 上限 +3", "会后有约"]],
  ] satisfies [string, string[]][])("renders complete semantic chips for %s", (settlement, labels) => {
    const event = createEventQueueItem({
      id: "semantic-settlement", title: "事件结果", source: "random", blocking: true, deadlineMonths: 0,
      chainId: "semantic-settlement", stage: "result", choices: [],
      description: `事情有了结果。\n\n机制结算\n结果：${settlement}`,
    }, 1);
    const state = { ...createEnrolledTestState(), eventQueue: [event] };
    const html = renderApp(state, undefined, { isEventContentOpen: true, activeEventId: event.id });
    const results = html.split('class="event-settlement-row is-result"')[1]?.split('</div>')[0] ?? "";
    const chips = [...results.matchAll(/<span class="(?:event-settlement-effect [^"]+|event-settlement-item)"[^>]*>([^<]*)<\/span>/gu)];
    expect(chips.map((match) => match[1])).toEqual(labels);
    expect(results.replace(/<span class="event-settlement-label">结果<\/span>/u, "")
      .replace(/<span class="(?:event-settlement-effect [^"]+|event-settlement-item)"[^>]*>[^<]*<\/span>/gu, "")
      .replace(/<[^>]*>/gu, "").replace(/^>/u, "").trim()).toBe("");
  });

  it.each([0, 6, 20])("keeps real event result trees fully boxed at attribute %i", (attribute) => {
    const initial = createEnrolledTestState();
    const state: GameState = {
      ...initial,
      year: 3, month: 7, totalMonths: 31, totalResearchScore: attribute,
      player: { ...initial.player, san: 20, money: 100, research: attribute, social: attribute, favor: attribute },
      eventQueue: [],
      eventCounters: { ...initial.eventCounters, badmintonCount: 2 },
      papers: [{ ...createDraftPaper(1, 1), idea: 17, experiment: 23, writing: 11 }],
    };
    const roll = () => attribute === 0 ? 0 : attribute === 6 ? 0.49 : 0.99;
    const roots: PendingEvent[] = [];
    for (let eventId = 1; eventId <= 18; eventId += 1) {
      const event = createRandomEventById(eventId, state, roll).event;
      if (event) roots.push(event);
    }
    roots.push(...(["stomach", "flu", "fever"] as const).map((type) => createIllnessRandomEvent(state, roll, type)));
    roots.push(createJointTrainingAct1(buildJointTrainingContext(state)), createPhdDecisionEvent(state, 2));
    const thesis = collectThesisEventForMonth({ ...state, month: 8, totalMonths: 32 });
    expect(thesis.event).not.toBeNull();
    roots.push(thesis.event!);
    const scholarship = createScholarshipEvent(state, roll).choices[0]!.effects.enqueueEvents![0]!;
    roots.push(...resolveScholarshipApplication(state, scholarship.choices[0]!.effects.fixedEventResolution!, roll).enqueueEvents!);
    const teachersDay = createTeachersDayEvent(state, roll).choices[0]!.effects.enqueueEvents![0]!;
    for (const choice of teachersDay.choices) {
      if (choice.effects.fixedEventResolution) {
        roots.push(...resolveTeachersDayFixedEvent(state, choice.effects.fixedEventResolution, roll).enqueueEvents ?? []);
      }
    }
    const options = createAdvancedConferenceActivityOptions({
      research: 12, social: 12, relationshipState: state.relationshipState,
      conferenceCareerState: state.conferenceCareerState, internshipState: state.internshipState,
      conferenceEncounterState: {
        ...state.conferenceEncounterState,
        bigBull: { id: "render-mentor", name: "林老师", level: 1, cooperationCount: 2 },
        scholars: {
          beautiful: { ...createConferenceScholarContact("beautiful"), encounterCount: 2 },
          smart: { ...createConferenceScholarContact("smart"), encounterCount: 2 },
        },
      },
    });
    expect(options).toHaveLength(2);
    roots.push(...options.map((option) => createConferenceActivityResult({
      id: "render-audit-conference", conferenceName: "测试会议", conferenceYear: 2026,
      city: "北京", country: "中国", paperCount: 2, grade: "A",
      paperPresentations: [
        { id: "oral-paper", title: "用于核对真实结果渲染的长论文标题", acceptType: "Oral", citationPromotionMultiplier: 1.5 },
        { id: "poster-paper", title: "Another long paper title for the same conference", acceptType: "Poster", citationPromotionMultiplier: 1 },
      ],
    }, option, "")));
    roots.push(...buildConferenceDecisionEventsForAcceptedPapers([
      { id: "oral-paper", title: "用于核对真实结果渲染的长论文标题", target: "A", submittedMonth: 3, submittedYear: 1, acceptType: "Oral" },
      { id: "poster-paper", title: "Another long paper title for the same conference", target: "A", submittedMonth: 3, submittedYear: 1, acceptType: "Poster" },
    ], { ...state, research: attribute, social: attribute, favor: attribute }, roll));

    const visited = new Set<PendingEvent>();
    const summaries: string[] = [];
    const inspect = (event: PendingEvent): void => {
      if (visited.has(event)) return;
      visited.add(event);
      if ((event.stage === "result" || event.stage === "act3") && event.description.includes("机制结算")) {
        const queued = createEventQueueItem(event, 1);
        const html = renderApp({ ...state, eventQueue: [queued] }, undefined, { isEventContentOpen: true, activeEventId: event.id });
        const rows = html.match(/<div class="event-settlement-row[^>]*>[\s\S]*?<\/div>/gu) ?? [];
        expect(rows.length, event.id).toBeGreaterThan(0);
        for (const row of rows) {
          expect(row.replace(/<span class="event-settlement-label">[^<]*<\/span>/gu, "")
            .replace(/<span class="(?:event-settlement-effect [^"]+|event-settlement-item)"[^>]*>[^<]*<\/span>/gu, "")
            .replace(/<[^>]*>/gu, "").trim(), event.id).toBe("");
          for (const item of row.matchAll(/<span class="event-settlement-item has-effects"[^>]*>([\s\S]*?)<\/span><\/span>/gu)) {
            expect(item[1], event.id).toMatch(/^<span class="event-settlement-effect [^"]+"[^>]*>[^<]+$/u);
          }
        }
        summaries.push(rows.join(""));
      }
      for (const choice of event.choices) {
        for (const next of choice.effects.enqueueEvents ?? []) inspect(next);
      }
    };
    roots.forEach(inspect);
    expect(summaries.length).toBeGreaterThan(50);
    const rendered = summaries.join("\n");
    expect(rendered).toMatch(/>[^<]*永久[^<]*<\/span>/u);
    expect(rendered).toMatch(/>[^<]*idea[^<]*（\d+→\d+）<\/span>/u);
    expect(rendered).toMatch(/>[^<]*实验[^<]*（\d+→\d+）<\/span>/u);
    expect(rendered).toMatch(/>(?:盲审通过|盲审未通过|未能送审)<\/span>/u);
    expect(rendered).toMatch(/>评奖科研分[^<]*(?:≥|&lt;)[^<]*<\/span>/u);
    expect(rendered).toMatch(/>科研分[^<]*(?:≥|&lt;)[^<]*<\/span>/u);
    expect(rendered).toContain(">论文1：Oral 展示完成，会后引用倍率 ×1.50</span>");
    expect(rendered).toContain(">论文2：Poster 展示完成</span>");
    expect(rendered).toContain(">联培邀约</span>");
    expect(rendered).toContain(">会后有约</span>");
    if (attribute === 20) expect(rendered).toMatch(/>[^<]*\+0（抵抗0\.6；上限）<\/span>/u);
  });

  it.each([
    { settlement: "科研 < 6｜导师好感 -1", condition: "科研 &lt; 6", effect: "导师好感 -1" },
    { settlement: "条件：评奖科研分 9 ≥ 分数线 8｜结果：金币 +10", condition: "评奖科研分 9 ≥ 分数线 8", effect: "金币 +10" },
    { settlement: "条件：评奖科研分 7 < 分数线 8｜结果：SAN -2", condition: "评奖科研分 7 &lt; 分数线 8", effect: "SAN -2" },
    { settlement: "条件：科研分 4 ≥ 3｜结果：转为博士", condition: "科研分 4 ≥ 3", effect: "转为博士" },
    { settlement: "条件：科研分 2 < 3｜结果：SAN -1", condition: "科研分 2 &lt; 3", effect: "SAN -1" },
    { settlement: "条件：导师好感 ≥ 6；分享想法（50%）｜结果：下次想 idea +3", condition: "导师好感 ≥ 6", effect: "下次想 idea +3" },
    { settlement: "条件：羽毛球实力 60 < 100｜结果：生病概率 -10%", condition: "羽毛球实力 60 &lt; 100", effect: "生病概率 -10%" },
  ])("keeps $condition separate from effect $effect", ({ settlement, condition, effect }) => {
    const state = {
      ...dispatchAction(createInitialState(), "start-game", { roleId: "normal" }),
      eventQueue: [createEventQueueItem({
        id: "numeric-condition",
        title: "事件结算",
        description: `事情有了结果。\n\n机制结算\n${settlement}`,
        source: "random",
        blocking: true,
        deadlineMonths: 0,
        chainId: "numeric-condition",
        stage: "result",
        choices: [],
      }, 1)],
    };
    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "numeric-condition",
    });
    const summaryStart = html.indexOf('<div class="event-settlement-summary">');
    const summary = html.slice(summaryStart, html.indexOf('</section>', summaryStart));
    const conditionIndex = summary.indexOf(condition);
    const effectIndex = summary.indexOf(effect);
    expect(conditionIndex).toBeGreaterThanOrEqual(0);
    expect(effectIndex).toBeGreaterThan(conditionIndex);
    const conditionRow = summary.split('class="event-settlement-row is-condition"')[1]?.split('</div>')[0] ?? "";
    expect([...conditionRow.matchAll(/<span class="(?:event-settlement-effect [^"]+|event-settlement-item)"[^>]*>([^<]*)<\/span>/gu)]
      .map((match) => match[1])).toContain(condition);
    expect(summary).not.toContain("条件：");
    expect(summary).not.toContain("结果：");
  });

  it("shows no effect when a resolved condition has no numerical result", () => {
    let state = dispatchAction(createInitialState(), "start-game", { roleId: "normal" });
    state = {
      ...state,
      eventQueue: [createEventQueueItem({
        id: "no-op-result",
        title: "组会汇报 ➜ 你的选择 ➜ 摸鱼划水",
        description: "导师临时没有到场。\n\n机制结算\n导师缺席｜无事发生。",
        source: "random",
        blocking: true,
        deadlineMonths: 0,
        chainId: "random-6",
        stage: "result",
        choices: [],
      }, 1)],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "no-op-result",
    });
    expect(html).toContain('<span class="event-settlement-item">导师缺席</span>');
    expect(html).toContain('<span class="event-settlement-item">无事发生</span>');
    expect(html).toContain('<span class="event-settlement-label">结果</span>');
  });

  it.each(["无事发生。", "结果：无变化。", "没有额外数值变化。", "社交 未变化。"])("shows an explicit result for %s", (settlement) => {
    let state = dispatchAction(createInitialState(), "start-game", { roleId: "normal" });
    state = {
      ...state,
      eventQueue: [createEventQueueItem({
        id: "pure-no-op-result",
        title: "同门合作 ➜ 你的选择 ➜ 拒绝合作",
        description: `这次没有继续合作。\n\n机制结算\n${settlement}`,
        source: "random",
        blocking: true,
        deadlineMonths: 0,
        chainId: "random-10",
        stage: "result",
        choices: [],
      }, 1)],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "pure-no-op-result",
    });
    expect(html).toContain('<span class="event-settlement-label">结果</span>');
    expect(html).toContain('<span class="event-settlement-item">无事发生</span>');
    expect(html).not.toContain('<span class="event-settlement-label">条件</span>');
  });

  it("renders event emphasis, emoji, and standalone dividers", () => {
    let state = dispatchAction(createInitialState(), "start-game", { roleId: "normal" });
    state = {
      ...state,
      eventQueue: [createEventQueueItem({
        id: "formatted-event-description",
        title: "排版展示",
        description: "组里准备添置 **💻 GPU 服务器**。\n\n---\n\n你更支持哪一种？",
        source: "fixed",
        blocking: true,
        deadlineMonths: 0,
        chainId: "formatted-event-description",
        stage: "act1",
        choices: [],
      }, 1)],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "formatted-event-description",
    });

    expect(html).toContain("<strong>💻 GPU 服务器</strong>");
    expect(html).toContain('<hr class="event-description-divider" role="separator">');
    expect(html).not.toContain("**");
  });

  it("combines separate settlement paragraphs into the same summary", () => {
    let state = dispatchAction(createInitialState(), "start-game", { roleId: "normal" });
    state = {
      ...state,
      eventQueue: [createEventQueueItem({
        id: "paragraph-settlement-event",
        title: "结算展示",
        description: [
          "你确认了新的安排。",
          "机制结算",
          "科研上限 +5",
          "导师科研积累 +2",
        ].join("\n\n"),
        source: "fixed",
        blocking: true,
        deadlineMonths: 0,
        chainId: "paragraph-settlement-event",
        stage: "result",
        choices: [],
      }, 1)],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "paragraph-settlement-event",
    });
    const summary = html.match(/<div class="event-settlement-summary">([\s\S]*?)<\/div>/)?.[1] ?? "";

    expect(html).not.toContain("机制结算");
    expect(html.match(/class="event-settlement-summary"/g)).toHaveLength(1);
    expect(summary).toContain("科研上限 +5");
    expect(summary).toContain("导师科研积累 +2");
  });

  it("names the three pre-enrollment scenes consistently", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    state = dispatchAction(state, "resolve-event", {
      eventId: state.eventQueue[0]?.id,
      eventChoiceId: state.eventQueue[0]?.choices[0]?.id,
    });
    state = dispatchAction(state, "resolve-event", {
      eventId: state.eventQueue[0]?.id,
      eventChoiceId: state.eventQueue[0]?.choices.find((choice) => (
        choice.effects.fixedEventResolution?.kind === "advisor-confirm"
      ))?.id,
    });

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: state.eventQueue[0]?.id ?? null,
    });
    const pendingEventList = html.match(/id="pending-event-list">([\s\S]*?)<\/div>\s*<\/div>/)?.[1] ?? "";
    const todoPreview = html.match(/id="new-todo-preview">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/)?.[1] ?? "";

    expect(html).toContain(">读研之始</button>");
    expect(html).toContain(">导师信息</button>");
    expect(html).toContain(">正式录取</button>");
    expect(pendingEventList).toContain('<span class="event-title">读研之始</span>');
    expect(pendingEventList).not.toContain("event-type-badge");
    expect(pendingEventList).not.toContain("➜");
    expect(todoPreview).not.toContain('<strong class="todo-title">读研之始</strong>');
    expect(todoPreview).not.toContain("➜");
    expect(html).not.toContain("data-ui-event-history-nav");
  });

  it("preserves authored emoji positions without adding a generic opening or result icon", () => {
    const started = dispatchAction(dispatchAction(createInitialState(), "select-role", { roleId: "normal" }), "start-game", { roleId: "normal" });
    const render = (title: string, stage: "act1" | "result") => {
      const event = createEventQueueItem({
        id: `emoji-${stage}`, title, description: "你收起报告。📄 接着和同行聊起方法。\n\n讨论结束，互留了联系方式。🤝", source: "random", blocking: true,
        deadlineMonths: 0, chainId: `emoji-${stage}`, stage,
        choices: [{ id: `emoji-${stage}-ok`, label: "确定", outcome: "", effects: {} }],
      }, 1);
      return renderApp({ ...started, eventQueue: [event] }, createDefaultAccountProfile(), { isEventContentOpen: true, activeEventId: event.id });
    };
    const opening = render("年会活动", "act1");
    expect(opening).toContain('<p class="event-description-story">你收起报告。📄 接着和同行聊起方法。</p>');
    expect(opening).toContain('<p class="event-description-story">讨论结束，互留了联系方式。🤝</p>');
    for (const html of [opening, render("署名风波 ➜ 如何抉择 ➜ 据理力争", "result")]) {
      const body = html.match(/id="event-content-body">([\s\S]*?)<\/div>/)?.[1] ?? "";
      expect(body).not.toContain("✅");
      expect(body).not.toContain("🏟️");
      expect(body).not.toContain("event-description-emoji");
    }
  });

  it("renders all three Teacher's Day scenes in current and historical views", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    state = {
      ...state,
      eventQueue: [createEventQueueItem(createTeachersDayEvent(state), 1)],
      eventHistory: [],
    };

    state = dispatchAction(state, "resolve-event", {
      eventId: state.eventQueue[0]?.id,
      eventChoiceId: state.eventQueue[0]?.choices[0]?.id,
    });
    state = dispatchAction(state, "resolve-event", {
      eventId: state.eventQueue[0]?.id,
      eventChoiceId: state.eventQueue[0]?.choices.find((choice) => choice.id.includes("teachers-day-gift"))?.id,
    });

    const currentHtml = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: state.eventQueue[0]?.id ?? null,
    });
    expect(currentHtml).toContain(">教师节</button>");
    expect(currentHtml).toContain(">你的选择</button>");
    expect(currentHtml).toContain(">礼物送达</button>");
    const currentStory = currentHtml.match(/class="event-description-story">([\s\S]*?)<\/p>/g)?.join("") ?? "";
    expect(currentStory).toMatch(/\p{Extended_Pictographic}/u);

    state = dispatchAction(state, "resolve-event", {
      eventId: state.eventQueue[0]?.id,
      eventChoiceId: state.eventQueue[0]?.choices[0]?.id,
    });
    const completedEvent = state.eventHistory.find((event) => event.chainId === "teachers-day");
    const historyHtml = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventHistoryId: completedEvent?.id ?? null,
    });
    expect(completedEvent?.stages).toHaveLength(3);
    expect(historyHtml).toContain(">教师节</button>");
    expect(historyHtml).toContain(">你的选择</button>");
    expect(historyHtml).toContain(">礼物送达</button>");
  });

  it("renders single-choice history as disabled with its selected check", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    state = {
      ...state,
      eventQueue: [createEventQueueItem({
        id: "single-current",
        title: "Current",
        description: "Current stage.",
        source: "fixed",
        blocking: true,
        deadlineMonths: 0,
        chainId: "single-chain",
        stage: "act2",
        choices: [{ id: "continue", label: "Continue", outcome: "Continue.", effects: {} }],
        history: [{
          title: "Previous",
          description: "Previous stage.",
          choices: [{ id: "next", label: "Next", outcome: "Next." }],
          selectedChoiceId: "next",
        }],
      }, 1)],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "single-current",
      activeEventHistoryIndex: 0,
    });
    const historyButtons = html.match(/<div class="event-content-buttons" id="event-content-buttons"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";

    expect(historyButtons).toMatch(/\sdisabled\s/);
    expect(historyButtons).toContain("is-selected");
    expect(historyButtons).not.toContain('data-action="resolve-event"');
    expect(historyButtons).toContain('aria-disabled="true"');
    expect(historyButtons).toContain('aria-label="已选择"');
  });

  it("keeps the close button available for result-stage events", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    state = {
      ...state,
      eventQueue: [createEventQueueItem({
        id: "result-event",
        title: "Result Event",
        description: "Result stage.",
        source: "fixed",
        blocking: true,
        deadlineMonths: 0,
        chainId: "result-chain",
        stage: "result",
        choices: [{ id: "confirm", label: "Confirm", outcome: "Done.", effects: {} }],
      }, 1)],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "result-event",
    });

    expect(html).toContain('data-ui-close-event-content aria-label="关闭事件详情">×</button>');
    expect(html).not.toContain('data-ui-close-event-content aria-label="关闭事件详情" hidden');
  });

  it("keeps pending events in the right rail and completed events in the central log", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    state = dispatchAction(state, "resolve-event", {
      eventId: state.eventQueue[0]?.id,
      eventChoiceId: state.eventQueue[0]?.choices[0]?.id,
    });
    state = dispatchAction(state, "resolve-event", {
      eventId: state.eventQueue[0]?.id,
      eventChoiceId: state.eventQueue[0]?.choices.find((choice) => (
        choice.effects.fixedEventResolution?.kind === "advisor-confirm"
      ))?.id,
    });
    state = dispatchAction(state, "resolve-event", {
      eventId: state.eventQueue[0]?.id,
      eventChoiceId: state.eventQueue[0]?.choices[0]?.id,
    });

    const completedEvent = state.eventHistory[0];
    expect(completedEvent?.stages).toHaveLength(3);

    const listHtml = renderApp(state, createDefaultAccountProfile());
    expect(listHtml).toContain('id="pending-event-list"');
    expect(listHtml).toContain("教师节");
    expect(listHtml).toContain(`data-ui-open-event-history-id="${state.log.find((entry) => entry.eventHistoryId === completedEvent?.id)?.eventHistoryId}"`);
    expect(listHtml).not.toContain('data-ui-event-list-tab=');
    expect(listHtml).not.toContain("前往科研");
    expect(listHtml).not.toContain("前往人际");
    expect(listHtml).not.toMatch(/<button[^>]*>进入下一月<\/button>/);
    expect(listHtml).not.toContain('id="new-right-log-panel"');

    const historyHtml = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventHistoryId: completedEvent?.id ?? null,
    });
    const historyButtons = historyHtml.match(/<div class="event-content-buttons" id="event-content-buttons"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";
    expect(historyHtml).toContain(">读研之始</button>");
    expect(historyHtml).toContain(">导师信息</button>");
    expect(historyHtml).toContain(">正式录取</button>");
    expect(historyButtons).toContain('disabled aria-disabled="true"');
    expect(historyButtons).not.toContain('data-action="resolve-event"');
    expect(historyButtons).toContain('aria-label="已选择"');
  });

  it("paginates pending events instead of scrolling the right rail", () => {
    const base = createAdmittedTestState();
    const eventQueue = Array.from({ length: 7 }, (_, index) => createEventQueueItem({
      id: `pending-page-${index + 1}`,
      title: `待办事件${index + 1}`,
      description: "分页测试",
      source: "random" as const,
      blocking: true,
      deadlineMonths: 0,
      chainId: `pending-page-${index + 1}`,
      stage: "act1" as const,
      choices: [{ id: "confirm", label: "确认", outcome: "完成", effects: {} }],
    }, 1));
    const state = { ...base, eventQueue };

    const firstPage = renderApp(state, createDefaultAccountProfile(), { activePendingPage: 0 });
    const secondPage = renderApp(state, createDefaultAccountProfile(), { activePendingPage: 1 });
    const firstPending = firstPage.match(/class="new-calendar-section new-pending-event-section"([\s\S]*?)<\/aside>/)?.[1] ?? "";
    const secondPending = secondPage.match(/class="new-calendar-section new-pending-event-section"([\s\S]*?)<\/aside>/)?.[1] ?? "";

    expect(firstPending).toContain('data-pending-page-index="0"');
    expect(firstPending).toContain('data-pending-page-count="2"');
    expect(firstPending).toContain('class="pagination-count" aria-live="polite" aria-atomic="true">1/2</span>');
    expect(firstPending).toContain("待办事件1");
    expect(firstPending).toContain("待办事件6");
    expect(firstPending).not.toContain("待办事件7");
    expect(firstPending).toMatch(/id="pending-nav-prev"[^>]*disabled/);
    expect(firstPending).not.toMatch(/id="pending-nav-next"[^>]*disabled/);
    expect(secondPending).toContain('data-pending-page-index="1"');
    expect(secondPending).toContain('class="pagination-count" aria-live="polite" aria-atomic="true">2/2</span>');
    expect(secondPending).toContain("待办事件7");
    expect(secondPending).not.toContain("待办事件1");
    expect(secondPending).not.toMatch(/id="pending-nav-prev"[^>]*disabled/);
    expect(secondPending).toMatch(/id="pending-nav-next"[^>]*disabled/);
  });

  it("renders the selected role's talent tree without legacy active-effect cards", () => {
    const state = createEnrolledTestState();

    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).toContain('data-ui-talent-tab="character"');
    expect(html).toContain('data-ui-talent-tab="relation"');
    expect(html).toContain('data-ui-talent-tab="equip"');
    expect(html).toContain('data-talent-panel-tab="character"');
    expect(html).toContain('class="lobby-talent-tree is-designed-tree is-normal-tree"');
    expect(html).toContain('data-talent-id="first-month-drive"');
    expect(html).toContain('data-current-level="0"');
    expect(html).not.toContain('data-ui-talent-upgrade=');
    expect(html).not.toContain('data-talent-item-id="character-role"');
    expect(html).not.toContain('data-talent-item-id="character-awaken"');
    expect(html).not.toContain('data-talent-item-id="character-hidden-awaken"');
    expect(html).not.toContain('data-talent-item-id="strong-body"');
    expect(html).not.toContain('data-talent-item-id="ai-collaboration"');
  });

  it("renders relation and equip talent tabs from play ui state", () => {
    let state = createAdmittedTestState();
    state = dispatchAction(state, "next-month");

    const junior = createCustomFellowProgressProfile({
      type: "junior",
      gender: "male",
      startTotalMonths: state.totalMonths,
      name: "测试师弟",
      research: 4,
      affinity: 3,
    });

    state = {
      ...state,
      relationshipState: {
        ...state.relationshipState,
        occupiedSlots: 3,
        advisorCount: 1,
        juniorCount: 1,
        loverCount: 1,
      },
      fellowProgressState: [{ ...junior, id: "junior-talent-test", taskProgress: 18 }],
      conferenceEncounterState: {
        ...state.conferenceEncounterState,
        metBigBullCoop: true,
        bigBullCooperation: true,
        bigBullDeepCount: 2,
        beautifulCount: 1,
        smartCount: 2,
      },
      conferenceCareerState: {
        ...state.conferenceCareerState,
        enterpriseCount: 3,
      },
      internshipState: {
        ...state.internshipState,
        active: true,
        remainingMonths: 4,
        experimentMultiplier: 1.25,
      },
      internshipCount: 1,
      loverState: {
        ...state.loverState,
        active: true,
        type: "smart",
      },
      loverProgressState: {
        ...state.loverProgressState,
        active: true,
        research: 5,
        intimacy: 12,
        completedTaskCount: 2,
      },
      researchCapacityState: {
        ...state.researchCapacityState,
        jointTrainingCitationCapBonus: 4,
      },
      shopState: {
        ...state.shopState,
        chairOwned: true,
        chairUpgrade: "advanced",
        chairSanRecovered: 7,
        keyboardOwned: true,
        monitorOwned: true,
        bikeOwned: true,
        bikeLevel: 1,
        ebikeOwned: true,
        bikeSanSpent: 12,
        bikeSanCapGains: 2,
        gpuLevel: 2,
      },
      coffeeState: {
        ...state.coffeeState,
        machineOwned: true,
        machineUpgrade: "advanced",
        machineTrackedCoffeeCount: 24,
      },
      eventSupport: {
        ...state.eventSupport,
        hasParasol: true,
        hasDownJacket: true,
        hasBadmintonRacket: true,
      },
      eventCounters: {
        ...state.eventCounters,
        meetingCount: 8,
      },
    };

    const relationHtml = renderApp(state, createDefaultAccountProfile(), { activeTalentTab: "relation" });
    expect(relationHtml).toContain('data-talent-panel-tab="relation"');
    expect(relationHtml).toContain('data-talent-item-id="advisor"');
    expect(relationHtml).not.toContain('data-talent-item-id="fellow-junior-talent-test"');
    expect(relationHtml).toContain('data-talent-item-id="joint-training"');
    expect(getTalentCardHtml(relationHtml, "joint-training")).toContain("会场合作获邀");
    expect(getTalentCardHtml(relationHtml, "advisor")).toContain("导师晋升");
    const advisorTalent = getTalentCardHtml(relationHtml, "advisor");
    expect(advisorTalent).toContain('<span>横向经费</span>');
    expect(advisorTalent).toContain('劳务费</span>');
    expect(advisorTalent).not.toMatch(/硕士工资|博士工资/);
    const rewardRows = [
      ["讲师", "—", "30", 50, 2.5], ["副教授", "青基", "30", 60, 3], ["四级教授", "面上", "60", 70, 3.5],
      ["三级教授", "优青", "150", 80, 4], ["二级教授", "杰青", "300", 90, 4.5], ["一级教授", "院士", "600", 100, 5],
    ];
    for (let startIndex = 0; startIndex < 6; startIndex += 1) {
      const page = getTalentCardHtml(renderApp(state, createDefaultAccountProfile(), {
        activeTalentTab: "relation", advisorSalaryStartIndex: startIndex,
      }), "advisor");
      const [rank, condition, funding, horizontal, labor] = rewardRows[startIndex]!;
      expect(page).not.toContain("周期");
      if (startIndex === 0) expect(page).toContain("初始职称");
      if (startIndex > 0) expect(page).toContain(`科研积累${[25, 50, 150, 400, 1000][startIndex - 1]}可晋升`);
      for (const [label, value] of [["职称", rank], ["条件", condition], [startIndex === 0 ? "启动经费" : "基金经费", funding], ["横向经费", horizontal]] as const) {
        expect(page).toContain(`<span>${label}</span>`);
        expect(page).toContain(`<strong>${value}</strong>`);
      }
      expect(page).toContain('劳务费</span>');
      expect(page).toContain(`<strong>${labor}金</strong>`);
      expect(page).toContain("横向结项经费的5%，你和在组同学各领一份");
      expect(page).not.toMatch(/硕士工资|博士工资/);
    }
    expect(getTalentCardHtml(relationHtml, "advisor")).not.toContain("具体天赋效果待定");
    expect(relationHtml).not.toMatch(/导师科研资源|导师资源提升|导师任务循环/);
    expect(relationHtml).toContain('data-talent-item-id="internship"');
    expect(relationHtml).not.toContain('data-talent-item-id="lab-talent"');
    expect(relationHtml).not.toContain("实验室互帮互助");
    expect(relationHtml).toContain('data-talent-item-id="lab-mutual-growth"');
    expect(relationHtml).not.toContain('data-talent-item-id="fellow-publication-growth"');
    const inheritance = getTalentCardHtml(relationHtml, "lab-mutual-growth");
    expect(inheritance).toContain("每学年末科研+⌊n/2⌋，n为科研更高人数");
    expect(inheritance).toContain("含导师、不含恋人；详见人际提示");
    expect(inheritance).not.toContain('data-relationship-tooltip data-tooltip="n为科研高于自己的实验室成员人数"');
    expect(inheritance).toContain('data-ui-lab-inheritance-page="1"');
    expect(inheritance).toContain("你的当前奖励");
    expect(inheritance).toContain("当前同学累计");
    expect(inheritance).toContain("当前同学每学年科研成长的累计值");
    const talentHelp = getHelpText({ activePlayTab: "talent", activeTalentTab: "relation" });
    expect(talentHelp).toContain("目前在组同学的年度实际提升");
    expect(talentHelp).toContain("属性抵抗与年度成长规则见人际提示");
    const inheritanceHelp = getHelpText({ activePlayTab: "relationship" });
    expect(inheritanceHelp).not.toContain("日志记录群体结算；卡片记录个人变化");
    expect(inheritanceHelp).toContain("玩家只获传承，受自身科研上限限制");
    expect(inheritanceHelp).toContain("同学另有自然成长+2，与传承合并后逐点抵抗，上限20");
    expect(inheritance).not.toMatch(/发表积累|累计一作|每学年9月/);
    const socialInheritance = getTalentCardHtml(renderApp(state, createDefaultAccountProfile(), {
      activeTalentTab: "relation", labInheritancePage: 1,
    }), "lab-mutual-growth");
    expect(socialInheritance).toContain("同学默契原始");
    expect(socialInheritance).toContain("你的社交原始");
    expect(socialInheritance).toContain("你的社交+⌊同学人数/2⌋；均抵抗");
    expect(socialInheritance).toContain('data-ui-lab-inheritance-page="0"');
    expect(relationHtml).toContain('data-talent-item-id="lover"');

    const equipHtml = renderApp(state, createDefaultAccountProfile(), { activeTalentTab: "equip" });
    expect(equipHtml).toContain('data-talent-panel-tab="equip"');
    expect(equipHtml).toContain('data-talent-item-id="full-gear"');
    expect(equipHtml).toContain('data-talent-item-id="perfect-workstation"');
    expect(equipHtml).toContain('data-talent-item-id="ai-collaboration"');
    const fullGearCard = getTalentCardHtml(equipHtml, "full-gear");
    const inactiveAiCard = getTalentCardHtml(equipHtml, "ai-collaboration");
    expect(fullGearCard).toContain("激活后小电驴效果改为春夏秋冬 SAN +1");
    expect(fullGearCard.match(/class="talent-item-metric(?:"| )/g) ?? []).toHaveLength(3);
    for (const itemName of ["小电驴", "遮阳伞", "羽绒服"]) {
      expect(fullGearCard).toMatch(new RegExp(`<span>${itemName}</span>\\s*<strong>✅</strong>`));
    }
    const perfectWorkstationCard = getTalentCardHtml(equipHtml, "perfect-workstation");
    expect(perfectWorkstationCard).toContain("idea、实验、论文永久+2分");
    expect(perfectWorkstationCard.match(/class="talent-item-metric"/g) ?? []).toHaveLength(4);
    expect(inactiveAiCard).toContain("激活后可额外进行 1 次科研操作，额外操作不消耗行动点，但 SAN 消耗 +2");
    expect(inactiveAiCard).toContain('class="talent-item-tag is-inactive">未激活</span>');
    expect(inactiveAiCard.match(/class="talent-item-metric(?:"| )/g) ?? []).toHaveLength(1);
    expect(inactiveAiCard).toMatch(/<span>GPT \/ Claude<\/span>\s*<strong>—<\/strong>/);
    expect(inactiveAiCard).toContain('aria-label="AI数量 0/3"');
    expect(inactiveAiCard).not.toContain("条件：");
    expect(inactiveAiCard).not.toContain("当前已启用");
    expect(equipHtml).toContain('data-talent-item-id="chair"');
    expect(equipHtml).toContain("累计回复 SAN");
    expect(equipHtml).toContain("+7");
    expect(equipHtml).not.toContain('data-talent-item-id="monitor"');
    expect(equipHtml).not.toContain('data-talent-item-id="keyboard"');
    expect(equipHtml).not.toContain('<strong class="talent-item-title">2K 显示器</strong>');
    expect(equipHtml).not.toContain('<strong class="talent-item-title">机械键盘</strong>');
    expect(equipHtml).toContain('data-talent-item-id="bike"');
    expect(equipHtml).toContain("累计消耗 SAN");
    expect(equipHtml).toContain("SAN 上限成长");
    expect(equipHtml).toContain("+2/+3");
    expect(equipHtml).toContain('data-talent-item-id="coffee-machine"');
    expect(equipHtml).toContain("累计生产");
    expect(equipHtml).toContain("24 杯");
    expect(equipHtml).toContain("效果提升");
    expect(equipHtml).toContain("24/40 杯");
    expect(equipHtml).toContain('data-talent-item-id="gpu"');
    expect(equipHtml).toContain("RTX 2080 Ti");
    expect(equipHtml).not.toContain('data-talent-item-id="game-controller"');
    expect(equipHtml).not.toContain('data-talent-item-id="parasol"');
    expect(equipHtml).not.toContain('data-talent-item-id="down-jacket"');
    expect(equipHtml).not.toContain('data-talent-item-id="badminton-racket"');

    const collaborationState = {
      ...state,
      aiShopState: {
        subscriptions: {
          ...state.aiShopState.subscriptions,
          gpt: {
            ...state.aiShopState.subscriptions.gpt,
            active: true,
            modelId: getAiModelForTotalMonths(state.totalMonths, "gpt").id,
          },
          deepseek: {
            ...state.aiShopState.subscriptions.deepseek,
            active: true,
            modelId: getAiModelForTotalMonths(state.totalMonths, "deepseek").id,
          },
          doubao: {
            ...state.aiShopState.subscriptions.doubao,
            active: true,
            modelId: getAiModelForTotalMonths(state.totalMonths, "doubao").id,
          },
        },
      },
    };
    const activeEquipHtml = renderApp(collaborationState, createDefaultAccountProfile(), { activeTalentTab: "equip" });
    const activeAiCard = getTalentCardHtml(activeEquipHtml, "ai-collaboration");
    expect(activeAiCard).toContain('class="talent-item-tag is-active">已激活</span>');
    expect(activeAiCard).toMatch(/<span>GPT \/ Claude<\/span>\s*<strong>✅<\/strong>/);
    expect(activeAiCard).toContain('aria-label="AI数量 3/3"');
  });

  it("merges pending events and future previews into one paginated agenda", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });

    const reviewingPaper = {
      ...createDraftPaper(state.totalMonths, 0),
      status: "reviewing" as const,
      target: "C" as const,
      reviewMonthsLeft: 2,
      submittedIdea: 4,
      submittedExperiment: 4,
      submittedWriting: 4,
      submittedMonth: state.month,
      submittedYear: state.year,
    };
    state = {
      ...state,
      papers: [reviewingPaper],
      eventQueue: [createEventQueueItem({
        id: "before-grad-school-qualification",
        title: "读研之始",
        description: "学院确认了推免资格。",
        source: "fixed",
        blocking: true,
        deadlineMonths: 0,
        chainId: "before-grad-school",
        stage: "act1",
        choices: [{ id: "before-grad-school-open-advisor-info", label: "联系导师", outcome: "进入下一步。", effects: {} }],
      }, 1)],
    };

    const html = renderApp(state, createDefaultAccountProfile());
    expect(html).toContain("new-pending-event-section");
    expect(html).not.toContain("事件预告");
    expect(html).toContain("教师节");
    expect(html).toContain("1月后");
    expect(html).toContain('data-ui-open-event-id="before-grad-school-qualification"');
    expect(html).toContain('data-pending-page-index="0"');
    expect(html).toContain('data-pending-page-count="1"');
  });

  it("fits six future events on one agenda page", () => {
    const state = {
      ...createEnrolledTestState(),
      degree: "phd" as const,
      phdStartYear: 4,
      year: 3,
      month: 8,
      totalMonths: 32,
      maxMonths: 70,
      eventQueue: [],
    };
    const firstPage = renderApp(state, createDefaultAccountProfile(), { activePendingPage: 0 });
    const secondPage = renderApp(state, createDefaultAccountProfile(), { activePendingPage: 1 });

    expect(firstPage).toContain('data-pending-page-index="0"');
    expect(firstPage).toContain('data-pending-page-count="1"');
    expect(firstPage).toMatch(/id="pending-nav-prev"[^>]*disabled/);
    expect(firstPage).toMatch(/id="pending-nav-next"[^>]*disabled/);
    expect((firstPage.match(/class="todo-item todo-preview-item/g) ?? [])).toHaveLength(6);
    expect(firstPage).toContain("年会");
    expect(firstPage).toContain("指导新生");

    expect(secondPage).toContain('data-pending-page-index="0"');
    expect(secondPage).toMatch(/id="pending-nav-prev"[^>]*disabled/);
    expect(secondPage).toMatch(/id="pending-nav-next"[^>]*disabled/);
    expect(secondPage).toContain("国奖评选");
  });

  it("previews venue-specific reviews and only confirmed future conference activities", () => {
    const state = createEnrolledTestState();
    state.month = 6;
    state.totalMonths = 6;
    state.eventQueue = [];
    const reviewing = {
      ...createDraftPaper(3, 0), status: "reviewing" as const, target: "A" as const,
      submittedMonth: 3, submittedYear: 1, reviewMonthsLeft: 2,
    };
    const accepted = attachPaperPublication({
      ...reviewing, id: "accepted-one", status: "published", reviewMonthsLeft: 0,
      acceptedTotalMonths: 6, conferenceAvailableAtTotalMonths: 9, conferenceHandled: false,
    }, 1);
    state.papers = [reviewing, { ...reviewing, id: "reviewing-two" }];
    state.externalPublications = [
      accepted, { ...accepted, id: "accepted-two" },
      { ...accepted, id: "handled", conferenceHandled: true },
      { ...accepted, id: "coauthored", nonFirstAuthor: true },
    ];
    expect(buildFutureTodoPreviewItems(state).some((item) => /活动|安排/.test(item.title))).toBe(false);
    const attendance = buildConferenceDecisionEventsForAcceptedPapers([
      { ...accepted, target: "A", submittedMonth: 3, submittedYear: 1, availableAtTotalMonths: 9 },
      { ...accepted, id: "accepted-two", target: "A", submittedMonth: 3, submittedYear: 1, availableAtTotalMonths: 9 },
    ], { ...state, research: state.player.research, social: state.player.social, favor: state.player.favor }, () => 0)[0]!;
    state.conferenceAttendancePlans = [{ context: attendance.conferencePreview!.context, mode: "self", rolls: [0] }];
    const before = structuredClone(state);
    const venue = getConferenceInfo(3, "A", 1).name;
    const previews = buildFutureTodoPreviewItems(state);
    expect(previews.filter((item) => item.title === `${venue}结果`)).toEqual([
      expect.objectContaining({ monthsLater: 2, timeText: "2月后 发生" }),
      expect.objectContaining({ monthsLater: 2, timeText: "2月后 发生" }),
    ]);
    expect(previews.filter((item) => item.title === `${venue}活动`)).toEqual([
      expect.objectContaining({ monthsLater: 3, timeText: "3月后 发生" }),
    ]);
    expect(previews.map((item) => item.title)).not.toContain("论文结果");
    expect(previews.map((item) => item.title)).not.toContain("论文参会");
    expect(buildFutureTodoPreviewItems({ ...state, month: 9, totalMonths: 9 })
      .some((item) => item.title === `${venue}活动`)).toBe(false);
    expect(state).toEqual(before);
  });

  it("renders the shared next-month settlement preview", () => {
    let state = createAdmittedTestState();
    state = {
      ...state,
      year: 1,
      month: 1,
      totalMonths: 1,
      player: { ...state.player, san: 10 },
      buffs: [{
        id: "monthly-stipend-preview",
        name: "临时补贴",
        source: "测试事件",
        timing: "monthly",
        remainingMonths: 2,
        monthlyStats: { money: 3 },
      }],
    };
    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).toContain('data-effect-id="next-month-money"');
    expect(html).toContain('data-effect-id="next-month-san"');
    expect(html).toContain("SAN +2");
    expect(html).toContain("自然回复：每月 +1");
    expect(html).toContain("季节：秋季 +1");
    expect(html).toContain("金币 +3");
    expect(html).toContain("硕士工资：每月 +1");
    expect(html).toContain("生活费 -1");
    expect(html).toContain("测试事件：临时补贴 +3");
    expect(html).not.toContain("基础开销");
  });

  it("keeps long interactive tooltips compact and multiline", () => {
    const state = createAdmittedTestState();
    const html = renderApp(state, createDefaultAccountProfile());
    expect(html).toContain("pending-event-blocking-toggle");
    expect(html).toContain("跳过无分支事件 · 未开启\n到期自动处理，危险事件仍需确认");
    expect(renderApp({ ...state, blockLinearEvents: false }, createDefaultAccountProfile()))
      .toContain("跳过无分支事件 · 已开启\n到期自动处理，危险事件仍需确认");
    expect(html).toContain('aria-label="跳过有分支事件第一幕"');
    expect(html).toContain("class=\"new-attr-level attr-level-research\"");
  });

  it("makes each entire attribute row the sole keyboard and hover target for its tier explanation", () => {
    const html = renderApp(createEnrolledTestState());
    for (const stat of ["san", "research", "social", "favor"]) {
      const row = html.match(new RegExp(`<div\\s+class="new-attr-item attr-item-${stat}"[^>]*>`))?.[0] ?? "";
      expect(row).toContain('tabindex="0"');
      expect(row).toContain('aria-label="');
      expect(row).toContain('data-tooltip="');
      const tier = html.match(new RegExp(`<span class="new-attr-level attr-level-${stat}"[^>]*>`))?.[0] ?? "";
      expect(tier).not.toContain("tabindex");
      expect(tier).not.toContain("data-tooltip");
    }
    const research = html.match(/<div\s+class="new-attr-item attr-item-research"[^>]*>/)?.[0] ?? "";
    expect(research).toContain("科研增减抵抗0%\n科研任务SAN减免0");
  });

  it("renders the current season in monthly effects", () => {
    const base = createAdmittedTestState();
    const renderMonth = (month: number) => renderApp({
      ...base,
      year: 1,
      month,
      totalMonths: month,
    }, createDefaultAccountProfile());

    const autumnHtml = renderMonth(2);
    const winterHtml = renderMonth(5);
    const springHtml = renderMonth(8);
    const summerHtml = renderMonth(11);

    expect(autumnHtml).not.toContain("月初 SAN+1（已结算）");
    expect(winterHtml).not.toContain("月初 SAN-1（已结算）");
    expect(springHtml).toContain("SAN消耗 -1");
    expect(springHtml).toContain('data-effect-sources="[&quot;春季：SAN消耗 -1&quot;]"');
    expect(summerHtml).toContain("SAN消耗 +1");
    expect(summerHtml).toContain('data-effect-sources="[&quot;夏季：SAN消耗 +1&quot;]"');
  });

  it("renders equipment-neutralized seasonal effects", () => {
    const base = createAdmittedTestState();
    const summerHtml = renderApp({
      ...base,
      month: 11,
      totalMonths: 11,
      eventSupport: { ...base.eventSupport, hasParasol: true },
    }, createDefaultAccountProfile());
    const winterHtml = renderApp({
      ...base,
      month: 5,
      totalMonths: 5,
      eventSupport: { ...base.eventSupport, hasDownJacket: true },
    }, createDefaultAccountProfile());

    expect(summerHtml).toContain("夏季炎热已抵消");
    expect(summerHtml).toContain('data-effect-sources="[&quot;遮阳伞&quot;]"');
    expect(summerHtml).not.toContain(">SAN消耗 +1</button>");
    expect(winterHtml).not.toContain("冬季寒冷已抵消");
    expect(winterHtml).not.toContain("月初 SAN-1（已结算）");
  });

  it("does not render a season effect before enrollment", () => {
    let state = dispatchAction(createInitialState(), "select-role", { roleId: "normal" });
    state = dispatchAction(state, "start-game", { roleId: "normal" });
    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).not.toContain("SAN消耗 -1");
    expect(html).not.toContain("SAN消耗 +1");
    expect(html).not.toContain("月初 SAN+1（已结算）");
    expect(html).not.toContain("月初 SAN-1（已结算）");
  });

  it("merges all shop subscription charges into the next-month money preview", () => {
    const initial = createAdmittedTestState();
    const state = {
      ...initial,
      year: 1,
      month: 1,
      totalMonths: 1,
      player: { ...initial.player, money: 10, san: 10 },
      coffeeState: {
        ...initial.coffeeState,
        machineOwned: true,
        subscriptionEnabled: true,
      },
      aiShopState: {
        subscriptions: {
          ...initial.aiShopState.subscriptions,
          gpt: { ...initial.aiShopState.subscriptions.gpt, enabled: true },
        },
      },
    };
    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).toContain('data-effect-id="next-month-money"');
    expect(html).toContain("金币 -4");
    expect(html).toContain("硕士工资：每月 +1");
    expect(html).toContain("生活费 -1");
    expect(html).toContain("商店订阅：冰美式续费 -2");
    expect(html).toContain("商店订阅：GPT-3.5续费 -2");
  });

  it("renders PhD pressure separately while keeping natural recovery", () => {
    const state = {
      ...createAdmittedTestState(),
      degree: "phd" as const,
      year: 1,
      month: 1,
      totalMonths: 1,
      player: { ...createAdmittedTestState().player, san: 10 },
      buffs: [{
        id: "phd-pressure",
        name: "读博压力",
        source: "转博",
        timing: "permanent" as const,
        remainingMonths: null,
        monthlyStats: { san: -1 },
        description: "博士阶段的长期压力使每月 SAN -1",
      }],
    };
    const html = renderApp(state, createDefaultAccountProfile());

    const permanentEffects = html.match(/id="new-permanent-effect-list">([\s\S]*?)<\/div>/u)?.[1] ?? "";
    expect(permanentEffects.trim()).toBe("");
    expect(html).toContain('data-effect-id="next-month-san"');
    expect(html).toContain("SAN +1");
    expect(html).toContain("自然回复：每月 +1");
    expect(html).toContain("季节：秋季 +1");
    expect(html).toContain("转博：读博压力 -1");
  });

  it("renders only active buffs and describes next-action lifetime accurately", () => {
    const state = {
      ...createAdmittedTestState(),
      buffs: [
        {
          id: "permanent-idea",
          name: "每次想 idea +1分",
          source: "事件",
          timing: "permanent" as const,
          remainingMonths: null,
          actionEffects: { idea: { bonus: 1 } },
        },
        {
          id: "next-idea",
          name: "下次想 idea +5分",
          source: "事件",
          timing: "next-action" as const,
          remainingMonths: null,
          actionEffects: { idea: { bonus: 5, extraActions: 1 } },
        },
        {
          id: "expired-monthly",
          name: "过期补贴",
          source: "测试事件",
          timing: "monthly" as const,
          remainingMonths: 0,
          monthlyStats: { money: 3 },
        },
      ],
    };
    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).toContain("idea +1分");
    expect(html).not.toContain("每次 idea +1分");
    expect(html).toContain("事件 · 永久");
    expect(html).toContain("idea +5分");
    expect(html).toContain("idea +1次");
    expect(html).not.toContain(">下次想 idea +5分<");
    expect(html).toContain("事件 · 生效后消耗");
    expect(html).not.toContain("过期补贴");
    expect(html).not.toContain('data-effect-id="next-month-money"');
  });

  it("shows nominal month-start SAN recovery and its source even at the cap", () => {
    const admittedState = createAdmittedTestState();
    const state = {
      ...admittedState,
      year: 1,
      month: 1,
      totalMonths: 1,
      player: { ...admittedState.player, san: admittedState.sanCap },
    };
    const html = renderApp(state, createDefaultAccountProfile());

    const sanEffect = html.match(/<button[^>]*data-effect-id="next-month-san"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(sanEffect).toContain(">SAN +2</button>");
    expect(sanEffect).toContain("自然回复：每月 +1");
    expect(sanEffect).toContain("季节：秋季 +1");
    expect(sanEffect).not.toContain("SAN +0");
  });

  it("merges equivalent Buffs, preserves their sources and hides non-mechanical records", () => {
    const state = {
      ...createAdmittedTestState(),
      buffs: [
        {
          id: "idea-a",
          name: "每次想 idea +1分",
          source: "不断学习",
          timing: "permanent" as const,
          remainingMonths: null,
          actionEffects: { idea: { bonus: 1 } },
        },
        {
          id: "idea-b",
          name: "每次想 idea +1分",
          source: "联合培养",
          timing: "permanent" as const,
          remainingMonths: null,
          actionEffects: { idea: { bonus: 1 } },
        },
        {
          id: "next-penalty",
          name: "灵感枯竭",
          source: "连续操作",
          timing: "next-action" as const,
          remainingMonths: null,
          actionEffects: { idea: { multiplier: 0.5 } },
        },
        {
          id: "status-only",
          name: "论文状态已更新",
          source: "测试",
          timing: "permanent" as const,
          remainingMonths: null,
        },
      ],
    };
    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).toContain("idea +2分");
    expect(html).not.toContain("每次 idea");
    expect(html).toContain("不断学习 · 永久");
    expect(html).toContain("联合培养 · 永久");
    expect(html).toContain("idea倍率 ×0.5");
    expect(html).toMatch(/class="effect-chip is-[^"]+ is-debuff"/);
    expect(html).not.toContain("论文状态已更新");
  });

  it("renders every active research multiplier with its action-specific label", () => {
    const aiShopState = createAiShopState();
    aiShopState.subscriptions.gpt = {
      ...aiShopState.subscriptions.gpt,
      active: true,
      modelId: "gpt-7",
    };
    const state = {
      ...createEnrolledTestState(),
      aiShopState,
      buffs: [],
    };
    const html = renderApp(state, createDefaultAccountProfile());
    const monthly = html;

    expect(monthly).toContain("idea倍率 ×1.25");
    expect(monthly).toContain("实验倍率 ×1.25");
    expect(monthly).toContain("论文倍率 ×1.25");
    expect(monthly).not.toContain("总分 ×1.25");
  });

  it("renders a reduced SAN cap without adding it to the effect bar", () => {
    const state = {
      ...createAdmittedTestState(),
      player: { ...createAdmittedTestState().player, san: 18 },
      sanCap: 18,
      buffs: [],
    };
    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).toContain('data-player-stat="san"');
    expect(html).toContain('data-stat-cap="18"');
    expect(html).toContain('<span class="new-attr-value">18/18</span>');
    const permanentEffects = html.match(/id="new-permanent-effect-list">([\s\S]*?)<\/div>/u)?.[1] ?? "";
    expect(permanentEffects.trim()).toBe("");
  });

  it("renders a draggable log timeline with the latest month selected by default", () => {
    let state = createAdmittedTestState();
    state = dispatchAction(state, "next-month");
    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).not.toContain("事件记录");
    expect(html).toContain('class="event-timeline-track"');
    expect(html).toContain('data-ui-log-page-index="0"');
    expect(html).toContain('data-ui-log-page-index="1"');
    expect(html).toContain('class="event-timeline-marker is-current"');
    expect(html).not.toContain('data-ui-log-nav=');
  });

  it("switches all date labels to the 2023 enrollment calendar", () => {
    let state = createAdmittedTestState();
    state = {
      ...state,
      year: 1,
      month: 4,
      totalMonths: 4,
      log: [{ id: "calendar-december", month: 4, text: "日期测试。" }],
    };
    const account = {
      ...createDefaultAccountProfile(),
      dateDisplayMode: "calendar" as const,
    };
    const decemberHtml = renderApp(state, account);

    expect(decemberHtml).toContain('id="new-time-year">2023年</span>');
    expect(decemberHtml).toContain('id="new-time-month">12月</span>');
    expect(decemberHtml).toMatch(/class="new-time-display-toggle"[\s\S]*data-date-display-mode="academic"/);
    expect(decemberHtml).not.toContain("显示设置");

    const januaryHtml = renderApp({
      ...state,
      month: 5,
      totalMonths: 5,
      log: [{ id: "calendar-january", month: 5, text: "日期测试。" }],
    }, account);
    expect(januaryHtml).toContain('id="new-time-year">2024年</span>');
    expect(januaryHtml).toContain('id="new-time-month">1月</span>');
  });

  it("shows current-month equipment reimbursement once and hides it after use or expiry", () => {
    const state = createEnrolledTestState();
    state.shopState.labReimbursements = { totalMonths: state.totalMonths, gpuTransaction: 1, workstationTransaction: 1 };
    const html = renderApp(state);
    const monthly = html.match(/id="new-monthly-effect-list">([\s\S]*?)<\/div>/u)?.[1] ?? "";
    expect(monthly).toContain('data-effect-id="monthly-gpu-reimbursement-');
    expect(monthly).toContain('data-effect-id="monthly-workstation-reimbursement-');
    expect(monthly).toContain("扣实际科研经费");
    expect(html).not.toContain('data-effect-id="shop-free-gpu-');
    state.shopState.labReimbursements.gpuTransaction = 0;
    expect(renderApp(state)).not.toContain('data-effect-id="monthly-gpu-reimbursement-');
    state.totalMonths += 1;
    expect(renderApp(state)).not.toContain('data-effect-id="monthly-workstation-reimbursement-');
  });

  it("renders all debug buff fields in the effect panel", () => {
    let state = createEnrolledTestState();
    state = dispatchAction(state, "debug-add-all-buffs");
    const logLength = state.log.length;
    state = dispatchAction(state, "debug-add-all-buffs");
    const html = renderApp(state, createDefaultAccountProfile());

    expect(state.log).toHaveLength(logLength);
    expect(state.buffs.map((buff) => buff.id)).toEqual(expect.arrayContaining(createDebugBuffs().map((buff) => buff.id)));
    expect(state.buffs.some((buff) => buff.id === "debug-buff-ai-reimbursement" && buff.name === "AI报销")).toBe(true);
    const permanentEffects = html.match(/id="new-permanent-effect-list">([\s\S]*?)<\/div>/u)?.[1] ?? "";
    const monthlyEffects = html.match(/id="new-monthly-effect-list">([\s\S]*?)<\/div>/u)?.[1] ?? "";
    const nextEffects = html.match(/id="new-single-effect-list">([\s\S]*?)<\/div>/u)?.[1] ?? "";
    const nextMonthEffects = html.match(/id="new-next-month-effect-list">([\s\S]*?)<\/div>/u)?.[1] ?? "";
    expect(permanentEffects).not.toContain("每月 SAN +1");
    expect(permanentEffects).not.toContain("每月 金币 +1");
    expect(monthlyEffects).not.toContain("每月 SAN -2");
    expect(nextMonthEffects).toContain("自然回复：每月 +1");
    expect(nextMonthEffects).not.toContain("长期带教");
    expect(permanentEffects).not.toContain("发展关系");
    expect(permanentEffects).not.toContain("+1次");
    expect(permanentEffects).toContain("恋人学习 · 永久");
    expect(permanentEffects).toContain("实验 +1分");
    expect(permanentEffects).toContain("论文 +1分");
    expect(monthlyEffects).toContain("SAN消耗 -1");
    expect(nextEffects).toContain("AI报销");
    expect(nextMonthEffects).not.toContain("羽毛球获胜");
    expect(state.buffs.some((buff) => buff.id === "debug-buff-strong-body")).toBe(false);
    expect(nextMonthEffects).toContain("硕士工资：每月 +1");
    expect(nextMonthEffects).toContain("金币 +0");
    expect(nextMonthEffects).toContain("生活费 -1");
    expect(nextMonthEffects).toContain('data-effect-id="next-month-san"');
    expect(nextMonthEffects).toContain('data-effect-id="next-month-money"');
    expect(html).not.toContain("调试工具");
    expect(html).not.toContain("基础规则、导师待遇、羽毛球冠军");
    expect(html).not.toContain("自动idea+4分");
    expect(html).not.toContain("自动论文+2分");
    expect(html).not.toContain("每 12 月自动合作论文");
    expect(html).toContain("SAN消耗 ×1.5");
    expect(html).toContain("看论文 SAN -2");
    expect(html).toContain("看论文 +1次");
    expect(html).not.toContain("自动看论文 +1次");
    expect(html).toContain("人际操作 SAN -1");
    expect(html).not.toContain("实验 总分 ×0.25");
    expect(html).toContain("实验费用 +1");
    expect(html).not.toContain("人物影响");
    expect(html).not.toContain("下篇论文宣传 ×1.1");
    expect(html).toContain("下次效果");

    expect(html).not.toMatch(/class="effect-chip[^"]*"[^>]*title=/u);
    const buckets = buildBuffDisplayBuckets(state.buffs);
    const aiIdeaEffect = buckets.monthly.find((item) => item.id === "monthly:action:idea:bonus:ai");
    expect(aiIdeaEffect?.sources).toEqual([
      expect.stringContaining("商店 GPT-6-Astra · 剩余 1 月"),
      expect.stringContaining("商店 豆包 Seed 4 · 剩余 1 月"),
    ]);
    expect(aiIdeaEffect?.sources.join("、")).not.toContain("肚子虚弱");

    const illnessEffect = buckets.monthly.find((item) => item.label === "SAN消耗 ×1.5");
    expect(illnessEffect?.sources).toEqual(["肚子虚弱 · 持续生效"]);
    expect(illnessEffect?.sources.join("、")).not.toContain("商店");

    expect(buckets.monthly.find((item) => item.label === "每月 SAN -2")).toBeUndefined();
  });

  it.each([
    { remaining: 1, san: 0, discount: -1 },
    { remaining: 1, san: 2, discount: -1 },
    { remaining: 0, san: 0, discount: 0 },
  ])("uses active discounts for paper promotion costs and availability at SAN $san, remaining $remaining", ({ remaining, san, discount }) => {
    const state = createRelationshipCardTestState();
    state.eventQueue = [];
    state.player.san = san;
    state.papers = [createPublishedPaper(0, "宣传折扣测试", "A", 100, 0)];
    state.buffs = [{ id: "lover-play-discount", name: "约会余韵", source: "恋人玩耍", timing: "monthly", remainingMonths: remaining, activeOperationSanDelta: -1 }];
    const html = renderApp(state, createDefaultAccountProfile(), { activePlayTab: "research" });
    const buttons = html.match(/<button\s+class="research-promotion-btn[^>]*>[\s\S]*?<\/button>/g) ?? [];
    expect(buttons).toHaveLength(3);
    const baseCosts = [2, 4, 3];
    buttons.forEach((button, index) => {
      const cost = Math.max(0, baseCosts[index]! + discount);
      expect(button).toContain(`<small>SAN -${cost}</small>`);
      expect(button.includes("disabled")).toBe(san < cost);
      if (san < cost) expect(button).toContain(`SAN 不足，需要 ${cost}`);
    });
  });

  it("presents real lover study bonuses permanently and play discounts only when they become active", () => {
    let state = createRelationshipCardTestState();
    state.eventQueue = [];
    state.buffs = [];
    state.player.money = 20;
    state.player.san = 20;
    state.loverProgressState.routes!.study = { progress: 99, completed: 1 };
    state = dispatchAction(state, "lover-study");
    expect(state.buffs.find((buff) => buff.id === "lover-study-score")?.actionEffects?.writing?.bonus).toBe(1);
    const permanent = renderApp(state).split('id="new-permanent-effect-list">')[1]?.split('</div>')[0] ?? "";
    for (const label of ["idea +1分", "实验 +1分", "论文 +1分"]) expect(permanent).toContain(label);
    expect(permanent).toContain("恋人学习 · 永久");

    state.totalMonths += 1;
    state.loverProgressState.taskUsedThisMonth = false;
    state.loverProgressState.routes!.play = { progress: 99, completed: 2 };
    state = dispatchAction(state, "lover-play");
    expect(state.loverProgressState.sanDiscountMonths).toContain(state.totalMonths + 1);
    const pendingHtml = renderApp(state);
    const pending = pendingHtml.split('id="new-next-month-effect-list">')[1]?.split('</div>')[0] ?? "";
    const current = pendingHtml.split('id="new-monthly-effect-list">')[1]?.split('</div>')[0] ?? "";
    expect(pending).toContain('data-effect-id="next-month-lover-play-discount-');
    expect(pending).toContain("SAN消耗 -1");
    expect(current).not.toContain("active-operation-san-delta");
    expect(getRelationshipCardHtml(pendingHtml, "advisor")).toContain('class="rel-action-cost">SAN-5</span>');

    state = advanceLoverMonth({ ...state, totalMonths: state.totalMonths + 1 });
    expect(state.buffs.find((buff) => buff.id === "lover-play-discount")?.activeOperationSanDelta).toBe(-1);
    const activeHtml = renderApp(state);
    const active = activeHtml.split('id="new-monthly-effect-list">')[1]?.split('</div>')[0] ?? "";
    const chip = active.match(/<button[^>]*data-effect-id="monthly:rule:active-operation-san-delta-[^"]+"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(chip).toContain("SAN消耗 -1");
    expect(chip).toContain("恋人玩耍 · 剩余 1 月");
    expect(chip).not.toContain("is-debuff");
    expect(activeHtml).not.toContain('data-effect-id="next-month-lover-play-discount-');
    expect(getRelationshipCardHtml(activeHtml, "advisor")).toContain('class="rel-action-cost">SAN-4</span>');
    const study = getRelationshipCardHtml(activeHtml, "lover").match(/<button[^>]*data-action="lover-study"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(study).toContain('class="rel-action-cost">SAN-3</span>');
  });

  it.each([
    { deltas: [-1, -2], expired: 0, total: -3 },
    { deltas: [-1, 2], expired: -10, total: 1 },
    { deltas: [-1, 1], expired: -2, total: 0 },
    { deltas: [], expired: -1, total: 0 },
  ])("aggregates active SAN cost effects $deltas and ignores expired $expired", ({ deltas, expired, total }) => {
    const state = createRelationshipCardTestState();
    state.month = 1;
    state.totalMonths = 1;
    state.buffs = [...deltas, expired].map((delta, index) => ({
      id: `san-cost-${index}`, name: "操作消耗", source: `来源${index}`, timing: "monthly", remainingMonths: index === deltas.length ? 0 : 1,
      activeOperationSanDelta: delta,
    }));
    const html = renderApp(state);
    const chip = html.match(/<button[^>]*data-effect-id="monthly:rule:active-operation-san-delta-[^"]+"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    if (deltas.length === 0) expect(chip).toBe("");
    else {
      expect(chip).toContain(`SAN消耗 ${total >= 0 ? "+" : ""}${total}`);
      expect(chip.includes("is-debuff")).toBe(total > 0);
      deltas.forEach((_, index) => expect(chip).toContain(`来源${index}`));
      expect(chip).not.toContain(`来源${deltas.length}`);
    }
  });

  it.each([
    { month: 11, parasol: false, expected: "+0", season: "夏季：SAN消耗 +1" },
    { month: 8, parasol: false, expected: "-2", season: "春季：SAN消耗 -1" },
    { month: 11, parasol: true, expected: "-1", season: null },
  ])("merges seasonal and monthly SAN costs in month $month with parasol $parasol", ({ month, parasol, expected, season }) => {
    const base = createAdmittedTestState();
    const state = {
      ...base, month, totalMonths: month,
      eventSupport: { ...base.eventSupport, hasParasol: parasol },
      buffs: [{ id: "lover-play-discount", name: "约会余韵", source: "恋人玩耍", timing: "monthly" as const, remainingMonths: 1, activeOperationSanDelta: -1 }],
    };
    const html = renderApp(state);
    const monthly = html.split('id="new-monthly-effect-list">')[1]?.split('</div>')[0] ?? "";
    const chips = monthly.match(/<button[^>]*data-effect-id="monthly:rule:active-operation-san-delta-[^"]+"[^>]*>[\s\S]*?<\/button>/g) ?? [];
    expect(chips).toHaveLength(1);
    expect(chips[0]).toContain(`SAN消耗 ${expected}`);
    expect(chips[0]).toContain("恋人玩耍 · 剩余 1 月 · SAN消耗 -1");
    expect(chips[0]).not.toContain("is-debuff");
    if (season) expect(chips[0]).toContain(season);
    else expect(chips[0]).not.toContain("夏季");
    expect(monthly).not.toContain("主动操作 SAN+1");
    expect(monthly).not.toContain("主动操作 SAN-1");
  });

  it("renders badminton victory recovery alongside month-start Buff effects", () => {
    const admittedState = dispatchAction(createAdmittedTestState(), "next-month");
    const state = {
      ...admittedState,
      eventSupport: { ...admittedState.eventSupport, hasStrongBodyTalent: true },
      buffs: createDebugBuffs(),
    };
    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).toContain('id="new-next-month-effect-list"');
    expect(html).toContain("羽毛球获胜：羽毛球 +1");
    expect(html).not.toContain("指导师弟师妹：长期带教 -2");
    expect(html).toContain('data-effect-id="next-month-san"');
  });

  it("removes obsolete debug effects while preserving earned buffs", () => {
    const earnedBuff = { id: "lover-study-score", name: "共同学习", source: "恋人约会", timing: "permanent" as const,
      remainingMonths: null, actionEffects: { idea: { bonus: 3 }, experiment: { bonus: 3 }, writing: { bonus: 3 } } };
    const state = {
      ...createAdmittedTestState(),
      buffs: [...createDebugBuffs(), earnedBuff, ...["debug-buff-lover", "debug-buff-mentoring", "debug-buff-base-recovery", "debug-buff-advisor-salary"].map((id) => ({
        id, name: "旧调试效果", source: "调试", timing: "permanent" as const, remainingMonths: null, monthlyStats: { san: -2 },
      }))],
    };
    const next = dispatchAction(state, "debug-add-all-buffs");
    expect(next.buffs).toContainEqual(earnedBuff);
    expect(next.buffs).toHaveLength(createDebugBuffs().length + 1);
    expect(next.buffs.some((buff) => buff.name === "旧调试效果")).toBe(false);
    expect(dispatchAction(next, "debug-add-all-buffs")).toEqual(next);
  });

  it.each(["workstation", "relationship", "shop", "research", "talent"] as const)(
    "renders only the uniform enrollment lock in the %s panel before enrollment",
    (activePlayTab) => {
      for (const state of [
        dispatchAction(createInitialState(), "start-game", { roleId: "normal" }),
        createAdmittedTestState(),
      ]) {
        expect(state.month).toBe(0);
        expect(state.totalMonths).toBe(0);
        const before = structuredClone(state);
        const html = renderApp(state, createDefaultAccountProfile(), { activePlayTab });

        for (const tab of ["workstation", "relationship", "shop", "research", "talent"]) {
          const panel = html.match(new RegExp(`<section[^>]*data-tab-panel="${tab}"[^>]*>([\\s\\S]*?)<\\/section>`))?.[1] ?? "";
          expect(panel.trim()).toBe('<div class="section-empty play-module-lock-state">入学后开放</div>');
          expect(panel).not.toMatch(/<button\b|data-action=|data-ui-/);
        }
        expect(html.match(/class="section-empty play-module-lock-state"/g)).toHaveLength(5);
        expect(html).toContain('id="pending-event-list"');
        expect(html).toContain('id="settings-panel-content"');
        expect(state).toEqual(before);
      }
    },
  );

  it("renders relationship slots and per-card actions after enrollment", () => {
    let state = createAdmittedTestState();
    state = dispatchAction(state, "next-month");

    const junior = createCustomFellowProgressProfile({
      type: "junior",
      gender: "female",
      startTotalMonths: state.totalMonths,
      name: "小李",
      research: 4,
      affinity: 3,
    });

    state = {
      ...state,
      selectedAdvisorName: "李旭霖",
      relationshipState: {
        ...state.relationshipState,
        occupiedSlots: 2,
        juniorCount: 1,
      },
      fellowProgressState: [{
        ...junior,
        id: "junior-test",
        taskProgress: 18,
        taskMax: 100,
      }],
    };

    const advisorHtml = renderApp(state, createDefaultAccountProfile());
    expect(advisorHtml).toContain('id="rel-card-grid"');
    expect((advisorHtml.match(/class="rel-card /g) ?? [])).toHaveLength(6);
    expect(advisorHtml).toContain("社交达到6");
    expect(advisorHtml).toContain("合群");
    expect(advisorHtml).toContain("💕");
    expect(advisorHtml).toContain("恋爱后解锁");
    const inactiveRelationshipCards = advisorHtml.match(/<article class="rel-card (?:locked|empty)[^"]*"[\s\S]*?<\/article>/g) ?? [];
    expect(inactiveRelationshipCards.length).toBeGreaterThan(0);
    expect(inactiveRelationshipCards.every((card) => card.includes('class="rel-card-header rel-card-empty-header"'))).toBe(true);
    expect(advisorHtml).not.toContain('class="rel-switch-badge is-task"');
    const advisorCard = getRelationshipCardHtml(advisorHtml, "advisor");
    expect(advisorCard).not.toMatch(/rel-actions|>做项目<|>交流</);
    expect(advisorCard).toContain('data-action="advisor-project" data-project-type="horizontal"');
    expect(advisorHtml).not.toContain('data-action="advance-advisor-task"');
    expect(advisorHtml).toContain("李旭霖 🎓 讲师");
    expect(advisorHtml).not.toContain("副教授");
    expect(advisorCard).toContain('科研积累</span>');
    expect(advisorCard).toContain('>科研经费 <strong aria-label="科研经费">');

    const fellowHtml = renderApp(state, createDefaultAccountProfile(), { activeRelationshipIndex: 1 });
    expect(getRelationshipCardHtml(fellowHtml, "junior")).toContain("师妹");
    expect(fellowHtml).toContain("小李");
    expect(fellowHtml).toContain('data-relationship-id=');
    expect(fellowHtml).not.toContain('data-action="advance-fellow-task"');
    expect(getRelationshipCardHtml(fellowHtml, "junior")).toMatch(/rel-progress-header[^>]*>[\s\S]*?<button[^>]*data-action="relationship-task"/);
    expect(fellowHtml).not.toContain('class="rel-progress-label">关系积累</span>');
    expect(getRelationshipCardHtml(fellowHtml, "junior")).toContain('role="progressbar" aria-label="协作进度"');
  });

  it("shows uncapped funding and separate research and project progress with the application countdown", () => {
    const state = createEnrolledTestState();
    state.month = 1;
    const card = getRelationshipCardHtml(renderApp(state), "advisor");
    expect(card).toContain('aria-label="科研积累" aria-valuemin="0" aria-valuemax="25" aria-valuenow="20"');
    expect(card).toContain('<strong aria-label="科研经费">30</strong>');
    expect(card).toContain('20/25青基');
    expect(card).toContain('6月后可申请青基');
    expect(card).toMatch(/class="rel-advisor-countdown"[^>]*data-tooltip-align="right"/);
    expect(card).toContain('用于工资、实验、论文和报销，低于0破产');
    expect(card).toContain('经费＜60：同学只做横向，不做纵向');
    expect(card).not.toContain('经费≥60：同学做纵向');
    expect(card).toContain('发表论文按科研分提升科研积累');
    const header = card.split('class="rel-advisor-status"')[0]!;
    expect(header).toContain('aria-label="科研经费"');
    expect(card).not.toContain('rel-advisor-summary');
    expect(card).toContain('role="progressbar" aria-label="横向项目" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"');
    expect(card).toContain('role="progressbar" aria-label="纵向项目" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"');
    expect(card).not.toContain('role="progressbar" aria-label="科研经费"');
    expect(card.indexOf('aria-label="科研积累"')).toBeLessThan(card.indexOf('data-action="advisor-project" data-project-type="horizontal"'));
    expect(card).not.toMatch(/科研资源|信任度|rel-known-time|rel-card-meta/);
  });

  it("shows research funding and immediately updates next-month payroll for newly joined fellows", () => {
    const state = createRelationshipCardTestState();
    state.eventQueue = [];
    state.fellowProgressState[0]!.degree = "phd";
    const paper = {
      ...createPublishedPaper(0, "同学参会论文", "C", 20, 0),
      leadAuthorId: state.fellowProgressState[0]!.id,
      submittedMonth: 1, submittedYear: 1, conferenceHandled: false,
    };
    state.fellowPapers = [paper];
    state.externalPublications = [paper];
    const card = getRelationshipCardHtml(renderApp(state), "advisor");
    const row = card.match(/<div class="rel-fellow-academic-row">([\s\S]*?)<\/div>/)?.[1] ?? "";
    const rowText = row.replace(/<[^>]*>/g, "");
    expect(rowText).toMatch(/工资支出\s+3\s*$/);
    state.fellowProgressState[0]!.startTotalMonths = state.totalMonths;
    expect(getRelationshipCardHtml(renderApp(state), "advisor")).toContain('工资支出 <strong>3</strong>');
    expect(row).toContain("下月工资");
    expect(rowText).toMatch(/科研经费\s+4\b/);
    expect(getHelpText({ activePlayTab: "relationship" })).toContain("基本工资：硕士每月1金币，博士每月2.5金币");
    expect(getHelpText({ activePlayTab: "relationship" })).toContain("工资与生活费合并结算后再检查余额");
    expect(row).toContain("你：1金币");
    expect(row).toContain(`${getFellowName(state.fellowProgressState[0]!)}：2.5金币`);
    expect(row).not.toMatch(/同学待付|报销预留|学生月薪/);
    expect(row).not.toContain("导师工资");
    state.fellowPapers = [{ ...paper, conferenceHandled: true }];
    state.externalPublications = state.fellowPapers;
    expect(getRelationshipCardHtml(renderApp(state), "advisor")).toContain('工资支出 <strong>3</strong>');
  });

  it.each([
    { funding: 59.99, total: 5.5, master: 1, phd: 2.5 },
    { funding: 60, total: 8, master: 1.5, phd: 3.5 },
  ])("previews all salaries from the same funding snapshot $funding in one advisor row", ({ funding, total, master, phd }) => {
    const state = createRelationshipCardTestState();
    state.advisorProgressState.funding = funding;
    state.fellowProgressState[0]!.degree = "phd";
    const before = structuredClone(state);
    const html = renderApp(state);
    const card = getRelationshipCardHtml(html, "advisor");
    expect(card.match(/class="rel-fellow-academic-row"/g)).toHaveLength(1);
    const row = card.match(/<div class="rel-fellow-academic-row">([\s\S]*?)<\/div>/)?.[1] ?? "";
    expect(row).toContain(`工资支出 <strong>${total - 2.5}</strong>`);
    expect(row).toContain(`你：${master}金币`);
    expect(row).toContain(`${getFellowName(state.fellowProgressState[0]!)}：${phd}金币`);
    for (const fellow of state.fellowProgressState.slice(1)) {
      expect(row).toContain(`${getFellowName(fellow)}：${master}金币`);
    }
    expect(getHelpText({ activePlayTab: "relationship" })).toContain("所有人按发薪前经费判断");
    const moneyPreview = html.match(/<button[^>]*data-effect-id="next-month-money"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(moneyPreview).toContain(`硕士工资：每月 +${master}`);
    expect(moneyPreview).not.toContain("科研经费");
    expect(moneyPreview).toContain(`>金币 +${master - 1}</button>`);
    expect(state).toEqual(before);
  });

  it.each([
    { value: 5.125, display: "5.1", resistance: 0 },
    { value: 5.999, display: "5.999", resistance: 0 },
    { value: 6.25, display: "6.3", resistance: 20 },
    { value: 6.75, display: "6.8", resistance: 20 },
    { value: 7.8000000004, display: "7.8", resistance: 20 },
    { value: 12.5, display: "12.5", resistance: 40 },
    { value: 18, display: "18", resistance: 60 },
  ])("displays decimal attributes $display while retaining actual resistance $resistance percent", ({ value, display, resistance }) => {
    const state = createRelationshipCardTestState();
    state.player = { ...state.player, research: value, social: value, favor: value };
    state.fellowProgressState[0]!.research = value;
    state.fellowProgressState[0]!.affinity = value;
    state.loverProgressState.research = value;
    state.loverProgressState.intimacy = value;
    const before = structuredClone(state);
    const html = renderApp(state);
    for (const [stat, label] of [["research", "科研"], ["social", "社交"], ["favor", "好感"]]) {
      const attribute = html.split(`class="new-attr-item attr-item-${stat}"`)[1]!.split('class="new-attr-bar-row"')[0]!;
      expect(attribute).toContain(`class="new-attr-value">${display}/20</span>`);
      expect(attribute).toContain(`${label}增减抵抗${resistance}%`);
      expect(attribute).not.toContain("概率无效");
      expect(attribute).toContain(`data-stat-value="${value}"`);
    }
    for (const type of ["senior", "lover"] as const) {
      expect(getRelationshipCardHtml(html, type).match(new RegExp(`class="rel-detail-value">${display.replace(".", "\\.")}/20</strong>`, "g"))).toHaveLength(2);
    }
    expect(state).toEqual(before);
  });

  it.each([19, 18, 0, 22])("shows the actual research cap of %i for chosen-reversed", (cap) => {
    const state = createAdmittedTestState();
    state.selectedRoleId = "chosen-reversed";
    state.player.research = 19;
    state.researchCapacityState.otherCapBonus = cap - state.researchCapacityState.baseCap;
    const research = renderApp(state).split('data-player-stat="research"')[1]!.split('data-player-stat="social"')[0]!;
    expect(research).toContain(`data-stat-cap="${cap}"`);
    expect(research).toContain(`class="new-attr-value">19/${cap}</span>`);
    expect(research).toContain(`aria-label="科研能力 19/${cap}，`);
  });

  it("formats attribute records independently from money while retaining raw animation values", () => {
    const account = createDefaultAccountProfile();
    Object.assign(account.roleProgress.normal.historyBest, { research: 5.999, social: 8.672, favor: 0.004, money: 12.345 });
    const html = renderAppWithAnimations(createInitialState(), account, { roleHistoryPageIndex: 1 });
    expect(html).toContain(renderAnimatedAttributeNumber("role:normal:history:research", 5.999));
    expect(html).toContain(renderAnimatedAttributeNumber("role:normal:history:social", 8.672));
    expect(html).toContain(renderAnimatedAttributeNumber("role:normal:history:favor", 0.004));
    expect(html).toContain('data-animate-number="8.672" data-animate-format="attribute">8.7</span>');
    expect(html).toContain('data-animate-key="role:normal:history:money" data-animate-number="12.35">12.35</span>');
  });

  it("preserves threshold and failure signs while showing precise attribute details", () => {
    const state = createRelationshipCardTestState();
    state.player.san = -0.004;
    state.player.research = 6.25;
    state.player.social = 5.999;
    state.player.favor = 0.004;
    state.player.money = 12.345;
    const html = renderApp(state);
    const statHtml = (id: string): string => html.split(`class="new-attr-item attr-item-${id}"`)[1]!.split('class="new-attr-bar-row"')[0]!;
    expect(statHtml("san")).toContain('class="new-attr-value">-0.004/');
    expect(statHtml("favor")).toContain('class="new-attr-value">0.004/');
    expect(statHtml("social")).toContain('class="new-attr-value">5.999/');
    expect(statHtml("research")).toContain('class="new-attr-value">6.3/');
    expect(statHtml("research")).toContain("科研能力 6.25/");
    expect(statHtml("research")).toContain('data-stat-value="6.25"');
    expect(html).toContain('class="new-currency-icon" aria-hidden="true">💰</span>12.35');
  });

  it("formats balances to two decimals and keeps fixed payroll below the advisor title", () => {
    const state = createRelationshipCardTestState();
    state.player.money = 12.345;
    state.player.research = 7;
    state.advisorProgressState.funding = 42.505;
    state.advisorProgressState.awards = [{ id: "youth", awardedYear: 1, startYear: 1, endYear: 4 }];
    const before = structuredClone(state);
    const html = renderApp(state);
    const advisor = getRelationshipCardHtml(html, "advisor");
    const header = advisor.split('<div class="rel-fellow-academic-row">')[0]!;
    expect(header).not.toContain("科研经费");
    expect(advisor).toContain('<strong aria-label="科研经费">42.51</strong>');
    expect(advisor).toContain('工资支出 <strong>2</strong>');
    expect(html).toContain('data-player-stat="money" data-stat-value="12.35"');
    expect(html).not.toContain("42.505");
    expect(state).toEqual(before);
  });

  it.each([
    { amounts: { "student-wages": -4, "player-experiment": -1, "grant-income": 0 }, net: "-5", hint: "学生工资 -4\n本人实验 -1" },
    { amounts: { "horizontal-income": 10, "student-experiment": -2.555 }, net: "+7.44", hint: "学生实验 -2.56\n横向收入 +10" },
    { amounts: { "grant-income": 2, "student-wages": -2 }, net: "0", hint: "学生工资 -2\n基金收入 +2" },
    { amounts: {}, net: "0", hint: "本月暂无经费收支" },
  ])("renders current-month finance $net between funding and payroll", ({ amounts, net, hint }) => {
    const state = createRelationshipCardTestState();
    state.advisorProgressState.cumulativeFunding = state.advisorProgressState.funding + 210.5;
    state.labFinanceLedger = { totalMonths: state.totalMonths, amounts };
    const before = structuredClone(state);
    const advisor = getRelationshipCardHtml(renderApp(state), "advisor");
    const row = advisor.match(/<div class="rel-fellow-academic-row">([\s\S]*?)<\/div>/)?.[1] ?? "";
    const summary = row.match(/<span class="rel-finance-summary"[^>]*>[\s\S]*?<\/span>/)?.[0] ?? "";
    expect(summary).toContain(`经费收支 <strong>${net}</strong>`);
    expect(summary).toContain(`data-tooltip="${hint}\n本局实验室累计支出：210.5"`);
    expect(summary).toContain('data-relationship-tooltip');
    expect(summary).toContain('tabindex="0"');
    expect(row.indexOf('科研经费')).toBeLessThan(row.indexOf('rel-finance-summary'));
    expect(row.indexOf('rel-finance-summary')).toBeLessThan(row.indexOf('工资支出 <strong>'));
    expect(state).toEqual(before);
    state.labFinanceLedger.totalMonths -= 1;
    const nextCard = getRelationshipCardHtml(renderApp(state), "advisor");
    expect(nextCard).toContain('data-tooltip="本月暂无经费收支\n本局实验室累计支出：210.5"');
    expect(nextCard).toContain('经费收支 <strong>0</strong>');
  });

  it.each(["gpt", "claude", "deepseek", "doubao"] as const)("shows the fellow wallet and current %s model without adding a row", (aiSlot) => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState.find((profile) => profile.type === "peer")!;
    state.fellowFinanceAccounts = { [fellow.id]: { name: getFellowName(fellow), money: 2.555, aiSlot, aiSubscribedTotalMonths: state.totalMonths } };
    const before = structuredClone(state);
    const card = getRelationshipCardHtml(renderApp(state), "peer");
    const header = card.match(/<div class="rel-header-main">([\s\S]*?)<\/div>/)?.[1] ?? "";
    const row = card.match(/<div class="rel-fellow-academic-row rel-attributes-row">([\s\S]*?)<\/div>/)?.[1] ?? "";
    expect(header).not.toContain("rel-wallet");
    expect(row).toContain("rel-ai-label");
    expect(row).toContain('<strong>2.56</strong>');
    expect(row).toContain('class="rel-detail-item rel-wallet"');
    expect(row).toContain('data-tooltip="用于生活费、自费实验和订阅AI"');
    const aiLabel = row.match(/<span class="rel-type rel-ai-label"[^>]*>AI<\/span>/)?.[0] ?? "";
    expect(aiLabel).toContain(`data-tooltip="本月订阅${getAiModelForTotalMonths(state.totalMonths, aiSlot).name}"`);
    expect(aiLabel).toContain('tabindex="0"');
    expect(row.indexOf('attr-level-affinity')).toBeLessThan(row.indexOf('rel-wallet'));
    expect(row.indexOf('rel-wallet')).toBeLessThan(row.indexOf('rel-ai-label'));
    expect(card.match(/class="rel-fellow-academic-row rel-attributes-row"/g)).toHaveLength(1);
    expect(card.match(/class="rel-monthly-activity"/g)).toHaveLength(1);
    expect(state).toEqual(before);
    state.fellowFinanceAccounts[fellow.id]!.aiSubscribedTotalMonths = state.totalMonths - 1;
    expect(getRelationshipCardHtml(renderApp(state), "peer")).not.toContain("rel-ai-label");
    expect(getRelationshipCardHtml(renderApp(state), "peer")).toContain("<strong>2.56</strong>");
  });

  it.each([
    { degree: "master", academicYear: 3, label: "第三年硕士", target: 1 },
    { degree: "phd", academicYear: 6, label: "第六年博士", target: 7 },
  ] as const)("shows $label and its plain publication score above research and rapport", ({ degree, academicYear, label, target }) => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState[0]!;
    fellow.degree = degree;
    fellow.academicYear = academicYear;
    fellow.initialResearchScore = 2;
    const paper = { ...createPublishedPaper(0, "学业成果", "C", 20, 0), leadAuthorId: fellow.id };
    state.fellowPapers = [paper];
    state.externalPublications = [paper];
    const card = getRelationshipCardHtml(renderApp(state), "senior");
    const header = card.match(/<div class="rel-header-main">([\s\S]*?)<\/div>/)?.[1] ?? "";
    const row = card.match(/<div class="rel-fellow-academic-row rel-attributes-row">([\s\S]*?)<\/div>/)?.[1] ?? "";
    expect(header).toContain(label);
    expect(header).toContain('class="rel-academic-label"');
    expect(header).toContain('class="rel-detail-item rel-research-score"');
    expect(header).toContain('科研分 <strong class="rel-detail-value">3</strong>');
    expect(header).not.toMatch(/3\/(?:1|7)/);
    expect(header).toContain(`要求科研分≥${target}`);
    expect(header.indexOf('rel-academic-label')).toBeLessThan(header.indexOf('rel-research-score'));
    expect(header).not.toContain('rel-mentoring-mark');
    expect(row).not.toMatch(/rel-academic-label|rel-research-score/);
    expect(row).toContain('<span class="rel-detail-label">科研</span> <strong class="rel-detail-value">7/20</strong>');
    expect(row).toContain('<span class="rel-detail-label">默契</span> <strong class="rel-detail-value">4/20</strong>');
    expect(row).not.toMatch(/累计一作|篇时科研/);
    expect(header).toContain("每学年末（8月）科研+2，并参与实验室传承");
    expect(card).not.toContain('class="rel-known-time"');
  });

  it.each([
    { score: 30, max: 50, reached: "青基", target: "面上", ratio: "30/25" },
    { score: 50, max: 150, reached: "面上", target: "优青", ratio: "50/50" },
    { score: 1200, max: 1000, reached: "院士", target: null, ratio: "1200/1000" },
  ])("uses the next research threshold at accumulation $score", ({ score, max, reached, target, ratio }) => {
    const state = createAdmittedTestState();
    state.totalMonths = 1;
    state.month = 1;
    state.advisorProgressState.researchAccumulation = score;
    const card = getRelationshipCardHtml(renderApp(state), "advisor");
    expect(card).toContain(`${score}/${max}${target ?? reached}`);
    if (target) expect(card).toContain(`${score}/${max}${target}`);
    const application = card.match(/<span class="rel-advisor-countdown"[^>]*>([\s\S]*?)<\/span>/)?.[1] ?? "";
    expect(application).toContain("月后");
    expect(application).not.toContain(ratio);
    if (target) expect(application).not.toContain(target);
    expect(card).toContain(`aria-label="科研积累" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.min(score, max)}"`);
  });

  it.each([[1, 6], [6, 1], [7, 12], [12, 7]])("counts down from academic month %i to March", (month, remaining) => {
    const state = createAdmittedTestState();
    state.month = month;
    state.totalMonths = month;
    expect(getRelationshipCardHtml(renderApp(state), "advisor")).toContain(`${remaining}月后可申请青基`);
  });

  it("renders current mentor activity without the removed growth-source strip", () => {
    const state = createEnrolledTestState();
    state.advisorProgressState.monthlyActivity = "推进横向项目 +10";
    const card = getRelationshipCardHtml(renderApp(state), "advisor");
    expect(card).toContain("推进横向项目 +10");
    expect(card).not.toContain("rel-advisor-growth-sources");
  });

  it.each([
    { san: 4, funding: 0, phase: "playing", disabled: true, reason: "SAN不足" },
    { san: 5, funding: 19, phase: "playing", disabled: false, reason: "" },
    { san: 20, funding: 20, phase: "playing", disabled: false, reason: "" },
    { san: 20, funding: 0, phase: "finished", disabled: true, reason: "本轮未在进行" },
  ] as const)("gates horizontal work at SAN $san, funding $funding and phase $phase", (testCase) => {
    const state = createRelationshipCardTestState(true);
    state.player.san = testCase.san;
    state.advisorProgressState.funding = testCase.funding;
    state.actionState.used = state.actionState.limit;
    state.phase = testCase.phase;
    const card = getRelationshipCardHtml(renderApp(state), "advisor");
    const button = card.match(/<button[^>]*data-action="advisor-project" data-project-type="horizontal"[^>]*>/)?.[0] ?? "";
    expect(button).not.toBe("");
    expect(button.includes('disabled aria-disabled="true"')).toBe(testCase.disabled);
    if (testCase.reason) expect(button).toContain(testCase.reason);
    expect(button).toContain("不消耗行动点，每月二选一");
  });

  it.each([
    { delta: -1, remaining: 1, san: 4, cost: 4, disabled: false },
    { delta: -1, remaining: 1, san: 3, cost: 4, disabled: true },
    { delta: -8, remaining: 1, san: 0, cost: 0, disabled: false },
    { delta: 2, remaining: 1, san: 6, cost: 7, disabled: true },
    { delta: -1, remaining: 0, san: 4, cost: 5, disabled: true },
  ])("matches advisor horizontal UI and core cost $cost with SAN $san and delta $delta", ({ delta, remaining, san, cost, disabled }) => {
    const state = createRelationshipCardTestState();
    state.eventQueue = [];
    state.player.san = san;
    state.buffs = [{ id: "lover-play-discount", name: "约会余韵", source: "恋人玩耍", timing: "monthly", remainingMonths: remaining, activeOperationSanDelta: delta }];
    const button = getRelationshipCardHtml(renderApp(state), "advisor").match(/<button[^>]*data-action="advisor-project" data-project-type="horizontal"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(button).toContain(`class="rel-action-cost">SAN-${cost}</span>`);
    expect(button.includes('disabled aria-disabled="true"')).toBe(disabled);
    if (disabled) expect(button).toContain(`SAN不足，需要${cost}`);
    const next = dispatchAction(state, "advisor-project", { projectType: "horizontal" });
    expect(next.player.san).toBe(disabled ? san : san - cost);
    if (disabled) expect(next.advisorProgressState.horizontalProgress).toBe(state.advisorProgressState.horizontalProgress);
    else expect(next.advisorProgressState.horizontalProgress).toBeGreaterThan(state.advisorProgressState.horizontalProgress ?? 0);
    if (!disabled) {
      const used = getRelationshipCardHtml(renderApp(next), "advisor").match(/<button[^>]*data-action="advisor-project" data-project-type="horizontal"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
      expect(used).toContain('disabled aria-disabled="true"');
      expect(used).not.toContain('class="rel-action-cost"');
    }
  });

  it("disables horizontal work after use and restores it next month", () => {
    const state = createRelationshipCardTestState();
    state.advisorProgressState.lastPlayerProjectTotalMonths = state.totalMonths;
    const buttonFor = () => getRelationshipCardHtml(renderApp(state), "advisor").match(/<button[^>]*data-action="advisor-project" data-project-type="horizontal"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(buttonFor()).toContain('disabled aria-disabled="true"');
    expect(buttonFor()).toContain("下月恢复");
    expect(buttonFor()).not.toContain("SAN-5");
    state.totalMonths += 1;
    expect(buttonFor()).not.toContain("disabled");
    expect(buttonFor()).toContain("SAN-5");
  });

  it("omits horizontal work when there is no advisor", () => {
    const state = createRelationshipCardTestState();
    state.selectedAdvisorName = null;
    state.relationshipState.advisorCount = 0;
    expect(renderApp(state)).not.toContain('data-action="advisor-project" data-project-type="horizontal"');
  });

  it.each([
    ["youth", "副教授"], ["general", "四级教授"], ["excellent", "三级教授"],
    ["distinguished", "二级教授"], ["academician", "一级教授"],
  ] satisfies Array<[AdvisorGrantId, string]>)("renders the actual rank after the %s award", (id, rank) => {
    const state = createRelationshipCardTestState();
    state.advisorProgressState.awards = [{ id, awardedYear: 2024, startYear: null, endYear: null }];
    const card = getRelationshipCardHtml(renderApp(state), "advisor");
    expect(card).toContain(`李旭霖 🎓 ${rank}`);
    expect(card).toContain('class="rel-advisor-grants" title=');
    expect(card.match(/role="progressbar"/g)).toHaveLength(3);
  });

  it("shows the pending result countdown and keeps award periods in the header fund tooltip", () => {
    const state = createRelationshipCardTestState();
    state.year = 3;
    state.month = 7;
    state.advisorProgressState.awards = [
      { id: "youth", awardedYear: 2023, startYear: 2024, endYear: 2026 },
      { id: "general", awardedYear: 2024, startYear: 2025, endYear: 2028 },
    ];
    state.advisorProgressState.pendingApplication = { id: "excellent", calendarYear: 2026, researchSnapshot: 150, resultRoll: 0.99 };
    const card = getRelationshipCardHtml(renderApp(state), "advisor");
    expect(card).toContain("优青申请·5月后公布");
    expect(card).toContain("在研基金<strong>1/2</strong>");
    expect(card).toContain("2024–2026年，在研");
    expect(card).toContain("2025–2028年，在研");
    expect(card).not.toContain("rel-advisor-award");
    state.year = 4;
    const nextYearCard = getRelationshipCardHtml(renderApp(state), "advisor");
    expect(nextYearCard).toContain("2024–2026年，已结题");
  });

  it.each([
    { type: "advisor", name: "李旭霖 🎓 讲师", role: "导师", months: 12, fraction: "", action: "做横向", cost: "SAN-5" },
    { type: "senior", name: "小明", role: "师姐", months: 8, fraction: "15/100", action: "科研协作", cost: "SAN-4" },
    { type: "junior", name: "小李", role: "师妹", months: 8, fraction: "15/100", action: "科研协作", cost: "SAN-2" },
    { type: "peer", name: "小刚", role: "同门", months: 8, fraction: "15/100", action: "科研协作", cost: "SAN-3" },
  ] as const)("separates identity, attributes, progress and action costs for $type", (expected) => {
    const state = createRelationshipCardTestState();
    state.eventQueue = [];
    const fellow = state.fellowProgressState.find((profile) => profile.type === expected.type);
    if (fellow) fellow.longTermMentoring = true;
    const stateBeforeRender = structuredClone(state);
    const html = renderApp(state, createDefaultAccountProfile(), { activePlayTab: "relationship" });
    const card = getRelationshipCardHtml(html, expected.type);
    const meta = card.match(/<div class="rel-card-meta">([\s\S]*?)<\/div>/)?.[1] ?? "";
    const headerMain = card.match(/<div class="rel-header-main">([\s\S]*?)<\/div>/)?.[1] ?? "";
    const attributes = fellow ? card.match(/<div class="rel-fellow-academic-row rel-attributes-row">([\s\S]*?)<\/div>/)?.[1] ?? "" : headerMain;
    const attributePairs = attributes.match(/<span class="rel-detail-item"[^>]*>\s*<span class="rel-detail-label">[\s\S]*?<\/strong><span class="new-attr-level[^\"]*">[^<]*<\/span><\/span>/g) ?? [];
    const headers = card.match(/<div class="rel-progress-header">[\s\S]*?<\/div>/g) ?? [];
    const notes = [...card.matchAll(/<div class="rel-progress-note"[^>]*>([^<]*)<\/div>/g)].map((match) => match[1]);
    const buttons = card.match(/<button class="btn-sm rel-action-btn[^>]*>[\s\S]*?<\/button>/g) ?? [];
    const resourceLabel = expected.type === "advisor" ? "科研积累" : "科研";
    const affinityLabel = expected.type === "advisor" ? "科研经费" : "默契";
    const cost = fellow ? `SAN-${getFellowDiscussionSanCost(state, fellow)}` : expected.cost;

    expect(html.match(/class="rel-card /g) ?? []).toHaveLength(6);
    expect(html.match(/class="rel-card filled[^"]*"/g) ?? []).toHaveLength(5);
    expect(card).toContain(`data-relationship-type="${expected.type}"`);
    expect(card).toMatch(/class="rel-card filled rel-card-compact(?: rel-card-fellow)?"/);
    if (fellow) expect(card).toContain("rel-card-fellow");
    expect(card).toMatch(/<div class="rel-card-identity">\s*<div class="rel-card-head rel-card-header paper-card-header">/);
    expect(card).toContain(`data-rel-type-pill="${expected.type}">${expected.role}</span>`);
    expect(card).toContain(`<strong class="rel-name">${expected.name}</strong>`);
    expect(card).not.toContain("rel-card-alert");
    if (expected.type !== "advisor") {
      expect(meta).not.toContain('class="rel-known-time"');
      expect(card).not.toMatch(/认识<strong|known-months/);
      expect(headerMain).toMatch(/第[一二三四五六\d]+年(?:硕士|博士)/);
      expect(headerMain).toContain('科研分 <strong class="rel-detail-value">0</strong>');
      expect(headerMain).not.toMatch(/0\/(?:1|7)|rel-wallet|rel-ai-label/);
      expect(headerMain).toMatch(/data-rel-type-pill=[\s\S]*rel-name[\s\S]*rel-mentoring-mark[\s\S]*rel-academic-label[\s\S]*rel-research-score/);
      expect(headerMain).toContain('class="rel-type rel-mentoring-mark"');
      expect(headerMain).toContain('aria-label="长期合作">长期合作</span>');
      expect(headerMain).not.toContain("⭐");
      expect(attributes).not.toMatch(/rel-academic-label|rel-research-score|rel-mentoring-mark/);
      expect(attributes).toContain('data-tooltip="用于生活费、自费实验和订阅AI"');
      expect(attributes).toContain('<strong>0</strong>');
      expect(attributes.indexOf('attr-level-affinity')).toBeLessThan(attributes.indexOf('rel-wallet'));
      expect(headerMain).toContain(`<strong class="rel-name">${expected.name}</strong>`);
      expect(headerMain).toContain(`data-rel-type-pill="${expected.type}">${expected.role}</span>`);
      expect(meta).toContain('data-action="end-relationship"');
      expect(attributes).not.toContain("rel-known-time");
      expect(attributes).not.toContain('data-action="end-relationship"');
      expect(card.indexOf(headerMain)).toBeLessThan(card.indexOf(meta));
      expect(meta).toMatch(/^\s*<button class="rel-end-compact"[^>]*><span aria-hidden="true">✂️<\/span><\/button>\s*$/);
      expect(meta).toContain(`title="${fellow ? "停止合作" : "分手"}" aria-label="${fellow ? "停止合作" : "分手"}"`);
    } else {
      expect(card).not.toContain('class="rel-card-meta"');
    }
    expect(card.match(/class="rel-known-time"/g) ?? []).toHaveLength(0);
    expect(attributes).not.toContain("认识时间");
    expect(attributePairs).toHaveLength(expected.type === "advisor" ? 0 : 2);
    if (expected.type !== "advisor") {
      expect(attributePairs[0]).toContain(`<span class="rel-detail-label">${resourceLabel}</span> <strong class="rel-detail-value">7/20</strong>`);
      expect(attributePairs[0]).toContain('class="new-attr-level attr-level-research rel-stat-tier">入门</span>');
      expect(attributePairs[1]).toContain(`<span class="rel-detail-label">${affinityLabel}</span> <strong class="rel-detail-value">4/20</strong>`);
      expect(attributePairs[1]).toContain('class="new-attr-level attr-level-affinity rel-stat-tier">生疏</span>');
      expect(attributePairs.every((item) => item.includes('tabindex="0"') && item.includes('data-relationship-tooltip'))).toBe(true);
      expect(attributes.match(/class="rel-detail-label"/g) ?? []).toHaveLength(2);
      expect(attributes.match(/class="rel-detail-value"/g) ?? []).toHaveLength(2);
    }

    expect(notes).toEqual([]);
    expect(card).not.toMatch(/关系积累|rel-progress-label|rel-progress-fill relation|免费推进|rel-collaboration-picker|class="rel-actions"|rel-help-status|relationship-chat|relationship-collaborate|<select/);
    expect(headers).toHaveLength(expected.type === "advisor" ? 0 : 1);
    expect(buttons).toHaveLength(expected.type === "advisor" ? 2 : 1);
    if (expected.type === "advisor") {
      expect(card).not.toMatch(/>做项目<|科研资源|信任度/);
      expect(buttons[0]).toContain('data-action="advisor-project"');
      expect(buttons[0]).toContain('class="rel-action-label">做纵向</span>');
      expect(buttons[0]).toContain('class="rel-action-cost">SAN-4</span>');
      expect(card).toContain('aria-label="科研经费"');
      expect(card).toContain('<strong aria-label="科研经费">4</strong>');
      expect(buttons[0]).not.toContain("disabled");
    } else {
      if (fellow) {
        expect(headers[0]).toMatch(/^<div class="rel-progress-header">\s*<span class="rel-detail-label"[^>]*>.*协作进度<\/span>/);
        expect(headers[0]).toContain(`<span class="rel-progress-val">${expected.fraction}</span>`);
      } else {
        expect(headers[0]).toMatch(/^<div class="rel-progress-header">\s*<button/);
        expect(headers[0]).toMatch(new RegExp(`</button>\\s*<span class="rel-progress-val">${expected.fraction}</span>\\s*</div>$`));
      }
      if (fellow) expect(card).toContain('role="progressbar" aria-label="协作进度"');
      expect(card).toContain(`class="rel-progress-fill task cooperation" style="width:${fellow ? 15 : 25}%"`);
      expect(card.match(/class="rel-progress-bar"/g)).toHaveLength(1);
      expect(buttons[0]).toMatch(new RegExp(`<span class="rel-action-label">${expected.action}</span>\\s*<span class="rel-action-cost">${cost}</span>`));
      expect(buttons[0]?.replace(/<[^>]*>/g, "")).not.toMatch(/[（）]|本月已用/);
      if (!fellow) expect(headers[0]).toContain(buttons[0]);
    }

    if (fellow) {
      expect(buttons[0]).toContain('data-action="relationship-task"');
      expect(buttons[0]).not.toMatch(/disabled|deferred/);
      expect(card).not.toContain('满100自动互助');
    }
    if (expected.type !== "advisor") {
      const endButton = card.match(/<button[^>]*data-action="end-relationship"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
      expect(endButton).toContain('data-relationship-id=');
      expect(endButton).toContain('class="rel-end-compact"');
    }
    expect(state).toEqual(stateBeforeRender);
  });

  it.each(["beautiful", "smart"] as const)("renders three live %s lover routes with separate actions and reward previews", (type) => {
    const state = createRelationshipCardTestState();
    state.loverState.type = type;
    state.eventQueue = [];
    state.player.money = 20;
    state.player.san = 20;
    const before = structuredClone(state);
    const card = getRelationshipCardHtml(renderApp(state), "lover");
    const labels = ["玩耍", "学习", "购物"];
    const progressValues = [25, 60, 95];
    expect(card).toContain("rel-card-lover");
    expect(card).toContain('data-rel-type-pill="lover"');
    expect(card).toContain('<strong class="rel-name">林知远</strong>');
    expect(card).toMatch(/科研<\/span>\s*<strong class="rel-detail-value">7\/20<\/strong>/);
    expect(card).toMatch(/亲密<\/span>\s*<strong class="rel-detail-value">4\/20<\/strong>/);
    expect(card).toContain('data-action="end-relationship" data-relationship-id="lover"');
    expect(card.match(/role="progressbar"/g)).toHaveLength(3);
    for (const [index, route] of LOVER_ROUTES.entries()) {
      const row = card.split(`data-lover-route="${route}"`)[1]?.split('</button>')[0] ?? "";
      const button = row.match(/<button[^>]*>[\s\S]*$/)?.[0] ?? "";
      const cost = getLoverRouteCost(state, route);
      expect(row).toContain(`>${labels[index]}</span>`);
      expect(row).toContain(`aria-valuenow="${progressValues[index]}"`);
      expect(row).toContain(`style="width:${progressValues[index]}%"`);
      expect(row).toContain(`${progressValues[index]}/100`);
      expect(row).toContain('data-relationship-tooltip data-tooltip=');
      expect(row).toContain("下次满100");
      expect(row).toContain("下次满100");
      expect(row).toContain(getLoverNextReward(state, route).replace("永久idea、实验、写作各+1分", "论文三项分数永久+1"));
      expect(row).toContain('data-relationship-tooltip data-tooltip=');
      expect(button).toContain(`data-action="lover-${route}"`);
      expect(button).toContain(`class="rel-action-label">${labels[index]}</span>`);
      expect(button).not.toContain("约会·");
      if (cost.money > 0) expect(button).toContain(`金币-${cost.money}`);
      if (cost.san > 0) expect(button).toContain(`SAN-${cost.san}`);
      expect(button).not.toMatch(/disabled|data-relationship-id|data-route|data-payload/);
    }
    expect(card).not.toMatch(/待定|待开放|本月已用|关系积累|rel-paper-section/);
    expect(state).toEqual(before);
  });

  it.each([0, 1, 2, 3])("shows the next lover reward after %s completed cycles without changing progress", (completed) => {
    const state = createRelationshipCardTestState();
    for (const route of LOVER_ROUTES) state.loverProgressState.routes![route].completed = completed;
    const before = structuredClone(state);
    const card = getRelationshipCardHtml(renderApp(state), "lover");
    for (const route of LOVER_ROUTES) {
      const row = card.split(`data-lover-route="${route}"`)[1]?.split('</button>')[0] ?? "";
      expect(row).toContain("下次满100");
      expect(row).toContain(getLoverNextReward(state, route).replace("永久idea、实验、写作各+1分", "论文三项分数永久+1"));
      expect(card).not.toContain('rel-lover-reward-ticker');
    }
    expect(state).toEqual(before);
  });

  it.each(["taskUsedThisMonth", "lastDateTotalMonths"] as const)("disables every lover date and hides every cost after the shared limit via %s", (field) => {
    const state = createRelationshipCardTestState();
    if (field === "taskUsedThisMonth") state.loverProgressState.taskUsedThisMonth = true;
    else state.loverProgressState.lastDateTotalMonths = state.totalMonths;
    const card = getRelationshipCardHtml(renderApp(state), "lover");
    const buttons = card.match(/<button[^>]*data-action="lover-[^"]+"[^>]*>[\s\S]*?<\/button>/g) ?? [];
    expect(buttons).toHaveLength(3);
    buttons.forEach((button) => {
      expect(button).toContain('disabled aria-disabled="true"');
      expect(button).not.toMatch(/rel-action-cost|金币-|SAN-|本月已用/);
      expect(button).toContain("下月可再次约会");
    });
  });

  it.each([
    { money: 0, san: 20, blocked: [true, false, true] },
    { money: 20, san: 0, blocked: [false, true, false] },
  ])("disables only unaffordable lover dates with money $money and SAN $san", ({ money, san, blocked }) => {
    const state = createRelationshipCardTestState();
    state.eventQueue = [];
    state.player.money = money;
    state.player.san = san;
    const card = getRelationshipCardHtml(renderApp(state), "lover");
    LOVER_ROUTES.forEach((route, index) => {
      const button = card.match(new RegExp(`<button[^>]*data-action="lover-${route}"[^>]*>[\\s\\S]*?</button>`))?.[0] ?? "";
      expect(button).not.toBe("");
      expect(button.includes('disabled aria-disabled="true"')).toBe(blocked[index]);
      expect(button).toContain('class="rel-action-cost"');
    });
  });

  it("renders absent lover route fields without mutating state and restores dates in a later month", () => {
    const state = createRelationshipCardTestState();
    state.eventQueue = [];
    state.player.money = 20;
    state.player.san = 20;
    delete state.loverProgressState.routes;
    delete state.loverProgressState.giftCoupons;
    state.loverProgressState.lastDateTotalMonths = state.totalMonths - 1;
    const before = structuredClone(state);
    const html = renderApp(state, createDefaultAccountProfile(), { activeTalentTab: "relation" });
    const card = getRelationshipCardHtml(html, "lover");
    const buttons = card.match(/<button[^>]*data-action="lover-[^"]+"[^>]*>/g) ?? [];
    expect(buttons).toHaveLength(3);
    buttons.forEach((button) => expect(button).not.toContain("disabled"));
    expect(card).not.toMatch(/NaN|undefined/);
    expect(getTalentCardHtml(html, "lover")).toContain("恋人");
    expect(getTalentCardHtml(html, "lover")).not.toMatch(/NaN|undefined/);
    expect(state).toEqual(before);
  });

  it("shows the relationship talent lover rewards with advisor-style pagination", () => {
    const state = createRelationshipCardTestState();
    const card = getTalentCardHtml(renderApp(state, createDefaultAccountProfile(), { activePlayTab: "talent", activeTalentTab: "relation" }), "lover");
    expect(card).toContain("恋人");
    expect(card).toContain('<strong class="talent-item-title">恋人</strong>');
    expect(card).toContain('<span>玩耍奖励</span>');
    expect(card).toContain('data-ui-lover-reward-page="1"');
    state.loverProgressState.routes = { play: { progress: 12, completed: 4 }, study: { progress: 60, completed: 5 }, shopping: { progress: 20, completed: 7 } };
    for (const [page, reward] of [[0, "SAN上限"], [1, "科研能力"], [2, "免单券"]] as const) {
      const updated = getTalentCardHtml(renderApp(state, undefined, { activeTalentTab: "relation", loverRewardPage: page }), "lover");
      expect(updated).toMatch(new RegExp(`<div class="talent-item-metric is-current">\\s*<span>${reward}</span>`));
      expect(updated.match(/class="talent-item-metric is-current"/g)).toHaveLength(1);
    }
  });

  it.each(["senior", "peer", "junior", "lover"] as const)("keeps the %s annual result in the activity tooltip without another footer row", (type) => {
    const state = createRelationshipCardTestState();
    state.year = 2;
    state.month = 1;
    state.totalMonths = 13;
    const profile = type === "lover" ? state.loverProgressState : state.fellowProgressState.find((fellow) => fellow.type === type)!;
    profile.monthlyActivity = "九月项目进度 +10";
    profile.annualResearchActivity = "第1学年末：科研 +0（抵抗2）<记录>；原始奖励：自然成长 +2";
    const before = structuredClone(state);
    const card = getRelationshipCardHtml(renderApp(state), type);
    expect(card.match(/class="rel-monthly-activity"/g)).toHaveLength(1);
    expect(card).toContain("九月项目进度 +10");
    const activityRow = card.match(/<div class="rel-monthly-activity">[\s\S]*?<\/div>/)?.[0] ?? "";
    expect(activityRow).toContain('data-relationship-tooltip');
    expect(activityRow).toContain('tabindex="0"');
    expect(activityRow).toContain('最近年度成长：第1学年末：科研 +0（抵抗2）&lt;记录&gt;');
    expect(activityRow).not.toContain('原始奖励');
    expect(activityRow).not.toContain('<记录>');
    expect(card).not.toContain('rel-annual-activity');
    expect(getRelationshipCardHtml(renderApp(state), "advisor")).not.toContain("最近年度成长");
    expect(state).toEqual(before);
    delete profile.annualResearchActivity;
    expect(getRelationshipCardHtml(renderApp(state), type)).not.toContain("最近年度成长");
  });

  it("shows the mentor's monthly activity in the card footer", () => {
    const state = createRelationshipCardTestState();
    state.advisorProgressState.monthlyActivity = "推进纵向项目 +10";
    const before = structuredClone(state);
    const card = getRelationshipCardHtml(renderApp(state), "advisor");
    expect(card).toContain('>纵向+10</span>');
    expect(card).toContain('class="rel-activity-history"');
    expect(card).toContain('data-tooltip="推进纵向项目 +10"');
    expect(card).not.toContain('rel-card-footnote');
    expect(card).toContain('满100：经费+50，每人发2.5金劳务费');
    expect(card).toContain('科研积累+10%，你的论文写作协作+10；同学论文写作协作+10');
    const help = getHelpText({ activePlayTab: "relationship" });
    expect(help).toContain('同学也会自动推进项目');
    expect(help).toContain('若没有可修改论文，写作协作奖励会各暂存一次');
    expect(help).not.toContain('满100结项：横向增加经费并发劳务费');
    expect(card.indexOf('class="rel-monthly-activity"')).toBeGreaterThan(card.indexOf('data-action="advisor-project"'));
    expect(state).toEqual(before);
  });

  it("keeps long lover automatic rewards compact with their complete effects in a tooltip", () => {
    const state = createRelationshipCardTestState();
    const activity = "玩耍进度 +9，学习进度 +4；" + "条满奖励：亲密 +1、SAN +6、论文帮助已就绪；".repeat(4);
    state.loverProgressState.monthlyActivity = activity;
    const card = getRelationshipCardHtml(renderApp(state), "lover");
    const row = card.match(/<div class="rel-monthly-activity">[\s\S]*?<\/div>/)?.[0] ?? "";
    expect(row).toContain(`data-tooltip="${activity}"`);
    expect(row).toContain('tabindex="0"');
    expect(row).toContain("玩耍+9｜学习+4");
    expect(row).not.toContain("…</span>");
    expect(state.loverProgressState.monthlyActivity).toBe(activity);
  });

  it.each([0, 2])("omits routine salary %s from the single activity footer", (amount) => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState.find((profile) => profile.type === "peer")!;
    fellow.monthlySalaryPaid = amount;
    fellow.lastSalaryTotalMonths = state.totalMonths;
    const card = getRelationshipCardHtml(renderApp(state), "peer");
    expect(card).not.toContain("本月领薪");
    expect(card.match(/class="rel-monthly-activity"/g)).toHaveLength(1);
    fellow.lastSalaryTotalMonths = state.totalMonths - 1;
    expect(getRelationshipCardHtml(renderApp(state), "peer")).not.toContain("本月领薪");
  });

  it("adds current-month paper support details to the existing fellow activity row", () => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState.find((profile) => profile.type === "peer")!;
    fellow.monthlyActivity = "论文实验 +3";
    fellow.monthlySupportActivity = "获得导师指导《论文》：写作 +10；帮助你完善论文：idea +5";
    fellow.lastSupportTotalMonths = state.totalMonths;
    const card = getRelationshipCardHtml(renderApp(state), "peer");
    expect(card).toContain("实验+3｜论文帮助</span>");
    expect(card).toContain('data-tooltip="论文实验 +3\n获得导师指导《论文》：写作 +10；帮助你完善论文：idea +5"');
    expect(card.match(/class="rel-monthly-activity"/g)).toHaveLength(1);
    fellow.lastSupportTotalMonths = state.totalMonths - 1;
    const later = getRelationshipCardHtml(renderApp(state), "peer");
    expect(later).not.toContain("获得导师指导《论文》");
    expect(later).not.toContain("｜论文帮助</span>");
  });

  it("prioritizes current-month registration in the existing footer and preserves full action details", () => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState.find((profile) => profile.type === "peer")!;
    fellow.monthlyPublicationCosts = { totalMonths: state.totalMonths, registration: 2, journal: 0, sharedTravel: 0 };
    fellow.monthlyActivity = "协作进度 +2，订阅Claude 2（自费 -2），论文打磨，论文实验 +4（经费 -3），投稿CVPR2024";
    fellow.monthlySalaryPaid = 1;
    fellow.lastSalaryTotalMonths = state.totalMonths;
    const card = getRelationshipCardHtml(renderApp(state), "peer");
    const footer = card.match(/<div class="rel-monthly-activity">([\s\S]*?)<\/div>/)?.[1] ?? "";
    expect(footer).toMatch(/>注册经费-2｜/);
    expect(footer).not.toContain("同会差旅");
    expect(footer).not.toContain("同学会议只按");
    const help = getHelpText({ activePlayTab: "relationship" });
    expect(help).toContain("一作注册费由导师支付");
    expect(help).toContain("找人代贴不参加活动");
    expect(card).toContain("订阅Claude 2（自费 -2）");
    expect(card).not.toContain("本月领薪");
    expect(card.match(/class="rel-monthly-activity"/g)).toHaveLength(1);
    fellow.monthlyPublicationCosts.totalMonths -= 1;
    expect(getRelationshipCardHtml(renderApp(state), "peer")).not.toContain("注册经费-2");
  });

  it.each([
    { cap: 4, reward: 0 },
    { cap: 5, reward: 1 },
    { cap: 20, reward: 2 },
  ])("caps the player's inheritance preview at their own research limit $cap", ({ cap, reward }) => {
    const state = createRelationshipCardTestState();
    state.player.research = 4;
    state.researchCapacityState = { baseCap: cap, jointTrainingCitationCapBonus: 0, otherCapBonus: 0 };
    state.fellowProgressState = state.fellowProgressState.map((profile) => ({ ...profile, research: 7 }));
    const before = structuredClone(state);
    const card = getTalentCardHtml(renderApp(state, createDefaultAccountProfile(), {
      activePlayTab: "talent", activeTalentTab: "relation",
    }), "lab-mutual-growth");
    expect(card).toContain(`<strong>+${reward}</strong>`);
    expect(card).toContain("含导师、不含恋人；详见人际提示");
    expect(getHelpText({ activePlayTab: "relationship" })).toContain("玩家只获传承，受自身科研上限限制");
    expect(getHelpText({ activePlayTab: "relationship" })).toContain("与传承合并后逐点抵抗，上限20");
    expect(state).toEqual(before);
  });

  it.each(["senior", "junior", "peer"] as const)("keeps $type cooperation controls separate from the activity footer", (type) => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState.find((profile) => profile.type === type)!;
    fellow.monthlyActivity = "推进论文实验，导师指导论文";
    const card = getRelationshipCardHtml(renderAppWithAnimations(state), type);
    const target = type === "senior" ? "idea" : type === "peer" ? "随机项" : "实验";
    expect(card).toContain(`帮你论文${target}+7，你帮对方最低项+1`);
    const bar = card.match(/<div class="rel-progress-bar"[^>]*>/)?.[0] ?? "";
    expect(bar).toContain('role="progressbar" aria-label="协作进度"');
    expect(bar).toContain('aria-valuemin="0" aria-valuemax="100" aria-valuenow="15"');
    expect(card).toContain('data-relationship-tooltip data-tooltip="主动推进+1～6，每月自动推进+4');
    expect(card).toContain(`满100：${getFellowRoleLabel(fellow.type, fellow.gender)}帮你论文${target}+7`);
    expect(bar).not.toContain('title=');
    const academic = card.match(/<div class="rel-header-main">([\s\S]*?)<\/div>/)?.[1] ?? "";
    expect(academic).toContain('每学年末（8月）科研+2，并参与实验室传承');
    const help = getHelpText({ activePlayTab: "relationship" });
    expect(help).toContain('传承原始奖励为科研+⌊n/2⌋');
    expect(help).toContain('n是科研比自己高的其他实验室成员人数，导师计1人，恋人不计');
    expect(help).toContain('同学另有自然成长+2，与传承合并后逐点抵抗，上限20');
    expect(academic).not.toMatch(/累计一作|篇时科研/);
    expect(academic).toContain('data-tooltip-align="right"');
    expect(card).not.toContain('class="rel-known-time"');
    expect(card).not.toContain('与你共同署名的论文中稿，默契+1（上限20）');
    expect(card).toContain('data-action="relationship-task"');
    expect(card).not.toContain('rel-card-footnote');
    expect(card).toContain('>推进实验｜导师指导论文</span>');
    expect(card.indexOf('class="rel-monthly-activity"')).toBeGreaterThan(card.indexOf('data-action="relationship-task"'));
  });

  it("keeps each project bar and its action bound to the same project", () => {
    const state = createRelationshipCardTestState();
    state.advisorProgressState.funding = 0;
    state.eventQueue = [];
    state.advisorProgressState.horizontalProgress = 37.75;
    state.advisorProgressState.verticalProgress = 82.5;
    state.player.research = 6.75;
    const card = getRelationshipCardHtml(renderAppWithAnimations(state), "advisor");
    for (const [type, progress, action] of [["horizontal", 37, "advisor-project"], ["vertical", 82, "advisor-project"]] as const) {
      const row = card.split(`data-advisor-project="${type}"`)[1]?.split('</button>')[0] ?? "";
      expect(row).toContain(`aria-valuenow="${progress}"`);
      expect(row).toContain(`data-animate-bar="person:advisor:${type}:progress" style="width:${progress}%"`);
      expect(row).toContain(`data-action="${action}" data-project-type="${type}"`);
      expect(row).toContain('data-relationship-tooltip data-tooltip=');
      expect(row).toContain("主动推进+6～11");
      expect(row).not.toMatch(/37\.75|82\.5|推进\+6\.75/);
      const help = getHelpText({ activePlayTab: "relationship" });
      expect(help).toContain('同学也会自动推进项目');
      expect(help).not.toContain('横向基础SAN-5');
      expect(row).not.toMatch(/横向需经费|经费&gt;0/);
      expect(row).not.toContain('disabled aria-disabled="true"');
      expect(row).toContain(type === "horizontal" ? '满100：经费+50，每人发2.5金劳务费' : '满100：科研积累+10%，你的论文写作协作+10；同学论文写作协作+10');
    }
  });

  it("shows the lover's settled monthly activity separately from the next rewards", () => {
    const state = advanceLoverMonth(createRelationshipCardTestState());
    const card = getRelationshipCardHtml(renderApp(state), "lover");
    expect(card).not.toContain('rel-lover-reward-ticker');
    expect(card).toContain('>玩耍+2｜学习+4</span>');
    expect(card.indexOf('class="rel-monthly-activity"')).toBeGreaterThan(card.indexOf('data-action="lover-shopping"'));
  });

  it.each(["beautiful", "smart"] as const)("shows the %s lover's monthly automatic progress in label tooltips", (type) => {
    const state = createRelationshipCardTestState();
    state.loverState.type = type;
    state.loverProgressState.intimacy = 9;
    const before = structuredClone(state);
    const card = getRelationshipCardHtml(renderApp(state), "lover");
    for (const route of LOVER_ROUTES) {
      const row = card.split(`data-lover-route="${route}"`)[1]?.split('</button>')[0] ?? "";
      const label = row.match(/<span class="rel-detail-label"[^>]*>/)?.[0] ?? "";
      const bar = row.match(/<div class="rel-progress-bar"[^>]*>/)?.[0] ?? "";
      expect(label).toContain('data-relationship-tooltip');
      expect(label).toContain('下次满100：');
      expect(bar).not.toContain('data-tooltip');
      if (route === "shopping") {
        expect(label).toContain('每月自动推进+0');
        expect(label).toContain('主动推进+14');
      } else {
        const preferred = type === "beautiful" ? "play" : "study";
        const passiveGain = route === preferred ? 8 : 4;
        expect(label).toContain(`每月自动推进+${passiveGain}`);
        expect(label).toContain(`主动推进+${route === "play" ? 7 : 4}`);
        expect(label).not.toContain(`每月自动推进+${route === preferred ? 4 : 8}`);
      }
    }
    expect(state).toEqual(before);
  });

  it.each(["beautiful", "smart"] as const)("keeps the %s lover's cohort in the header and attributes in the second row", (type) => {
    const state = createRelationshipCardTestState();
    state.loverState.type = type;
    for (const [year, degree, label] of [[1, "master", "第一年硕士"], [3, "master", "第三年硕士"], [3, "phd", "第三年博士"], [6, "phd", "第六年博士"]] as const) {
      state.year = year;
      state.degree = degree;
      const before = structuredClone(state);
      const card = getRelationshipCardHtml(renderAppWithAnimations(state), "lover");
      const header = card.match(/<div class="rel-header-main">([\s\S]*?)<\/div>/)?.[1] ?? "";
      const academic = card.match(/<div class="rel-fellow-academic-row rel-attributes-row">([\s\S]*?)<\/div>/)?.[1] ?? "";
      expect(card.match(/class="rel-fellow-academic-row rel-attributes-row"/g)).toHaveLength(1);
      expect(header).toContain(label);
      expect(header).toContain('data-tooltip="每学年末（8月）科研+2"');
      expect(header).toContain('tabindex="0"');
      expect(header).toMatch(/data-rel-type-pill="lover"[\s\S]*rel-name[\s\S]*rel-lover-trait[\s\S]*rel-academic-label/);
      expect(header).not.toContain('rel-detail-item');
      expect(academic).not.toMatch(/rel-academic-label|rel-research-score|rel-wallet|rel-ai-label/);
      expect(academic.match(/class="rel-detail-item"/g)).toHaveLength(2);
      expect(academic.match(/class="rel-detail-value"/g)).toHaveLength(2);
      expect(card).not.toMatch(/rel-known-time|known-months|认识<strong/);
      expect(card).toContain('data-animate-key="person:lover:4:林知远:research"');
      expect(card).toContain('data-animate-key="person:lover:4:林知远:intimacy"');
      expect(card.indexOf('rel-fellow-academic-row')).toBeLessThan(card.indexOf('rel-lover-routes'));
      expect(card.indexOf('rel-monthly-activity')).toBeGreaterThan(card.indexOf('rel-lover-routes'));
      expect(state).toEqual(before);
    }
  });

  it.each([0, 1, 2])("shows all next lover rewards in focusable progress tooltips at cycle %s", (completed) => {
    const state = createRelationshipCardTestState();
    for (const route of LOVER_ROUTES) state.loverProgressState.routes![route].completed = completed;
    const card = getRelationshipCardHtml(renderAppWithAnimations(state), "lover");
    const labels = [...card.matchAll(/<span class="rel-detail-label"[^>]*data-relationship-tooltip[^>]*>/g)].map((match) => match[0]);
    expect(labels).toHaveLength(3);
    for (const [index, route] of LOVER_ROUTES.entries()) {
      expect(labels[index]).toContain(`下次满100：${getLoverNextReward(state, route).replace("永久idea、实验、写作各+1分", "论文三项分数永久+1")}`);
      expect(labels[index]).toContain('tabindex="0"');
      expect(labels[index]).toContain('aria-description=');
    }
    expect(card).not.toMatch(/rel-card-footnote|data-ui-lover-reward-step|rel-lover-reward-track/);
  });

  it.each([false, true])("shows concrete lover talent rules with active relationship %s", (active) => {
    const state = createRelationshipCardTestState();
    state.loverState.active = active;
    state.loverProgressState.active = active;
    state.loverProgressState.giftCoupons = 2;
    const card = getTalentCardHtml(renderApp(state, createDefaultAccountProfile(), { activeTalentTab: "relation" }), "lover");
    expect(card).toContain(`class="talent-item talent-item-row ${active ? "is-active" : "is-inactive"} talent-rule-card"`);
    expect(card).not.toMatch(/待定|待开放/);
    expect(card).toContain("恋人");
    expect(card).toContain('<strong class="talent-item-title">恋人</strong>');
    expect(card).toContain('<span>玩耍奖励</span>');
    expect(card).toContain('data-ui-lover-reward-page="1"');
    expect(card).toContain(active ? "已激活" : "未激活");
    expect(card.includes('class="talent-item-metric is-current"')).toBe(active);
  });

  it.each(["advisor", "senior", "junior", "peer", "lover"] as const)("keeps the %s action cost consistent with its monthly limit", (type) => {
    const state = createRelationshipCardTestState(true);
    const unusedHtml = renderApp(createRelationshipCardTestState(), createDefaultAccountProfile());
    const html = renderApp(state, createDefaultAccountProfile());
    const card = getRelationshipCardHtml(html, type);
    const unusedCard = getRelationshipCardHtml(unusedHtml, type);
    const taskButton = card.match(/<button class="btn-sm rel-action-btn(?: rel-cooperation-btn)?"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";

    if (type === "advisor") {
      expect(card).toEqual(unusedCard);
      expect(taskButton).toContain('data-action="advisor-project"');
      expect(taskButton).toContain("SAN-4");
      expect(taskButton).not.toContain("disabled");
    } else if (type === "lover") {
      expect(taskButton).toMatch(/<span class="rel-action-label">玩耍<\/span>\s*<\/button>$/);
      expect(taskButton).toContain('disabled aria-disabled="true"');
      expect(taskButton).not.toMatch(/rel-action-cost|SAN-|金币-/);
      expect(taskButton).toContain('data-action="lover-play"');
      expect(card).not.toContain(">交流</button>");
    } else {
      expect(taskButton).toMatch(/<span class="rel-action-label">科研协作<\/span>\s*<\/button>$/);
      expect(taskButton).not.toMatch(/rel-action-cost|本月已用|SAN/);
      expect(taskButton).toContain('disabled aria-disabled="true"');
      expect(taskButton).not.toContain('data-gameplay-status="deferred"');
      expect(card).not.toMatch(/relationship-chat|relationship-collaborate/);
    }
    expect(card.match(/<div class="rel-progress-note">[^<]*<\/div>/g)).toEqual(unusedCard.match(/<div class="rel-progress-note">[^<]*<\/div>/g));
    expect(card.match(/<span class="rel-progress-val">[^<]*<\/span>/g)).toEqual(unusedCard.match(/<span class="rel-progress-val">[^<]*<\/span>/g));
  });

  it.each([
    { toPlayer: undefined, toFellow: undefined },
    { toPlayer: null, toFellow: null },
    { toPlayer: 0, toFellow: undefined },
    { toPlayer: undefined, toFellow: 0 },
    { toPlayer: 12, toFellow: null },
    { toPlayer: null, toFellow: 19 },
    { toPlayer: 0, toFellow: 0 },
    { toPlayer: 12, toFellow: 19 },
  ])("keeps pending help $toPlayer/$toFellow without a standalone status row or manual controls", ({ toPlayer, toFellow }) => {
    const state = createRelationshipCardTestState();
    state.eventQueue = [];
    state.player.research = 3;
    state.papers = [];
    state.fellowPapers = undefined;
    const fellow = state.fellowProgressState.find((profile) => profile.type === "junior")!;
    fellow.research = 7;
    fellow.pendingHelpToPlayer = toPlayer;
    fellow.pendingHelpToFellow = toFellow;
    const before = structuredClone(state);
    const card = getRelationshipCardHtml(renderApp(state), "junior");
    expect(card).not.toMatch(/rel-help-status|满100自动互助|待自动帮助|class="rel-actions"/);
    expect(card).toContain('role="progressbar" aria-label="协作进度"');
    expect(card.match(/data-action="relationship-task"/g)).toHaveLength(1);
    expect(card.match(/class="rel-progress-bar"/g)).toHaveLength(1);
    expect(card).not.toMatch(/relationship-chat|relationship-collaborate|data-fellow-collaboration-paper|<select|免费推进|关系积累|undefined/);
    expect(card).toContain("暂无在研论文");
    expect(card.match(/<button[^>]*data-action="relationship-task"[^>]*>/)?.[0]).not.toContain("disabled");
    expect(card).not.toContain("生效时的科研");
    expect(state).toEqual(before);
  });

  it.each([
    { toPlayer: 12, toFellow: null },
    { toPlayer: null, toFellow: 19 },
    { toPlayer: 12, toFellow: 19 },
  ])("keeps cooperation available during review with pending help $toPlayer/$toFellow", ({ toPlayer, toFellow }) => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState.find((profile) => profile.type === "junior")!;
    fellow.pendingHelpToPlayer = toPlayer;
    fellow.pendingHelpToFellow = toFellow;
    state.fellowPapers = [{ ...createDraftPaper(1, 0), leadAuthorId: fellow.id, status: "reviewing", reviewMonthsLeft: 2 }];
    state.papers = [{ ...createDraftPaper(1, 1), status: "reviewing", reviewMonthsLeft: 1 }];
    const before = structuredClone(state);
    const card = getRelationshipCardHtml(renderApp(state), "junior");
    const reviewStatus = card.match(/<div class="rel-paper-review-status is-reviewing">[\s\S]*?<\/div>/)?.[0] ?? "";

    expect(reviewStatus).toContain("审稿中");
    expect(reviewStatus).toContain("剩余 2 月");
    expect(card).toMatch(/<div class="rel-paper-section"[^>]*>\s*<div class="rel-paper-title-block">[\s\S]*?<\/div>\s*<div class="rel-paper-review-status is-reviewing">[\s\S]*?<\/div>\s*<\/div>\s*<div class="rel-progress-section rel-resource-row">[\s\S]*<\/article>$/);
    expect(card).not.toContain("paper-score-strip");
    expect(card).not.toMatch(/relationship-chat|relationship-collaborate|<select|rel-help-status|待自动帮助/);
    expect(card).toContain('role="progressbar" aria-label="协作进度"');
    expect(card.match(/<button[^>]*data-action="relationship-task"[^>]*>/)?.[0]).not.toContain("disabled");
    expect(state).toEqual(before);
  });

  it.each([
    { type: "senior", role: "师兄／师姐", target: "idea", cardTarget: "idea" },
    { type: "junior", role: "师弟／师妹", target: "实验", cardTarget: "实验" },
    { type: "peer", role: "同门", target: "随机一项", cardTarget: "随机项" },
  ] as const)("explains automatic targeting for $type in sidebar help and card tooltips", ({ type, role, target, cardTarget }) => {
    const state = createRelationshipCardTestState();
    const html = renderApp(state);
    const card = getRelationshipCardHtml(html, type);
    const hint = getHelpText({ activePlayTab: "relationship" });

    const collaboration = getPlayHelpContext({ activePlayTab: "relationship" }).pages.find((page) => page.title === "同学协作");
    expect(collaboration).toBeDefined();
    const rows = [...collaboration!.body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((row) =>
      [...row[1]!.matchAll(/<t[hd]>(.*?)<\/t[hd]>/g)].map((cell) => cell[1]));
    expect(rows.filter((row) => row[0] === role)).toEqual([[role, target]]);
    expect(hint).toContain("满100互助，加分为⌊帮助者科研⌋");
    expect(hint).toContain("你帮同学最低项，同学随机选你的论文");
    expect(hint).toContain("无可修改论文时，双方各暂存一次帮助");
    expect(card).toContain(`帮你论文${cardTarget}+7，你帮对方最低项+1`);
    expect(hint).toContain("审稿中的论文仍可协作");
    expect(hint).toContain("审稿3个月");
    expect(hint).toContain("自动推进使用实际默契");
    expect(card).toContain('role="progressbar" aria-label="协作进度"');
    expect(html).not.toContain("先选你的受助论文");
  });

  it.each([[0, 0], [0, 7], [7, 0], [7, 12]] as const)("preserves help snapshots from player research %s and fellow research %s after research changes", (playerResearch, fellowResearch) => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState.find((profile) => profile.type === "junior")!;
    state.player.research = playerResearch;
    fellow.research = fellowResearch;
    fellow.pendingHelpToPlayer = fellowResearch;
    fellow.pendingHelpToFellow = playerResearch;
    state.papers = [createDraftPaper(1, 0)];
    state.fellowPapers = [{ ...createDraftPaper(1, 1), leadAuthorId: fellow.id }];
    const before = structuredClone(state);
    const card = getRelationshipCardHtml(renderApp(state), "junior");

    expect(card).not.toMatch(/rel-help-status|待自动帮助|满100自动互助/);
    expect(card).toContain('role="progressbar" aria-label="协作进度"');
    expect(card.match(/<button[^>]*data-action="relationship-task"[^>]*>/)?.[0]).not.toContain("disabled");
    expect(state).toEqual(before);

    state.player.research = 12;
    fellow.research = 19;
    const updatedCard = getRelationshipCardHtml(renderApp(state), "junior");
    expect(updatedCard).not.toMatch(/rel-help-status|待自动帮助|满100自动互助/);
    expect(updatedCard).toContain('role="progressbar" aria-label="协作进度"');
    expect(updatedCard).toMatch(/<span class="rel-detail-label">科研<\/span>\s*<strong class="rel-detail-value">19\/20<\/strong>/);
    expect(updatedCard).not.toContain("生效时的科研");
    expect(fellow.pendingHelpToPlayer).toBe(fellowResearch);
    expect(fellow.pendingHelpToFellow).toBe(playerResearch);
  });

  it.each(["missing", "draft", "reviewing", "journal-reviewing"] as const)("allows every fellow to advance cooperation with %s manuscripts", (status) => {
    const state = createRelationshipCardTestState();
    state.player.san = 100;
    state.player.research = 7.9;
    state.papers = status === "missing" ? [] : [{ ...createDraftPaper(1, 0), status }];
    state.fellowPapers = status === "missing" ? [] : state.fellowProgressState.map((profile, index) => ({
      ...createDraftPaper(1, index + 1), leadAuthorId: profile.id, status,
    }));
    const before = structuredClone(state);
    const html = renderApp(state);

    for (const type of ["senior", "junior", "peer"] as const) {
      const card = getRelationshipCardHtml(html, type);
      const buttons = card.match(/<button[^>]*data-action="relationship-task"[^>]*>/g) ?? [];
      expect(buttons).toHaveLength(1);
      expect(buttons[0]).not.toContain("disabled");
      expect(card).toMatch(/rel-progress-header[^>]*>[\s\S]*?<button[^>]*data-action="relationship-task"/);
      expect(buttons[0]).not.toContain("title=");
      expect(card).not.toMatch(/relationship-chat|relationship-collaborate|<select|关系积累/);
      if (status === "draft") {
        expect(card).toContain('class="paper-score-strip rel-paper-scores"');
        expect(card).not.toContain("rel-paper-review-status");
      }
    }
    expect(state).toEqual(before);
  });

  it("escapes names and paper titles without a manual paper selector", () => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState.find((profile) => profile.type === "senior")!;
    const unsafe = '<img src=x onerror="alert(1)"> & 学友';
    const escaped = '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; 学友';
    fellow.name = unsafe;
    fellow.pendingHelpToPlayer = 12;
    state.fellowPapers = [{ ...createDraftPaper(1, 0), title: unsafe, leadAuthorId: fellow.id }];
    const before = structuredClone(state);
    const card = getRelationshipCardHtml(renderApp(state), "senior");

    expect(card).toContain(`<strong class="rel-name">${escaped}</strong>`);
    expect(card).toContain(`<strong class="paper-title">${escaped}</strong>`);
    expect(card).not.toContain(unsafe);
    expect(card).not.toMatch(/<select|<option|paper-collaborator-avatar/);
    expect(state).toEqual(before);
  });

  it.each([false, true])("shows player participation %s and rejection history after fellow paper heat", (participated) => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState.find((profile) => profile.type === "junior")!;
    state.fellowPapers = [{
      ...createDraftPaper(1, 0), leadAuthorId: fellow.id, rejectionCount: 3,
      collaborators: participated ? [{ id: "player", name: "张明" }] : [],
    }];
    const card = getRelationshipCardHtml(renderApp(state), "junior");
    if (participated) {
      expect(card).toContain('title="你已参与这篇论文"');
      expect(card).toMatch(/热度 ×[\d.]+<\/span>\s*<span[^>]*paper-participation-badge[^>]*>✅<\/span><span[^>]*paper-rejection-badge[^>]*>rej×3<\/span>/);
    } else {
      expect(card).not.toContain("paper-participation-badge");
      expect(card).toMatch(/热度 ×[\d.]+<\/span>\s*<span[^>]*paper-rejection-badge[^>]*>rej×3<\/span>/);
    }
  });

  it.each([undefined, 0, 2])("shows rejection count %s only when positive on player manuscripts and published details", (rejectionCount) => {
    const state = createEnrolledTestState();
    const paper = { ...createPublishedPaper(0, "拒稿记录", "A", 30, 0), rejectionCount };
    state.papers = [paper];
    const html = renderApp(state);
    if (rejectionCount) {
      expect(html).toContain('title="已被拒稿 2 次"');
      expect(html).toMatch(/热度 ×[\d.]+<\/span>\s*<span[^>]*paper-rejection-badge[^>]*>rej×2<\/span>/);
      expect(html).toMatch(/<span>热度<span[^>]*paper-rejection-badge[^>]*>rej×2<\/span><\/span>/);
    } else {
      expect(html).not.toContain("paper-rejection-badge");
    }
  });

  it("shows fixed fellow topic badges after the paper title and review status instead of scores without publication history", () => {
    const state = createRelationshipCardTestState();
    const fellow = state.fellowProgressState.find((profile) => profile.type === "junior")!;
    const paper = {
      ...createDraftPaper(1, 0), leadAuthorId: fellow.id, leadAuthorName: fellow.name,
      idea: 15, experiment: 21, writing: 32, collaborationScores: { idea: 5, experiment: 1, writing: 2 },
    };
    const published = {
      ...createPublishedPaper(1, '<已发表> & "论文"', "A", 100, 12),
      leadAuthorId: fellow.id, submittedMonth: 3, submittedYear: 1,
    };
    const coauthored = { ...published, id: "coauthored", title: "合作成果", nonFirstAuthor: true };
    state.fellowPapers = [{ ...paper, status: "reviewing", reviewMonthsLeft: 2, target: "A", submittedMonth: 3, submittedYear: 1 }, published];
    state.externalPublications = [coauthored, { ...published, id: "unrelated", title: "其他同学的论文", leadAuthorId: "another-fellow" }];
    const card = getRelationshipCardHtml(renderApp(state), "junior");
    const titleBlock = card.match(/<div class="rel-paper-title-block">([\s\S]*?)<\/div>/)?.[1] ?? "";
    const paperSection = card.match(/<div class="rel-paper-section"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/)?.[1] ?? "";
    const reviewStatus = paperSection.match(/<div class="rel-paper-review-status is-reviewing">([\s\S]*)$/)?.[1] ?? "";
    const researchTopic = getFellowResearchTopic(fellow);
    const conference = getConferenceInfo(3, "A", 1);

    expect(titleBlock).toContain(`<strong class="paper-title">${paper.title}</strong>`);
    expect(titleBlock).toContain('class="paper-topic-tag"');
    expect(titleBlock).toContain(researchTopic.topicLabel);
    expect(titleBlock).toMatch(/class="paper-heat-badge(?: [^"]*)?"/);
    expect(titleBlock).toContain(`热度 ×${researchTopic.heatMultiplier.toFixed(2)}`);
    expect(titleBlock).not.toMatch(/方向：|title="发表前衰减/);
    expect(titleBlock).not.toContain("paper-participation-badge");
    expect(titleBlock).toMatch(/<\/strong>\s*<span class="paper-topic-meta">/);
    expect(card).not.toContain("rel-topic-row");
    expect(paperSection).not.toMatch(/paper-score-strip|paper-own-score-strip|paper-collaboration-score-strip|<small>idea<\/small>|自身/);
    expect(conference).not.toBeNull();
    expect(reviewStatus).toContain(`<span class="paper-card-status is-reviewing">A类 · ${conference!.name}审稿中</span>`);
    expect(reviewStatus).toContain('<span class="rel-paper-review-total">总分 68</span>');
    expect(reviewStatus).toContain('<span class="paper-review-remaining">剩余 2 月</span>');
    expect(paperSection).toMatch(/<div class="rel-paper-title-block">[\s\S]*?<\/div>\s*<div class="rel-paper-review-status is-reviewing">/);
    expect(card).not.toMatch(/当前论文|paper-collaborator-avatar|审稿剩余|下月：|已发表|引用 24/);
    expect(card).not.toContain("合作成果");
    expect(card).not.toContain("你为共同作者");
    expect(card).not.toContain("其他同学的论文");
  });

  it("reflects seasonal and relationship buff costs and disables only unaffordable discussion", () => {
    const state = createRelationshipCardTestState();
    state.eventQueue = [];
    state.month = 9;
    state.player.san = 0;
    state.buffs = createDebugBuffs().filter((buff) => buff.relationshipOperationSanDelta);
    const fellow = state.fellowProgressState.find((profile) => profile.type === "senior")!;
    const cost = getFellowDiscussionSanCost(state, fellow);
    const card = getRelationshipCardHtml(renderApp(state), "senior");
    const paidButton = card.match(/<button[^>]*data-action="relationship-task"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(cost).toBeGreaterThan(0);
    expect(paidButton).toContain(`SAN不足，需要${cost}`);
    expect(paidButton).toContain(`class="rel-action-cost">SAN-${cost}</span>`);
    expect(paidButton).toContain('disabled aria-disabled="true"');
    expect(card).not.toMatch(/满100自动互助|rel-help-status/);
    expect(card).toContain('role="progressbar" aria-label="协作进度"');
  });

  it("allows paid task progress while a blocking event is due", () => {
    const state = createRelationshipCardTestState();
    const card = getRelationshipCardHtml(renderApp(state), "junior");
    const buttons = card.match(/<button[^>]*data-action="relationship-task"[^>]*>/g) ?? [];

    expect(buttons).toHaveLength(1);
    buttons.forEach((button) => {
      expect(button).not.toContain("请先处理本月事件");
      expect(button).not.toContain('disabled aria-disabled="true"');
    });
  });

  it("keeps zero-month lover attributes below the identity header without an unavailable-action alert", () => {
    const state = createRelationshipCardTestState();
    state.fellowProgressState = state.fellowProgressState.map((profile) => ({ ...profile, startTotalMonths: state.totalMonths }));
    state.loverState.startTotalMonths = state.totalMonths;
    state.loverProgressState.canInteract = false;
    const html = renderApp(state, createDefaultAccountProfile());

    (["advisor", "senior", "junior", "peer", "lover"] as const).forEach((type) => {
      const card = getRelationshipCardHtml(html, type);
      const meta = card.match(/<div class="rel-card-meta">([\s\S]*?)<\/div>/)?.[1] ?? "";
      const attributes = card.match(/<div class="rel-detail-row">([\s\S]*?)<\/div>/)?.[1] ?? "";
      if (type === "advisor") expect(card).not.toMatch(/rel-known-time|rel-card-meta/);
      else if (type === "lover") {
        const header = card.match(/<div class="rel-header-main">([\s\S]*?)<\/div>/)?.[1] ?? "";
        const details = card.match(/<div class="rel-fellow-academic-row rel-attributes-row">([\s\S]*?)<\/div>/)?.[1] ?? "";
        expect(header).toContain('第一年硕士');
        expect(details).not.toContain('第一年硕士');
        expect(details).not.toMatch(/认识|known-months/);
        expect(details).toContain('7/20');
        expect(details).toContain('4/20');
        expect(meta).not.toContain('rel-known-time');
      }
      else {
        expect(card).not.toContain('class="rel-known-time"');
        expect(card).toContain('class="rel-fellow-academic-row rel-attributes-row"');
        expect(meta).toContain('aria-label="停止合作"');
      }
      expect(attributes).not.toContain("rel-known-time");
      expect(attributes).not.toContain("认识时间");
      expect(card).not.toContain("rel-card-alert");
    });
  });

  it("escapes custom advisor, fellow and lover names inside the redesigned identity header", () => {
    const state = createRelationshipCardTestState();
    const name = '<img src=x onerror="alert(1)"> & 学友';
    const escapedName = '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; 学友';
    state.selectedAdvisorName = name;
    state.fellowProgressState = state.fellowProgressState.map((profile) => ({ ...profile, name }));
    state.loverState.name = name;
    const html = renderApp(state, createDefaultAccountProfile());

    (["advisor", "senior", "junior", "peer", "lover"] as const).forEach((type) => {
      const card = getRelationshipCardHtml(html, type);
      const suffix = type === "advisor" ? " 🎓 讲师" : "";
      expect(card).toContain(`<strong class="rel-name">${escapedName}${suffix}</strong>`);
      expect(card).not.toContain("<img");
      expect(card).not.toContain(name);
      expect(card.match(/class="rel-card-meta"/g) ?? []).toHaveLength(type === "advisor" ? 0 : 1);
    });
  });

  it.each(["beautiful", "smart"] as const)("separates the %s lover trait from its relationship badge and persistent name", (type) => {
    const state = createRelationshipCardTestState();
    state.loverState = activateLover(type, 4, "male");
    const expectedName = state.loverState.name;
    const trait = type === "beautiful" ? "活泼" : "聪慧";
    const before = structuredClone(state);
    const account = createDefaultAccountProfile();
    const random = vi.spyOn(Math, "random");

    try {
      for (let repaint = 0; repaint < 3; repaint += 1) {
        const card = getRelationshipCardHtml(renderApp(state, account, { activePlayTab: "relationship" }), "lover");
        expect(card).toContain('data-rel-type-pill="lover">恋人</span>');
        const traitTag = card.match(/<span class="rel-type rel-lover-trait"[\s\S]*?<\/span>/)?.[0] ?? "";
        expect(traitTag).toContain(`>${trait}</span>`);
        expect(traitTag).toContain('data-relationship-tooltip');
        expect(traitTag).toContain('tabindex="0"');
        expect(traitTag).not.toMatch(/<button|data-action|role="button"/);
        expect(traitTag).toContain(type === "beautiful" ? "初始亲密+3" : "初始科研+3");
        expect(traitTag).not.toMatch(/年级×2|初始亲密基础|自然成长|实验室传承/);
        expect(traitTag).toContain(type === "beautiful" ? "每月玩耍2次、学习1次，每次推进⌊亲密/2⌋" : "每月学习2次、玩耍1次，每次推进⌊亲密/2⌋");
        expect(card).toContain(`<strong class="rel-name">${expectedName}</strong>`);
        expect(card.indexOf('rel-name')).toBeLessThan(card.indexOf('rel-lover-trait'));
        expect(card.indexOf('rel-lover-trait')).toBeLessThan(card.indexOf('rel-academic-label'));
        expect(card).not.toContain(`<strong class="rel-name">${trait}</strong>`);
        expect(card).not.toContain(`data-rel-type-pill="lover">${trait}恋人</span>`);
      }
      expect(state).toEqual(before);
      expect(random).not.toHaveBeenCalled();
    } finally {
      random.mockRestore();
    }
  });

  it.each([undefined, "   "])("renders stable full-name fallbacks for unnamed fellows and lovers with input %j", (name) => {
    const state = createRelationshipCardTestState();
    state.fellowProgressState = state.fellowProgressState.map((profile) => ({ ...profile, name }));
    state.loverState.name = name;
    const before = structuredClone(state);
    const account = createDefaultAccountProfile();
    const random = vi.spyOn(Math, "random");

    try {
      for (let repaint = 0; repaint < 3; repaint += 1) {
        const html = renderApp(state, account, { activePlayTab: "relationship" });
        for (const profile of state.fellowProgressState) {
          const expectedName = pickStableRandomName(`fellow:${profile.id}`);
          expect(getFellowName(profile)).toBe(expectedName);
          expect(getRelationshipCardHtml(html, profile.type)).toContain(`<strong class="rel-name">${expectedName}</strong>`);
        }
        const loverCard = getRelationshipCardHtml(html, "lover");
        expect(loverCard).toContain(`<strong class="rel-name">${getLoverName(state.loverState)}</strong>`);
        expect(loverCard).toContain('data-rel-type-pill="lover">恋人</span>');
        expect(loverCard).toContain('>聪慧</span>');
      }
      expect(state).toEqual(before);
      expect(random).not.toHaveBeenCalled();
    } finally {
      random.mockRestore();
    }
  });

  it("activates advisor promotion only when the advisor relationship exists", () => {
    const admitted = createEnrolledTestState();
    expect(admitted.relationshipState.advisorCount).toBe(1);
    const unassigned = {
      ...admitted,
      relationshipState: { ...admitted.relationshipState, advisorCount: 0 },
    };
    for (const state of [unassigned, admitted]) {
      const active = state.relationshipState.advisorCount > 0;
      const html = renderApp(state, undefined, { activePlayTab: "talent", activeTalentTab: "relation" });
      const card = getTalentCardHtml(html, "advisor");
      expect(card).toContain(`class="talent-item talent-item-row ${active ? "is-active" : "is-inactive"} talent-rule-card"`);
      expect(card).toContain(active ? "已激活" : "未激活");
      expect(card).toContain('data-ui-advisor-salary-start="1"');
      expect(card).toContain("横向经费");
      expect(card).toContain("劳务费");
      expect(card).not.toMatch(/硕士工资|博士工资/);
    }
  });

  it.each([false, true])("shows joint-training numbers with active=%s and keeps formulas in help", (active) => {
    const state = createEnrolledTestState();
    state.totalCitations = 850;
    state.conferenceEncounterState.bigBullCooperation = active;
    if (active) state.conferenceEncounterState.jointTrainingReward = {
      mentorId: "render-mentor", mentorName: "林老师", ideaBonus: 5, writingBonus: 5, capBonus: 2,
    };
    state.researchCapacityState.jointTrainingCitationCapBonus = active ? 2 : 0;
    const card = getTalentCardHtml(renderApp(state, undefined, { activeTalentTab: "relation" }), "joint-training");
    expect(card).toContain(active ? "已激活" : "未激活");
    expect(card).toContain(active ? "接受时奖励已固定" : "会场合作获邀");
    for (const label of ["想 idea", "写论文"]) {
      expect(card).toMatch(new RegExp(`<span>${label}</span>\\s*<strong>\\+${active ? "5" : "4～6"}</strong>`));
    }
    expect(card).toMatch(new RegExp(`<span>${active ? "科研上限" : "预计上限"}</span>\\s*<strong>\\+${active ? "2" : "4～6"}</strong>`));
    expect(card).not.toMatch(/实验|待定|200|300/);
    const help = getHelpText({ activePlayTab: "talent", activeTalentTab: "relation" });
    expect(help).toContain("科研上限加成使用邀请时的总引用计算，接受时不重算");
    expect(help).toContain("想idea和写论文获得同一档位的永久加分");
    expect(getHelpText({ activePlayTab: "relationship" })).toContain("第3次及以后合作时，科研≥12可收到联培邀请");
    expect(help).toContain("每月按当时已发表的一作A类论文篇数重新计算");
    expect(help).not.toContain("由谈薪确定");
  });

  it("shows rank-specific meeting attendance and shared event growth values", () => {
    const state = createEnrolledTestState();
    state.eventCounters = { ...state.eventCounters, terrariaCount: 2, magicTowerCount: 9, rocoCount: 3, teachersDayErrandCount: 2 };
    for (let page = 0; page < 6; page += 1) {
      const advisor = renderRelationTalentCard(state, "advisor", { advisorSalaryStartIndex: page });
      expect(advisor).toContain("组会/团建到场");
      expect(advisor).toContain(`${60 - page * 10}%`);
      expect(advisor.match(/class="talent-item-metric"/g)).toHaveLength(6);
    }
    for (const [page, name, value] of [[0, "泰拉瑞亚", "-2"], [1, "魔塔50层", "-0"], [2, "洛克王国世界", "80%"]] as const) {
      const ui = { activePlayTab: "talent", activeTalentTab: "growth", gameGrowthPage: page } as const;
      const full = renderAppWithAnimations(state, undefined, ui);
      const card = renderRelationTalentCard(state, "game-growth", ui);
      expect(card.trim()).toBe(getTalentCardHtml(full, "game-growth"));
      expect(card).toContain(name);
      expect(card).toContain(`<strong>${value}</strong>`);
      expect(card).toContain("data-ui-game-growth-page");
      const paperMastery = getTalentCardHtml(full, "paper-mastery");
      expect(paperMastery).toContain("论文熟手");
      expect(paperMastery).toContain("下一篇一作：永久想idea +1分");
      expect(full).not.toContain("errand-growth");
      expect(full).not.toContain("跑腿熟手");
    }
  });

  it("renders each relationship talent page identically in isolation and in the full panel", () => {
    const state = createEnrolledTestState();
    const before = structuredClone(state);
    for (const [cardId, pageKey, pages] of [
      ["advisor", "advisorSalaryStartIndex", 6],
      ["lover", "loverRewardPage", 3],
      ["internship", "internshipPage", 2],
    ] as const) {
      for (let page = 0; page < pages; page += 1) {
        const uiState = { activePlayTab: "talent", activeTalentTab: "relation", [pageKey]: page } as const;
        const fullPanel = renderAppWithAnimations(state, undefined, uiState);
        const card = renderRelationTalentCard(state, cardId, uiState);
        expect(card.trim()).toBe(getTalentCardHtml(fullPanel, cardId));
        expect(card.match(/data-talent-item-id=/g)).toHaveLength(1);
      }
    }
    expect(state).toEqual(before);
  });

  it("keeps the relationship header aligned to the single-card layout", () => {
    let state = createAdmittedTestState();
    state = dispatchAction(state, "next-month");

    const html = renderApp(state, createDefaultAccountProfile());
    const relationshipSection = html.match(/id="relationship-section"[^>]*>([\s\S]*?)<\/div>\s*<\/section>/)?.[1] ?? "";

    expect(relationshipSection).not.toContain('class="rel-helper-actions is-empty"');
    expect(relationshipSection).toContain('id="rel-card-grid"');
    expect((relationshipSection.match(/class="rel-card /g) ?? [])).toHaveLength(6);
    expect(relationshipSection).not.toContain('class="rel-helper-chip"');
    expect(relationshipSection).not.toContain("data-rel-helper-action=");
  });

  it.each([false, true])("omits relationship debug tools from the main HTML (pre-enrollment: %s)", (preEnrollment) => {
    const state = preEnrollment
      ? dispatchAction(createInitialState(), "start-game", { roleId: "normal" })
      : createEnrolledTestState();
    const html = renderApp(state, createDefaultAccountProfile(), { activePlayTab: "relationship" });
    expect(html).not.toContain('id="debug-bottom-bar"');
    expect(html).not.toContain('class="debug-tool-btn"');
    expect(html).not.toContain('data-action="debug-add-relationship"');
    expect(html).not.toContain("data-debug-relationship-type=");
    for (const label of ["新增师兄/师姐", "新增师弟/师妹", "新增同门", "新增恋人"]) {
      expect(html).not.toContain(label);
    }

    const relationshipSection = html.match(/<section[^>]*data-tab-panel="relationship"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? "";
    if (preEnrollment) {
      expect(relationshipSection.trim()).toBe('<div class="section-empty play-module-lock-state">入学后开放</div>');
      expect(relationshipSection).not.toContain('data-action=');
    } else {
      expect(relationshipSection).toContain('id="rel-card-grid"');
    }
    expect(relationshipSection).not.toContain('data-action="debug-add-relationship"');
    expect(relationshipSection).not.toContain("data-debug-relationship-type=");
    expect(html).not.toContain("rel-add-actions");
    expect(html).not.toContain("data-relationship-add-type=");
  });

  it.each<{ ui: PlayRenderUiState; key: string }>([
    { ui: {}, key: "events" },
    { ui: { activePlayTab: "workstation" }, key: "workstation" },
    { ui: { activePlayTab: "research" }, key: "research" },
    { ui: { activePlayTab: "relationship" }, key: "relationship" },
    { ui: { activePlayTab: "shop" }, key: "shop:ai" },
    { ui: { activePlayTab: "shop", activeShopTab: "coffee" }, key: "shop:coffee" },
    { ui: { activePlayTab: "shop", activeShopTab: "gear" }, key: "shop:gear" },
    { ui: { activePlayTab: "shop", activeShopTab: "life" }, key: "shop:life" },
    { ui: { activePlayTab: "shop", activeShopTab: "rest" }, key: "shop:rest" },
    { ui: { activePlayTab: "talent" }, key: "talent:character" },
    { ui: { activePlayTab: "talent", activeTalentTab: "relation" }, key: "talent:relation" },
    { ui: { activePlayTab: "talent", activeTalentTab: "equip" }, key: "talent:equip" },
    { ui: { activePlayTab: "talent", activeTalentTab: "growth" }, key: "talent:growth" },
    { ui: { activePlayTab: "talent", activeTalentTab: "publication" }, key: "talent:publication" },
    { ui: { activePlayTab: "settings" }, key: "settings" },
  ])("renders only the active $key help page in the right rail without center tips", ({ ui, key }) => {
    const state = dispatchAction(createAdmittedTestState(), "next-month");
    const context = getPlayHelpContext(ui);
    const html = renderApp(state, createDefaultAccountProfile(), ui);
    const rail = html.match(/<aside class="play-right-rail\b[\s\S]*?<\/aside>/)?.[0] ?? "";
    const center = html.slice(html.indexOf('class="play-center-column'), html.indexOf('<aside class="play-right-rail'));

    expect(context.key).toBe(key);
    if (ui.activePlayTab === "settings" || (ui.activePlayTab === "talent" && ui.activeTalentTab !== "publication" && ui.activeTalentTab !== "relation" && ui.activeTalentTab !== "growth")) {
      expect(context.pages).toHaveLength(0);
      expect(html).not.toMatch(/class="play-help-(?:area|panel|toggle)/);
      return;
    }
    expect(context.pages.length).toBeGreaterThan(0);
    expect(html.match(/class="play-help-panel\b/g) ?? []).toHaveLength(1);
    expect(rail).toContain(`data-help-context="${key}"`);
    expect(rail).toContain('data-help-page-index="0"');
    expect(rail).toContain(`data-help-page-count="${context.pages.length}"`);
    expect(rail.match(/class="play-help-body\b/g) ?? []).toHaveLength(1);
    expect(rail).toContain(`<strong class="play-help-topic">💡 ${context.pages[0]!.title}</strong>`);
    const header = rail.match(/<div class="play-help-header">([\s\S]*?)<\/div>/)?.[1] ?? "";
    expect(header).toContain('<nav class="play-help-pagination"');
    expect(header).toContain('</nav>');
    expect(rail.indexOf('</nav>')).toBeLessThan(rail.indexOf('class="play-help-body'));
    if (context.pages[0]!.expandable) {
      expect(rail).toContain(`<div class="play-help-summary">${context.pages[0]!.summary}</div>`);
      expect(rail).toContain('<details class="play-help-details">');
      expect(rail).not.toMatch(/<details[^>]*\bopen\b/);
    } else {
      expect(rail).toContain('class="play-help-content"');
      expect(rail).not.toMatch(/<details[^>]*\bopen\b/);
      if (!context.pages[0]!.summary) expect(rail).not.toContain('class="play-help-summary"');
    }
    expect(rail).toContain(context.pages[0]!.body);
    context.pages.slice(1).forEach((page) => {
      expect(html).not.toContain(page.body);
    });
    expect(center).toContain('class="center-main-panel');
    expect(center).not.toContain(context.pages[0]!.body);
    expect(center).not.toMatch(/panel-tip-note|workstation-notes|research-mechanism-notes|rel-gameplay-note|publication-talent-tip|play-help-body/);
    expect(html).not.toContain("out-of-game-role-portrait");
    expect(rail).toMatch(/<button[^>]*data-ui-help-page="-1"[^>]*disabled/);
    if (context.pages.length === 1) {
      expect(rail).toMatch(/<button[^>]*data-ui-help-page="1"[^>]*disabled/);
    }
  });

  it.each([
    { activePlayTab: "workstation" },
    { activePlayTab: "research" },
    { activePlayTab: "relationship" },
    { activePlayTab: "talent", activeTalentTab: "relation" },
  ] as const)("paginates every $activePlayTab help page with absolute destinations and preserves other contexts", (contextUi) => {
    const state = createAdmittedTestState();
    const context = getPlayHelpContext(contextUi);
    expect(context.pages.length).toBeGreaterThan(1);
    if (contextUi.activePlayTab !== "talent") expect(context.pages.some((page) => page.expandable === true)).toBe(true);
    expect(context.pages.some((page) => !page.expandable)).toBe(true);

    context.pages.forEach((page, index) => {
      const ui: PlayRenderUiState = {
        ...contextUi,
        helpPageByContext: { workstation: 1, research: 2, relationship: 3, "talent:relation": 4, [context.key]: index },
      };
      const before = structuredClone(ui);
      const html = renderApp(state, createDefaultAccountProfile(), ui);
      const panel = html.match(/<section class="play-help-panel\b[\s\S]*?<\/section>/)?.[0] ?? "";
      expect(html).toContain(`data-help-context="${context.key}"`);
      expect(html).toContain(`data-help-page-index="${index}"`);
      expect(html).toContain(page.body);
      expect(html.match(/class="play-help-topic"/g) ?? []).toHaveLength(1);
      if (page.expandable) {
        expect(panel).toContain(`<div class="play-help-summary">${page.summary}</div>`);
        expect(panel).toContain('<details class="play-help-details">');
        expect(panel).not.toMatch(/<details[^>]*\bopen\b/);
      } else {
        expect(panel).toContain('class="play-help-content"');
        expect(panel).not.toMatch(/<details[^>]*\bopen\b/);
        if (!page.summary) expect(panel).not.toContain('class="play-help-summary"');
      }
      const previous = html.match(/<button[^>]*aria-label="上一条提示"[^>]*>/)?.[0] ?? "";
      const next = html.match(/<button[^>]*aria-label="下一条提示"[^>]*>/)?.[0] ?? "";
      expect(previous).toContain(`data-ui-help-page="${index - 1}"`);
      expect(next).toContain(`data-ui-help-page="${index + 1}"`);
      expect(previous.includes("disabled")).toBe(index === 0);
      expect(next.includes("disabled")).toBe(index === context.pages.length - 1);
      context.pages.filter((_, otherIndex) => otherIndex !== index).forEach((otherPage) => {
        expect(html).not.toContain(otherPage.body);
      });
      expect(ui).toEqual(before);
    });
  });

  it.each([-3, 1.9, 999, Number.NaN, Number.POSITIVE_INFINITY])("clamps the saved help page %s before rendering", (requested) => {
    const context = getPlayHelpContext({ activePlayTab: "workstation" });
    const expectedIndex = requested === 1.9 ? 1 : requested === 999 ? context.pages.length - 1 : 0;
    const html = renderApp(createAdmittedTestState(), createDefaultAccountProfile(), {
      activePlayTab: "workstation",
      helpPageByContext: { workstation: requested, research: 2 },
    });
    expect(html).toContain(`data-help-page-index="${expectedIndex}"`);
    expect(html).toContain(context.pages[expectedIndex]!.body);
  });

  it.each([false, true])("reflects the mobile help disclosure state %s", (isHelpOpen) => {
    const html = renderApp(createAdmittedTestState(), createDefaultAccountProfile(), { isHelpOpen });
    expect(html).toContain(`class="play-help-panel${isHelpOpen ? " is-open" : ""}"`);
    expect(html).toMatch(new RegExp(`data-ui-help-toggle[^>]*aria-controls="play-help-panel"[^>]*aria-expanded="${isHelpOpen}"`));
    expect(html).toContain('data-ui-help-toggle aria-label="收起小提示"');
  });

  it("filters transient blocked hints out of the game log panel", () => {
    let state = createAdmittedTestState();
    state = dispatchAction(state, "next-month");
    state = {
      ...state,
      log: [
        { id: "blocked-hint", month: 1, text: "必须先处理待办事件。" },
        ...state.log,
      ],
    };

    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).not.toContain("必须先处理待办事件。");
    expect(html).toContain("正式入学，研究生生涯开始了。");
  });

  it("hides old routine paper logs while retaining monthly SAN and money sources", () => {
    const base = createAdmittedTestState();
    const html = renderApp({ ...base, log: [
      { id: "new", month: base.totalMonths, text: "科研：在论文槽 1 开启旧题目" },
      { id: "discard", month: base.totalMonths, text: "丢弃论文：旧题目" },
      { id: "decay", month: base.totalMonths, text: "论文时效：旧题目：idea -1" },
      { id: "monthly", month: base.totalMonths, text: "月初结算：自动恢复 SAN +1｜学生工资 金币 +1｜冬季 SAN -1" },
    ] });
    const log = html.split('id="log-content"')[1]!.split('</section>')[0]!;
    expect(log).not.toContain("旧题目");
    for (const source of ["月初结算", "自动恢复", "学生工资", "冬季", "SAN +1", "金币 +1", "SAN -1"]) {
      expect(log).toContain(source);
    }
  });

  it("renders completed event logs as compact title and result summaries", () => {
    let state = createAdmittedTestState();
    state = {
      ...state,
      log: [
        { id: "teacher-idea", month: 1, text: "教师节：你发了教师节祝福，导师分享了一个想法，下次想 idea +3。" },
        { id: "teacher-errand", month: 1, text: "教师节：你被叫去财务处跑腿，SAN -3。" },
        { id: "advisor-growth", month: 1, text: "导师科研：科研积累 +2，科研经费 -1。" },
        { id: "advisor-horizontal", month: 1, text: "做横向：SAN -5，科研经费 +1。" },
        { id: "graduation-requirement", month: 1, text: "读研之始：毕业要求已经写进培养方案。" },
      ],
    };

    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).toContain('<div class="event"><span class="log-entry-title">教师节</span></div>');
    expect(html).toContain('<div class="result">你发了教师节祝福，导师分享了一个想法，下次想 <span class="log-value-change is-positive">idea +3</span>。</div>');
    expect(html).toContain('<div class="result">你被叫去财务处跑腿，<span class="log-value-change is-negative">SAN -3</span>。</div>');
    expect(html).toContain('<span class="log-value-change is-positive">科研积累 +2</span>');
    expect(html).toContain('<span class="log-value-change is-negative">科研经费 -1</span>');
    expect(html).toContain('<span class="log-value-change is-positive">科研经费 +1</span>');
    expect(html).toMatch(/class="log-entry">\s*<div class="event"><span class="log-entry-title">读研之始<\/span><\/div>\s*<div class="result">/);
  });

  it("makes only event-linked log entries openable", () => {
    const state = {
      ...createAdmittedTestState(),
      eventHistory: [{
        id: "teachers-day-history",
        chainId: "teachers-day",
        source: "fixed" as const,
        completedAtTotalMonths: 1,
        completedAtYear: 1,
        completedAtMonth: 1,
        stages: [{
          title: "教师节",
          description: "送出礼物。",
          choices: [{ id: "tea", label: "茶叶", outcome: "导师收下。" }],
          selectedChoiceId: "tea",
        }],
      }],
      log: [
        { id: "event-log", month: 1, text: "教师节：茶叶：导师收下了茶叶。", eventHistoryId: "teachers-day-history" },
        { id: "system-log", month: 1, text: "月初结算：SAN +1。" },
      ],
    };

    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).toContain('class="log-entry event-history-log-entry" type="button" data-ui-open-event-history-id="teachers-day-history"');
    expect(html).toContain('<div class="event"><span class="log-entry-title">教师节：茶叶</span></div>');
    expect(html).toContain('<div class="result">导师收下了茶叶。</div>');
    expect(html).not.toContain('茶叶：导师收下了茶叶');
    expect(html).toMatch(/<div class="log-entry[^"]*">\s*<div class="event"><span class="log-entry-title">月初结算<\/span><\/div>\s*<div class="result">/u);
  });

  it("keeps the event timeline visible beneath an open event", () => {
    const state = {
      ...createAdmittedTestState(),
      eventQueue: [createEventQueueItem({
        id: "open-event",
        title: "当前事件",
        description: "需要处理的事件。",
        source: "random" as const,
        blocking: true,
        deadlineMonths: 0,
        chainId: "open-event",
        stage: "act1" as const,
        choices: [{ id: "continue", label: "继续", outcome: "完成。", effects: {} }],
      }, 1)],
      log: [{ id: "existing-log", month: 1, text: "上月记录：SAN +1。" }],
    };

    const html = renderApp(state, createDefaultAccountProfile(), {
      isEventContentOpen: true,
      activeEventId: "open-event",
    });

    expect(html).toContain('class="event-content-box"');
    expect(html).toContain('class="event-log-panel log-panel"');
    expect(html).toContain("上月记录");
    expect(html.indexOf('class="event-timeline-track"')).toBeLessThan(html.indexOf('class="event-content-box"'));
    expect(html.indexOf('class="event-content-box"')).toBeLessThan(html.indexOf('class="log-content event-log-content"'));
  });

  it("keeps structured log results in one compact strip", () => {
    const state = {
      ...createAdmittedTestState(),
      log: [{
        id: "admission-summary",
        month: 1,
        text: "读研之始：你加入课题组。\n待遇：硕士 1 金币/月\n科研分：C 类 +1",
      }],
    };

    const html = renderApp(state, createDefaultAccountProfile());

    expect(html.match(/class="log-result-line"/g)).toHaveLength(3);
    expect(html.match(/class="log-result-divider"/g)).toHaveLength(2);
    expect(html).toContain('<span class="log-result-line">你加入课题组。</span>');
    expect(html).toContain('<span class="log-result-line">待遇：硕士 1 金币/月</span>');
    expect(html).toContain('<span class="log-result-line">科研分：C 类 +1</span>');
  });

  it("gives title-only logs the same readable title treatment", () => {
    const state = {
      ...createAdmittedTestState(),
      log: [{ id: "system-only", month: 1, text: "操作已完成。" }],
    };

    const html = renderApp(state, createDefaultAccountProfile());

    expect(html).toContain('<span class="log-entry-title log-entry-title-only">操作已完成。</span>');
  });

  it("renders every log entry in the selected month", () => {
    let state = createAdmittedTestState();
    state = {
      ...state,
      year: 1,
      month: 1,
      totalMonths: 1,
      log: Array.from({ length: 15 }, (_, index) => ({
        id: `complete-log-${index}`,
        month: 1,
        text: `完整日志 ${index + 1}`,
      })),
    };

    const html = renderApp(state, createDefaultAccountProfile());
    expect(html.match(/class="log-entry"/g)).toHaveLength(15);
    expect(html).toContain("完整日志 1");
    expect(html).toContain("完整日志 15");
  });

  it("appends a standalone ending timeline page and retains browsing with a frozen calendar", () => {
    const state = {
      ...createAdmittedTestState(),
      phase: "finished" as const,
      ending: "master" as const,
      graduationScoreTarget: 1,
      totalResearchScore: 1,
      eventQueue: [],
    };

    const html = renderApp(state, createDefaultAccountProfile());
    expect(html).toContain('data-phase="finished"');
    expect(html).toContain('<h2 id="ending-title">硕士毕业</h2>');
    expect(html).not.toContain('class="ending-result-row"');
    expect(html).toContain('data-action="settle-and-return"');
    expect(html).toContain('data-action="reset-game"');
    expect(html).toContain("data-ui-ending-page");
    expect(html).toContain("data-ui-close-ending-content");
    expect(html).not.toContain('id="log-content"');
    expect(html).toContain("play-left-rail");
    expect(html).toContain("play-right-rail");
    expect(html).toContain('data-ui-play-tab="events"');
    expect(html).toContain('data-ui-play-tab="research"');
    expect(html).toContain('data-ui-play-tab="workstation"');
    const nextMonth = html.match(/<button\b[^>]*data-action="next-month"[^>]*>/)?.[0] ?? "";
    expect(nextMonth).toMatch(/\sdisabled(?:\s|>)/);
    expect(nextMonth).toContain('aria-disabled="true"');
    expect(html).not.toContain('data-action="force-next-month"');
    const monthly = renderApp(state, createDefaultAccountProfile(), { activeLogPage: state.totalMonths });
    expect(monthly).toContain('id="log-content"');
    expect(monthly).not.toContain('data-ending="master"');
  });

  it("previews mentor assignment only before the first PhD September", () => {
    const base = {
      ...createAdmittedTestState(),
      degree: "phd" as const,
      phdStartYear: 3,
      year: 2,
      month: 12,
      totalMonths: 24,
      eventQueue: [],
    };
    expect(buildFutureTodoPreviewItems(base).map((item) => item.title)).toContain("指导新生");
    expect(buildFutureTodoPreviewItems({ ...base, year: 3, month: 12, totalMonths: 36 }).map((item) => item.title)).not.toContain("指导新生");
    expect(buildFutureTodoPreviewItems({ ...base, degree: "master", phdStartYear: null }).map((item) => item.title)).not.toContain("指导新生");
  });

  it.each([2, 3])("previews year %s transfer and VALSE together in May and removes transfer from June", (year) => {
    const state = { ...createAdmittedTestState(), degree: "master" as const,
      year, month: 8, totalMonths: (year - 1) * 12 + 8, eventQueue: [] };
    const april = buildFutureTodoPreviewItems(state);
    expect(april.filter((item) => item.title === "转博抉择")).toEqual([
      expect.objectContaining({ monthsLater: 1 }),
    ]);
    expect(april.filter((item) => item.title === "领域年会")).toEqual([
      expect.objectContaining({ monthsLater: 1 }),
    ]);
    const may = { ...state, month: 9, totalMonths: state.totalMonths + 1 };
    expect(buildFutureTodoPreviewItems(may).some((item) => item.title === "转博抉择")).toBe(false);
    expect(buildFutureTodoPreviewItems({ ...state, degree: "phd", maxMonths: 70 })
      .some((item) => item.title === "转博抉择")).toBe(false);
  });
});
