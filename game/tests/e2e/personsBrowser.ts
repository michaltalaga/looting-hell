import type { Page } from "@playwright/test";

/** A browser that says it is a person's, not one a program drives: the game is silent to any other and records none. For `test.use`. */
export const PERSONS_BROWSER = { userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36" };

/** Has the page's scripts take the browser for a person's, who has said already whether they may be recorded, or hasn't (null). */
export async function passForPerson(page: Page, recording: "on" | "off" | null): Promise<void> {
  await page.addInitScript((said) => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    // It names the browser a second time, as one without a window.
    Object.defineProperty(Navigator.prototype, "userAgentData", { get: () => undefined });
    if (said && window.localStorage.getItem("looting-hell.recording") === null) window.localStorage.setItem("looting-hell.recording", said);
  }, recording);
}
