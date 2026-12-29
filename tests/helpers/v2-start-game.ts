import type { Page } from "playwright";

/** Explicitly accept an unallocated run when a test needs to enter the game. */
export async function startGameFromLobby(page: Page, touch = false): Promise<void> {
  const start = page.locator('[data-action="start-game"]');
  if (touch) await start.tap();
  else await start.click();
  const continueButton = page.locator('[data-ui-start-without-talents]');
  if (await continueButton.count()) {
    if (touch) await continueButton.tap();
    else await continueButton.click();
  }
}

/** Tap three distinct choices. A long advisor bio can put the first two button
 * centers at the same point, where a rapid second tap is deliberately ignored. */
export async function tapAdmissionChoices(page: Page): Promise<void> {
  await page.locator('[data-event-choice-id="before-grad-school-open-advisor-info"]:visible').tap();
  await page.locator('[data-event-choice-id="before-grad-school-confirm"]:visible').tap({ position: { x: 20, y: 20 } });
  await page.locator('[data-event-choice-id="before-grad-school-finish"]:visible').tap();
}
