import { test as base } from "@playwright/test";
import { capFrames } from "./frameCap.ts";

export { expect } from "@playwright/test";

/** What a project of the config may set for its tests' pages. */
export interface PageOptions {
  /** The most frames a second a page may draw, or null for as many as the browser offers. */
  readonly framesPerSecond: number | null;
  /** Whether the browser draws 3D. A spec that looks at none turns it off: on the CPU it would slow the tests beside it. */
  readonly draws3d: boolean;
}

/** Runs in the page: the browser answers as one without WebGL does. */
function refuse3d(): void {
  const prototype = HTMLCanvasElement.prototype as { getContext: (kind: string, ...options: unknown[]) => unknown };
  prototype.getContext = new Proxy(prototype.getContext, { apply: (contextOf, canvas, [kind, ...options]: [string, ...unknown[]]) => (kind.includes("webgl") ? null : Reflect.apply(contextOf, canvas, [kind, ...options])) });
}

/** Playwright's test, failing any test whose page logs an error or throws, with each page's frames capped as its project says. */
export const test = base.extend<PageOptions & { pageErrors: string[]; frameCap: void; flatPage: void }>({
  framesPerSecond: [null, { option: true }],
  draws3d: [true, { option: true }],
  flatPage: [
    async ({ page, draws3d }, use) => {
      if (!draws3d) await page.addInitScript(refuse3d);
      await use();
    },
    { auto: true },
  ],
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
