import { test as base } from "@playwright/test";
import { capFrames } from "./frameCap.ts";

export { expect } from "@playwright/test";

/** What a project of the config may set for its tests' pages. */
export interface PageOptions {
  /** The most frames a second a page may draw, or null for as many as the browser offers. */
  readonly framesPerSecond: number | null;
}

/** Playwright's test, failing any test whose page logs an error or throws, with each page's frames capped as its project says. */
export const test = base.extend<PageOptions & { pageErrors: string[]; frameCap: void }>({
  framesPerSecond: [null, { option: true }],
  frameCap: [
    async ({ page, framesPerSecond }, use) => {
      if (framesPerSecond !== null) await page.addInitScript(capFrames, framesPerSecond);
      await use();
    },
    { auto: true },
  ],
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await use(errors);
      if (errors.length > 0) throw new Error(`The page reported errors:\n${errors.join("\n")}`);
    },
    { auto: true },
  ],
});
