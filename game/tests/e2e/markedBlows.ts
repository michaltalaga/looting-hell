import type { Page } from "@playwright/test";

/** What was shown beside somebody as a blow landed on them: who it was, and what it said, such as "4 damage" or "Miss". */
export interface MarkedBlow {
  readonly fighterId: string;
  readonly says: string;
}

/** Has the page itself note what each blow of the battle came to, as it is shown for two seconds and a slow machine's looks may miss it. */
export async function noteMarkedBlows(page: Page): Promise<void> {
  await page.locator(".blow-marks").evaluate((marks) => {
    new MutationObserver((changes) => {
      const come = changes.flatMap(({ addedNodes }) => [...addedNodes] as HTMLElement[]);
      const noted = JSON.parse(marks.getAttribute("data-noted") ?? "[]") as unknown[];
      marks.setAttribute("data-noted", JSON.stringify([...noted, ...come.map((mark) => ({ fighterId: mark.dataset["fighter"], says: mark.getAttribute("aria-label") }))]));
    }).observe(marks, { childList: true });
  });
}

/** All that was noted since, the first blow first. */
export async function markedBlows(page: Page): Promise<readonly MarkedBlow[]> {
  return JSON.parse((await page.locator(".blow-marks").getAttribute("data-noted")) ?? "[]") as readonly MarkedBlow[];
}
