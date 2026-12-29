import { getPaperScoreBreakdown } from "../core/v2-paper-collaboration";
import { decayUnpublishedPaper, getPaperDecayReduction } from "../core/v2-paper-rules";
import { getResearchExperimentCostBreakdown } from "../core/v2-research-operation";
import type { GameState, Paper, PaperActionType } from "../core/v2-types";

const fields = ["idea", "experiment", "writing"] as const;
const labels = { idea: "idea", experiment: "实验", writing: "写作" };
const sum = (paper: Paper) => paper.idea + paper.experiment + paper.writing;
const signed = (value: number) => value > 0 ? "+" + value : String(value);

type Operation = { paperId: string; field: PaperActionType };
type Receipt = {
  delta: number;
  details: string;
  changes: Map<string, number>;
  action?: { field: PaperActionType; from: number; to: number };
};

// Read the committed result. Collaborator points, extra executions and decay can
// all produce different changes in the component rows and the total.
export function getPaperReceipt(
  before: Paper, after: Paper, crossedMonth: boolean, state: GameState, operation?: Operation,
): Receipt | null {
  if (before.id !== after.id || after.status === "published") return null;
  const changes = new Map<string, number>();
  const rows: string[] = [];
  for (const field of fields) {
    const left = getPaperScoreBreakdown(before, field);
    const right = getPaperScoreBreakdown(after, field);
    if (left.own === right.own && left.collaboration === right.collaboration) continue;
    if (left.own !== right.own) changes.set(field + ":own", right.own - left.own);
    if (left.collaboration !== right.collaboration) changes.set(field + ":collaboration", right.collaboration - left.collaboration);
    const partner = left.collaboration !== right.collaboration
      ? `，协作 ${left.collaboration} → ${right.collaboration}`
      : right.collaboration ? `，协作 ${right.collaboration} 不变` : "";
    rows.push(`${labels[field]}　自身 ${left.own} → ${right.own}${partner}`);
    if (partner) rows.push(`${labels[field]}合计　${left.total} → ${right.total}`);
  }
  if (!changes.size) return null;
  const delta = sum(after) - sum(before);
  let reason = "本次变化";
  let action: Receipt["action"];
  if (crossedMonth) {
    const decayed = decayUnpublishedPaper(before, getPaperDecayReduction(state));
    reason = fields.every(field => decayed[field] === after[field]) ? "跨月衰减" : "跨月变化";
  } else if (operation?.paperId === after.id && changes.has(operation.field + ":own")) {
    action = { field: operation.field, from: before[operation.field], to: after[operation.field] };
    const record = after.researchDiagnostics?.lastOperations?.[operation.field];
    if (record && record !== before.researchDiagnostics?.lastOperations?.[operation.field] && record.executions > 1) {
      rows.push(`本次执行 ${record.executions} 遍`);
    }
    if (operation.field === "experiment") {
      const cost = getResearchExperimentCostBreakdown(state);
      rows.push(cost.total ? `导师经费 ${cost.advisorFunding}　自付 ${cost.playerMoney} 金币` : "本次实验免经费");
    }
  }
  return { delta, changes, action, details: [`${reason}　总分 ${sum(before)} → ${sum(after)}`, ...rows].join("\n") };
}

export function createPaperFeedback(root: HTMLElement, showHint: (button: HTMLElement) => void) {
  const receipts = new Map<string, Receipt>();
  const fresh = new Set<string>();
  let pending: Operation | undefined;

  function begin(dataset: DOMStringMap) {
    const field = fields.find(type => type === dataset.paperActionType);
    pending = dataset.action === "research-paper" && dataset.paperId && field
      ? { paperId: dataset.paperId, field } : undefined;
  }

  function record(before: GameState, after: GameState) {
    const operation = pending;
    pending = undefined;
    const elapsed = after.totalMonths - before.totalMonths;
    const sameRun = before.phase === "playing" && after.phase === "playing" &&
      before.conferenceLocationSeed === after.conferenceLocationSeed && before.selectedRoleId === after.selectedRoleId;
    if (!sameRun || elapsed !== 0) {
      receipts.clear();
      fresh.clear();
    }
    if (!sameRun || elapsed < 0 || elapsed > 1) return;
    for (const id of receipts.keys()) {
      if (!after.papers.some(paper => paper.id === id && paper.status !== "published")) receipts.delete(id);
    }
    if (before.papers === after.papers) return;
    for (const paper of after.papers) {
      if (paper.status === "published") continue;
      const old = before.papers.find(entry => entry.id === paper.id);
      if (!old || old === paper) continue;
      const receipt = getPaperReceipt(old, paper, elapsed === 1, before, operation);
      if (!receipt) continue;
      receipts.set(paper.id, receipt);
      fresh.add(paper.id);
    }
  }

  function render() {
    if (!receipts.size) return;
    for (const card of root.querySelectorAll<HTMLElement>("#workstation-section .paper-slot-card[data-paper-id]")) {
      const id = card.dataset.paperId!;
      const receipt = receipts.get(id);
      const total = card.querySelector<HTMLElement>(".paper-score-total");
      if (!receipt || !total) continue;
      const animate = fresh.has(id) && card.getClientRects().length > 0;
      const prefix = `paper:${id}:workstation:`;
      for (const value of card.querySelectorAll<HTMLElement>(".paper-score-breakdown [data-animate-key]")) {
        const key = value.dataset.animateKey!.slice(prefix.length);
        const diff = key === "total" ? receipt.delta : receipt.changes.get(key);
        const cell = value.parentElement;
        if (!cell || !diff) continue;
        cell.classList.add(diff > 0 ? "paper-score-up" : "paper-score-down");
        if (animate) cell.classList.add("paper-ink-flash");
      }
      // Overlay only the total. The draft stays selectable everywhere else.
      total.classList.add("has-paper-receipt");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "paper-score-receipt";
      button.dataset.cardTooltip = "";
      button.dataset.tooltip = receipt.details;
      button.setAttribute("aria-label", "查看得分变化，" + receipt.details);
      button.textContent = signed(receipt.delta) + " ›";
      button.addEventListener("click", event => {
        event.stopPropagation();
        showHint(button);
      });
      total.appendChild(button);
      // On short screens (or with a later paper selected), the total can be
      // below the fold. Echo it on the original key; never auto-scroll to it.
      if (animate && receipt.action) {
        const bounds = total.getBoundingClientRect();
        const { field, from, to } = receipt.action;
        const key = root.querySelector<HTMLElement>(".workstation-paper-action-btn.is-" + field);
        if (key && (bounds.top < 0 || bounds.bottom > window.innerHeight)) {
          const echo = document.createElement("span");
          echo.className = "paper-action-echo";
          echo.setAttribute("role", "status");
          echo.textContent = `${labels[field]} ${signed(to - from)}\n${from} → ${to}`;
          key.appendChild(echo);
          window.setTimeout(() => echo.remove(), 1100);
        }
      }
      if (animate) fresh.delete(id);
    }
  }

  return { begin, record, render };
}
