import type { Page } from "@playwright/test";

/**
 * How a machine unlike this one is played: "slow" makes every answer of the server late and the page's code run at a third of its pace,
 * "quick" leaves out most 3D drawing, which is what takes time without a graphics card. Asked for with E2E_PACE, by
 * hand: a test that passes both ways doesn't look too early, nor for something already over (.claude/rules/browser-tests.md).
 * One that reads the 3D picture itself finds it unfinished on a "quick" page, which says nothing against it.
 */
export type Pace = "slow" | "quick" | null;

/** How late each answer comes on a slow machine, in milliseconds: no more, as the content editor comes in hundreds of files. */
const LATE_MS = 150;
/** How many times slower the page's code runs there. */
const SLOWED = 3;
/** One drawing in so many is done on a quick machine. */
const DRAWN_ONE_IN = 50;

export function paceOf(asked: string | undefined): Pace {
  if (asked === undefined || asked === "") return null;
  if (asked === "slow" || asked === "quick") return asked;
  throw new Error(`E2E_PACE is "slow" or "quick", not "${asked}"`);
}

/** Has the page, not opened yet, go at that pace. */
export async function goAt(pace: Pace, page: Page): Promise<void> {
  if (pace === "quick") await page.addInitScript(drawSeldom, DRAWN_ONE_IN);
  if (pace !== "slow") return;
  await answerLate(page, LATE_MS);
  const browser = await page.context().newCDPSession(page);
  await browser.send("Emulation.setCPUThrottlingRate", { rate: SLOWED });
}

/**
 * Has the page, not opened yet, see its scenes go so many times as fast, for a test about what comes at the end of minutes of
 * walking. Only with hardly any drawing ("quick"): what a scene makes up for between two frames has its limit.
 */
export async function hurry(page: Page, times: number): Promise<void> {
  await page.addInitScript((faster) => {
    const now = performance.now.bind(performance);
    performance.now = () => now() * faster;
  }, times);
}

/** Has every answer of the server reach the page this many milliseconds late, from now on. */
export async function answerLate(page: Page, latency: number): Promise<void> {
  const browser = await page.context().newCDPSession(page);
  await browser.send("Network.enable");
  await browser.send("Network.emulateNetworkConditions", { offline: false, latency, downloadThroughput: -1, uploadThroughput: -1 });
}

/** Runs in the page: of the 3D views' drawing, only one call in so many is made. */
function drawSeldom(oneIn: number): void {
  const view = WebGL2RenderingContext.prototype as unknown as Record<string, (...given: unknown[]) => void>;
  let calls = 0;
  for (const name of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
    const draw = view[name];
    if (draw === undefined) continue;
    view[name] = function(this: unknown, ...given: unknown[]) {
      calls += 1;
      if (calls % oneIn === 0) Reflect.apply(draw, this, given);
    };
  }
}
