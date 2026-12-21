import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { chooseMission } from "./campPage.ts";
import { startGame } from "./newGame.ts";

/** How long the board and its fighters may take to show: drawn on the CPU, as in CI, a board takes seconds. */
const DRAWN = { timeout: 90_000 };
/** While the CPU draws the board, taking one screenshot takes seconds (over 5 s in CI). */
const SCREENSHOT_TAKEN = { timeout: 60_000 };
/** The computer's whole turn, played out step by step at a couple of frames a second. */
const ENEMY_TURN = { timeout: 120_000 };
/** Screenshots show the layout only: the 3D board and the letters are hidden (see `battle.spec.ts`). */
const LAYOUT_ONLY = { threshold: 0.6, stylePath: fileURLToPath(new URL("layoutOnly.css", import.meta.url)), ...SCREENSHOT_TAKEN };
/** Where on the board, as a share of its height from the top, to look for the lit deployment hexes. */
const ZONE_SEARCH = [0.9, 0.85, 0.8, 0.75, 0.7, 0.65];
/** How far above a fighter's name tag to click to reach a hex in front of them, in pixels. */
const STEP_AHEAD = 60;

// Drawn on the CPU, the 3D board makes every test here slow.
test.describe.configure({ timeout: 300_000 });

const chips = (page: Page, standing: string) => page.locator(`.tactics-chip.standing-${standing}`);

async function openBoard(page: Page): Promise<Locator> {
  await startGame(page);
  await chooseMission(page);
  await page.getByRole("button", { name: "Fight on the hex board" }).click();
  const battle = page.getByTestId("hex-battle");
  await expect(battle).toHaveAttribute("data-state", "ready", DRAWN);
  return battle;
}

/** Clicks up the middle of the board until a click lands in the lit zone and sets a fighter down. */
async function setOneDown(page: Page): Promise<void> {
  const board = page.getByTestId("battlefield");
  const box = (await board.boundingBox())!;
  for (const share of ZONE_SEARCH) {
    await board.click({ position: { x: box.width / 2, y: box.height * share } });
    if ((await chips(page, "placed").count()) > 0) return;
  }
  throw new Error("No click landed in the deployment zone");
}

test("the muster leads to the hex board: set the band down by hand, take turns with the enemy, retreat to the aftermath", async ({ page }) => {
  const battle = await openBoard(page);
  await expect(battle).toHaveAttribute("data-phase", "deployment");
  await expect(page.getByTestId("round")).toHaveText("Deployment");
  await expect(page.getByTestId("enemies")).toHaveText("The enemy hides somewhere in the north");
  const band = await chips(page, "toPlace").count();
  expect(band).toBeGreaterThan(1);
  await expect(page.getByRole("button", { name: "Start the battle" })).toBeDisabled();
  await expect(page).toHaveScreenshot("deployment.png", LAYOUT_ONLY);

  await setOneDown(page);
  await expect(chips(page, "placed")).toHaveCount(1);
  await expect(chips(page, "toPlace")).toHaveCount(band - 1);
  await page.getByRole("button", { name: "Set the rest down" }).click();
  await expect(chips(page, "placed")).toHaveCount(band);
  await page.getByRole("button", { name: "Start the battle" }).click();
  await expect(battle).toHaveAttribute("data-phase", "fighting");
  await expect(page.getByTestId("round")).toHaveText("Round 1");

  // The opening side alternates by round, so the enemy may move first.
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  const first = chips(page, "ready").first();
  const name = await first.getAttribute("data-fighter");
  await first.click();
  const acting = page.locator(`.tactics-chip[data-fighter="${name}"]`);
  await expect(acting).toHaveClass(/standing-acting/);
  const before = await acting.textContent();
  const tag = (await page.locator(`[data-testid="fighter-tag"][data-fighter="${name}"]`).boundingBox())!;
  await page.mouse.click(tag.x + tag.width / 2, tag.y - STEP_AHEAD);
  await expect(acting).not.toHaveText(before ?? "");
  // The walk plays out; then the fighter has either steps left, or none and their activation ended by itself.
  const walkedOn = async () => (await page.getByTestId("turn").textContent()) === "Your turn" || ((await acting.getAttribute("class")) ?? "").includes("standing-spent");
  await expect.poll(walkedOn, ENEMY_TURN).toBe(true);
  // The activation may end by itself between looking and clicking, so click only a button that is there now, and look again.
  const endActivation = page.getByRole("button", { name: "End activation" });
  await expect(async () => {
    if (((await acting.getAttribute("class")) ?? "").includes("standing-acting") && (await endActivation.isEnabled())) await endActivation.click({ timeout: 2000 }).catch(() => {});
    await expect(acting).toHaveClass(/standing-spent/, { timeout: 1000 });
  }).toPass(ENEMY_TURN);
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  await expect(page).toHaveScreenshot("fighting.png", LAYOUT_ONLY);

  await page.getByRole("button", { name: "Retreat" }).click();
  const banner = page.getByTestId("banner");
  await expect(banner).toContainText("Defeat");
  await banner.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("aftermath-screen")).toBeVisible(DRAWN);
  await expect(page.getByTestId("fates").locator("tbody [data-fighter]")).toHaveCount(band);
});
