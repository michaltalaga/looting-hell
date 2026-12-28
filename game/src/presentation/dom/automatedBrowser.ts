/** What a browser without a window calls itself. */
const NO_WINDOW = /headless/i;

/**
 * Whether a program drives this browser, or it has no window: a test, a check or a screenshot, where nobody listens.
 * It asks the browser itself, so it holds for every way of driving one, not only for the project's own tests.
 */
export function isAutomated({ webdriver, userAgent }: Pick<Navigator, "webdriver" | "userAgent">): boolean {
  return webdriver || NO_WINDOW.test(userAgent);
}
