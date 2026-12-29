// The play surface is replaced on every render. Track the intent of a press,
// not the identity of the DOM node or a global action cooldown.
export function bindPressGuard(root: HTMLElement): void {
  let previous: { key: string; time: number; x: number; y: number; inStory: boolean } | undefined;
  root.addEventListener("click", event => {
    if (!event.isTrusted || event.detail === 0 || !(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLElement>("button, summary, [role=button], [data-ui-select-workstation-paper]");
    if (!button || root.dataset.phase !== "playing") {
      previous = undefined;
      return;
    }
    const data = button.dataset;
    const inStory = !!button.closest("#event-content-buttons");
    const key = [data.action || button.className, data.paperId, data.paperActionType, data.paperTarget,
      data.journalTarget, data.eventId, data.eventChoiceId, data.uiPlayTab, data.shopItemId, data.personId].join("|");
    // A second click in the same spot can hit e.g. a new event branch, submit
    // the next draft or spend resources after a dialog closes. Keyboard presses,
    // different coordinates and intentional repeats still pass immediately.
    // Event pages deliberately reuse one location for successive choices.
    // Distinct presses there are valid, unlike double-clicks or tapping through
    // into a newly opened event from a shortcut.
    const turnPage = previous?.inStory && inStory && event.detail === 1;
    if (previous && data.action && !turnPage && previous.key !== key && event.timeStamp - previous.time < 230
      && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) <= 8) {
      event.preventDefault();
      event.stopImmediatePropagation();
      previous = undefined;
      return;
    }
    previous = { key, time: event.timeStamp, x: event.clientX, y: event.clientY, inStory };
  }, true);
}

const overlay = '[aria-modal="true"], .play-help-panel.is-open, .citation-profile-overlay';
const scrollers = ["#center-main-panels", ".center-main-panel:not([hidden])", ".center-main-panel:not([hidden]) .right-section",
  ".lobby-role-panel", ".lobby-detail-stage", ".community-feedback-dialog"];
const disclosures = [".workstation-locks", ".workstation-conferences"];

export function createViewMemory(root: HTMLElement) {
  let view = "";
  let month = -1;
  let origin: { x: number; y: number } | undefined;

  // Restore only an overlay round trip in the same view. Navigating to a new
  // event, a new run or a different tab must keep its own scroll behavior.
  function capture(nextView: string, nextMonth: number) {
    const same = view === nextView && month === nextMonth;
    view = nextView;
    month = nextMonth;
    if (!same) {
      origin = undefined;
      return;
    }
    const oldOverlay = root.querySelector(overlay);
    const point = { x: window.scrollX, y: window.scrollY };
    const offsets = scrollers.map(selector => root.querySelector(selector)?.scrollTop ?? 0);
    const expanded = disclosures.filter(selector => root.querySelector<HTMLDetailsElement>(selector)?.open);
    return () => {
      for (const selector of expanded) {
        const element = root.querySelector<HTMLDetailsElement>(selector);
        if (element) element.open = true;
      }
      const newOverlay = root.querySelector(overlay);
      if (!oldOverlay && newOverlay) origin = point;
      // Keep scrolling through a long panel possible during redraws, including
      // when statistics finish loading while a dialog is open.
      for (const [index, top] of offsets.entries()) {
        if (!top) continue;
        const element = root.querySelector(scrollers[index]!);
        if (element) element.scrollTop = top;
      }
      if (oldOverlay && !newOverlay && origin) {
        if (window.scrollX !== origin.x || window.scrollY !== origin.y) {
          window.scrollTo({ left: origin.x, top: origin.y, behavior: "instant" });
        }
        origin = undefined;
      }
    };
  }
  return { capture };
}
