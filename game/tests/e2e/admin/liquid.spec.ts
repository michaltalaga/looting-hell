import { expect, test } from "../fixtures.ts";
import { ADMIN_URL } from "./adminContent.ts";

// How the game's liquids are drawn, by their own shader, on a page of the editor's server, which hands out the game's code as it is: a battle's fog and dusk would hide what is looked at here.

test.use({ baseURL: ADMIN_URL });

/** The script that draws the pools and measures them, run in the page. */
const BENCH = `/@fs${new URL("./poolBench.ts", import.meta.url).pathname}`;
/** How many shades of 255 rounding may take off. */
const ROUNDING = 2;

test("the ground a liquid wets stays see-through with the light in the viewer's face, however low they look: no black ring round a pool", async ({ page }) => {
  // The page with the least on it.
  await page.goto("/gallery.html");
  const pools = await page.evaluate(async (bench) => {
    const { bankShades } = (await import(bench)) as typeof import("./poolBench.ts");
    return bankShades();
  }, BENCH);
  expect(pools.length).toBeGreaterThan(0);
  for (const { kind, bare, dark, moonlit } of pools) {
    expect(Math.min(...dark), `${kind}: the bank is wet`).toBeLessThan(bare - ROUNDING);
    // Light only ever adds to what is seen of the ground.
    for (const [spot, shade] of moonlit.entries()) expect(shade, `${kind}, spot ${spot}`).toBeGreaterThan(dark[spot]! - ROUNDING);
  }
});
