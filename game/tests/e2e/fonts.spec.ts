import { missions, readMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";
import { expectOwnFonts } from "./ownFonts.ts";

// Most screens have their fonts checked where they are checked to fit the window (fits.spec.ts), a battle's and a title screen's in tests of their own (trial.spec.ts, title.spec.ts).
test.use({ draws3d: false });

/** The quill's letters cut into pixels, in any of the sizes they are cut for. */
const BY_HAND = /Quill in pixels \d+/;

test("the missions are written in the game's own fonts, from afar and from near", async ({ page }) => {
  await startGame(page);
  await missions(page);
  await expectOwnFonts(page, "the missions");
  await readMission(page);
  await expectOwnFonts(page, "what is known of a mission");
});

test("a mission's parchment is written by hand, and the rest of its screen is not", async ({ page }) => {
  await startGame(page);
  const board = await missions(page);
  const fontOf = (name: string) => board.getByText(name).first().evaluate((element) => getComputedStyle(element).fontFamily);
  for (const written of ["Plunder the sunken farm", "Guarded by"]) expect(await fontOf(written)).toMatch(BY_HAND);
  expect(await page.getByRole("button", { name: "Back to camp" }).evaluate((element) => getComputedStyle(element).fontFamily)).not.toMatch(BY_HAND);
});
