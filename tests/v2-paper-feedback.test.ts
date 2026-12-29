import { describe, expect, it } from "vitest";
import { createInitialState } from "../src/core/v2-engine";
import { createDraftPaper, decayUnpublishedPaper, prepareConferenceSubmission } from "../src/core/v2-paper-rules";
import { getPaperReceipt } from "../src/app/v2-paper-feedback";

const draft = { ...createDraftPaper(1, 0, () => 0.5), idea: 19, experiment: 19, writing: 19, prepublicationDecayRate: 0.1 };

describe("score receipt from committed paper state", () => {
  it("shows the current draft's actual month loss without changing the review snapshot", () => {
    const state = createInitialState();
    const paper = prepareConferenceSubmission(draft, "B", 3, 1);
    const after = decayUnpublishedPaper(paper);
    const receipt = getPaperReceipt(paper, after, true, state);
    expect(receipt?.details).toContain("跨月衰减　总分 57 → 51");
    expect(receipt?.changes.get("idea:own")).toBe(-2);
    expect(receipt?.changes.get("writing:own")).toBe(-2);
    expect(after.submittedIdea).toBe(19);
    expect(paper.idea).toBe(19);
    expect(getPaperReceipt(paper, { ...after, idea: 19 }, true, state)?.details).toContain("跨月变化");
    expect(getPaperReceipt(paper, paper, false, state)).toBeNull();
    expect(getPaperReceipt(paper, { ...after, id: "other" }, false, state)).toBeNull();
  });

  it("shows only the changed row and separates paid funding from the player's coins", () => {
    const state = createInitialState();
    state.advisorProgressState.funding = 2;
    const paper = { ...draft, experiment: 30, collaborationScores: { idea: 0, experiment: 10, writing: 0 } };
    const after = { ...paper, experiment: 35 };
    const receipt = getPaperReceipt(paper, after, false, state, { paperId: paper.id, field: "experiment" });
    expect(receipt?.delta).toBe(5);
    expect(receipt?.details).toContain("自身 20 → 25，协作 10 不变");
    expect(receipt?.details).toContain("导师经费 2　自付 1 金币");
    expect([...receipt!.changes.entries()]).toEqual([["experiment:own", 5]]);
    expect(getPaperReceipt(paper, after, false, state)?.details).not.toContain("经费");
  });
});
