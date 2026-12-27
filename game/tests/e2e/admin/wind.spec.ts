import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures.ts";
import { ADMIN_URL } from "./adminContent.ts";
import type { ClothCorner } from "./clothBench.ts";

// How the wind moves flags and hung cloth, worked out by the game's own shader on a page of the editor's server, which hands out the game's code as it is: whether a banner goes through its wall now and then can't be told from a picture.

test.use({ baseURL: ADMIN_URL });

/** The script that works out where a cloth's corners go, run in the page. */
const BENCH = `/@fs${new URL("./clothBench.ts", import.meta.url).pathname}`;
/** Moments over a minute, in seconds, by a step that falls in with no wave, so that every gust and lull is seen. */
const MOMENTS = Array.from({ length: 600 }, (_, look) => 100 + look * 0.1037);
/** The way the cloth streams, or swings off its wall (x and z). */
const WAY = [0.6, 0.8] as const;
/** The cloth's corners stand so far apart, down or along it and across it, in metres, and so many of them. */
const APART = 0.1;
const [LONG, WIDE] = [16, 5];
const TOP = 4;
/** What rounding may put wrong, in metres. */
const ROUNDING = 1e-4;
/** A cloth doesn't stretch by more than this share, however it blows. */
const GIVES = 0.12;

type Place = readonly [number, number, number];

/** A cloth from its held edge on, row by row: a flag that streams level from its pole, or a banner that hangs from its top. */
const clothOf = (streams: boolean, own = 1): readonly ClothCorner[] =>
  Array.from({ length: LONG * WIDE }, (_, index) => {
    const [far, across] = [Math.floor(index / WIDE) * APART, (index % WIDE) * APART];
    return streams
      ? { at: [WAY[0] * far, TOP - across, WAY[1] * far], wind: [...WAY, far, own] }
      : { at: [-WAY[1] * across, TOP - far, WAY[0] * across], wind: [...WAY, -far, own] };
  });

const blown = (page: Page, cloth: readonly ClothCorner[]) => page.evaluate(async ({ bench, corners, moments }) => ((await import(bench)) as typeof import("./clothBench.ts")).blownCorners(corners, moments), { bench: BENCH, corners: cloth, moments: MOMENTS });

const between = (one: Place, other: Place): number => Math.hypot(one[0] - other[0], one[1] - other[1], one[2] - other[2]);
/** How far a corner is ever seen from where it is with no wind. */
const strays = (cloth: readonly ClothCorner[], seen: readonly (readonly Place[])[], corner: number): number => Math.max(...seen.map((places) => between(places[corner]!, cloth[corner]!.at)));

test.beforeEach(async ({ page }) => {
  // The page with the least on it.
  await page.goto("/gallery.html");
});

for (const streams of [true, false]) {
  test(`${streams ? "a flag" : "a banner"} moves in the wind, but never where it is held, and isn't stretched`, async ({ page }) => {
    const cloth = clothOf(streams);
    const seen = await blown(page, cloth);
    for (const [corner, { wind }] of cloth.entries()) {
      const stray = strays(cloth, seen, corner);
      if (wind[2] === 0) expect(stray, `corner ${corner}, held`).toBeLessThan(ROUNDING);
      else expect(stray, `corner ${corner}`).toBeGreaterThan(ROUNDING);
    }
    // The free end goes the furthest.
    expect(strays(cloth, seen, cloth.length - 1)).toBeGreaterThan(2 * strays(cloth, seen, WIDE * 4));
    const held = cloth.slice(0, WIDE);
    const longest = Math.max(...seen.flatMap((places) => held.map((corner, across) => between(places[(LONG - 1) * WIDE + across]!, corner.at))));
    expect(longest).toBeLessThan((LONG - 1) * APART * (1 + GIVES));
  });
}

test("a banner is only ever lifted off what it hangs on, never blown into it", async ({ page }) => {
  const cloth = clothOf(false);
  const off = (await blown(page, cloth)).flatMap((places) => places.map((place, corner) => (place[0] - cloth[corner]!.at[0]) * WAY[0] + (place[2] - cloth[corner]!.at[2]) * WAY[1]));
  expect(Math.min(...off)).toBeGreaterThan(-ROUNDING);
});

test("two flags don't wave as one", async ({ page }) => {
  const [one, other] = [await blown(page, clothOf(true, 1)), await blown(page, clothOf(true, 3))];
  const end = LONG * WIDE - 1;
  expect(Math.max(...one.map((places, moment) => between(places[end]!, other[moment]![end]!)))).toBeGreaterThan(APART);
});

test("what is no loose cloth stands still", async ({ page }) => {
  const post: readonly ClothCorner[] = [{ at: [1, 2, 3], wind: [0, 0, 0, 0] }];
  for (const [place] of await blown(page, post)) expect(place).toEqual(post[0]!.at);
});

test("a tower's flag waves in pixel art too, and nothing else on it does", async ({ page }) => {
  const changed = await page.evaluate(async (bench) => ((await import(bench)) as typeof import("./clothBench.ts")).changedInPixelArt([100, 100.35]), BENCH);
  expect(changed.cloth).toBeGreaterThan(0);
  expect(changed.below).toBe(0);
});
