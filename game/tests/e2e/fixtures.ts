import { test as base } from "@playwright/test";
import type { Page } from "@playwright/test";
import { capFrames } from "./frameCap.ts";
import { goAt, paceOf } from "./pace.ts";

export { expect } from "@playwright/test";

/** What a project of the config may set for its tests' pages. */
export interface PageOptions {
  /** The most frames a second a page may draw, or null for as many as the browser offers. */
  readonly framesPerSecond: number | null;
  /** Whether the browser draws 3D. A spec that looks at none turns it off: on the CPU it would slow the tests beside it. */
  readonly draws3d: boolean;
  /** Whether the cursor that the game draws on the page near the window's edges is seen. Only a spec about the cursor asks for it: a screenshot has none otherwise, wherever a test left the mouse. */
  readonly showsCursor: boolean;
}

/** Runs in the page: the browser answers as one without WebGL does. */
export function refuse3d(): void {
  const prototype = HTMLCanvasElement.prototype as { getContext: (kind: string, ...options: unknown[]) => unknown };
  prototype.getContext = new Proxy(prototype.getContext, { apply: (contextOf, canvas, [kind, ...options]: [string, ...unknown[]]) => (kind.includes("webgl") ? null : Reflect.apply(contextOf, canvas, [kind, ...options])) });
}

/** Runs in the page: the cursor drawn on it is there, but not seen. */
function hideCursor(): void {
  const style = new CSSStyleSheet();
  style.replaceSync(".drawn-cursor { visibility: hidden !important; }");
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, style];
}

async function setUp(page: Page, { framesPerSecond, draws3d, showsCursor }: PageOptions): Promise<void> {
  if (!draws3d) await page.addInitScript(refuse3d);
  if (!showsCursor) await page.addInitScript(hideCursor);
  if (framesPerSecond !== null) await page.addInitScript(capFrames, framesPerSecond);
  await goAt(paceOf(process.env["E2E_PACE"]), page);
}

/**
 * Playwright's test, failing any test whose page logs an error or throws, with each page set up as its project and spec say.
 * `openElsewhere` opens a page of another browser, with none of the first one's cookies: never `browser.newPage()`, which isn't set up.
 */
export const test = base.extend<PageOptions & { pageErrors: string[]; pageSetUp: void; openElsewhere: () => Promise<Page> }>({
  framesPerSecond: [null, { option: true }],
  draws3d: [true, { option: true }],
  showsCursor: [false, { option: true }],
  pageSetUp: [
    async ({ page, framesPerSecond, draws3d, showsCursor }, use) => {
      await setUp(page, { framesPerSecond, draws3d, showsCursor });
      await use();
    },
    { auto: true },
  ],
  openElsewhere: async ({ browser, framesPerSecond, draws3d, showsCursor }, use) => {
    const opened: Page[] = [];
    await use(async () => {
      const page = await browser.newPage();
      opened.push(page);
      await setUp(page, { framesPerSecond, draws3d, showsCursor });
      return page;
    });
    await Promise.all(opened.map((page) => page.close()));
  },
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
