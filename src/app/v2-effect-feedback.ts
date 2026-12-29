import { formatAttributeDetail, roundAttribute } from "../core/v2-attribute-format";
import { previewPlayerAttributeChange } from "../core/v2-player-attributes";
import { getPendingReadingIdeaBonus } from "../core/v2-reading-system";
import type { GameState } from "../core/v2-types";

/** Compare committed state only. Loading a save or just changing tabs isn't a new read. */
export function getReadingFeedback(before: GameState, after: GameState) {
  if (before.phase !== "playing" || after.phase !== "playing"
    || before.conferenceLocationSeed !== after.conferenceLocationSeed || before.selectedRoleId !== after.selectedRoleId
    || before.totalMonths !== after.totalMonths || before.readingState.readCount > after.readingState.readCount) return null;

  const delta = getPendingReadingIdeaBonus(after) - getPendingReadingIdeaBonus(before);
  if (!delta) return null;
  const count = after.readingState.readCount;
  const milestones = Math.floor(count / 10) - Math.floor(before.readingState.readCount / 10);
  const manual = after.buffs.some(buff =>
    buff.id === `read-paper-idea-${after.totalMonths}-${count}` && buff.source === "看论文");
  let limit = "";
  // Use the existing deterministic tier/cap quote only for a manual milestone.
  // An event might have changed research independently of its automatic reads.
  if (delta > 0 && manual && milestones > 0) {
    const change = previewPlayerAttributeChange(before, "research", milestones);
    if (roundAttribute(after.player.research - before.player.research) === change.effectiveChange) {
      limit = change.cappedCount ? "已触顶"
        : change.resistedCount > 0 ? `抵抗 ${formatAttributeDetail(change.resistedCount)}` : "";
    }
  }
  return { delta, limit, manual: manual && count > before.readingState.readCount };
}

export function createEffectFeedback(root: HTMLElement, clearSource: () => void) {
  let previous: GameState | undefined;
  const close = (restoreFocus: boolean) => {
    const selected = root.querySelector<HTMLButtonElement>(".effect-chip.is-selected");
    if (!selected) return;
    clearSource();
    if (restoreFocus) selected.focus({ preventScroll: true });
  };
  root.addEventListener("keydown", event => {
    if (event.key === "Escape" && event.target instanceof Element && event.target.closest("#new-effect-panel")) close(true);
  });
  root.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest(".effect-source-dismiss")) close(true);
    else if (window.matchMedia("(max-width: 820px)").matches && !event.target.closest("#new-effect-panel")) close(false);
  });

  return (state: GameState, animate: boolean): void => {
    const panel = root.querySelector<HTMLElement>("#new-effect-panel");
    const before = previous;
    previous = state;
    if (!panel) return;
    panel.classList.add("has-source-overlay");
    if (!animate || !before || document.hidden) return;
    const feedback = getReadingFeedback(before, state);
    if (!feedback) return;
    const section = panel.querySelector<HTMLElement>("#new-effect-section-single");
    const idea = section?.querySelector<HTMLElement>('[data-effect-id^="next-action:action:idea:bonus-"]');
    const highlight = idea ?? section;
    if (!highlight) return;
    const pulse = feedback.delta > 0 ? "is-reading-gain" : "is-reading-used";
    highlight.classList.add(pulse);
    window.setTimeout(() => highlight.classList.remove(pulse), 1100);
    // Short screens can have all of the left rail scrolled out of view.
    // Repeat the pending total locally instead of moving the page to it.
    if (feedback.manual && feedback.delta > 0 && idea && idea.getBoundingClientRect().top < 0) {
      const read = root.querySelector<HTMLElement>(".workstation-main-action-btn.is-read");
      if (read) {
        const receipt = document.createElement("span");
        receipt.className = "reading-receipt";
        receipt.setAttribute("role", "status");
        receipt.textContent = `✓ 已读${feedback.limit ? ` · ${feedback.limit}` : ""}\n下次 ${idea.textContent}`;
        read.appendChild(receipt);
        window.setTimeout(() => receipt.remove(), 1100);
      }
    }
    if (feedback.limit) {
      const notice = document.createElement("span");
      notice.className = "reading-constraint";
      notice.setAttribute("role", "status");
      notice.textContent = feedback.limit;
      root.querySelector(".attr-item-research")?.appendChild(notice);
      window.setTimeout(() => notice.remove(), 1600);
    }
  };
}
