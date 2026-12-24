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
const ZONE_SEARCH = [0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5];
/** Every look a mission has, in the tray's order, and the one it starts in. */
const LOOKS = ["pixel-2", "pixel-2-perspective", "pixel-3", "pixel-3-perspective", "pixel-4", "pixel-4-perspective", "3d", "pixel-3-old-figures"];
const FIRST_LOOK = "3d";
/** The page's pixels an art pixel takes, by look. */
const PIXEL_SIZES = { "pixel-2": 2, "pixel-3": 3, "pixel-4": 4 } as const;
/** The part of the board looked at for its pixels: whole art pixels of every size, clear of the panels. */
const PATCH = { x: 480, y: 240, width: 480, height: 360 };
/** How far above a fighter's name tag to click to reach a hex two or three steps in front of them, in pixels. */
const STEP_AHEAD = 10;
/** How far to the side of the hex straight ahead to look for a free one, in pixels: about a hex either way. */
const STEPS_ASIDE = [0, -45, 45, -90, 90];
/** How soon a click on the board shows in the fighter's steps left. */
const STEP_ANSWERED = { timeout: 5_000 };

// Drawn on the CPU, the 3D board makes every test here slow.
test.describe.configure({ timeout: 300_000 });

const chips = (page: Page, standing: string) => page.locator(`.tactics-chip.standing-${standing}`);

async function openBoard(page: Page): Promise<Locator> {
  await startGame(page);
  await chooseMission(page);
  await page.getByRole("button", { name: "Start the mission" }).click();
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

/** Clicks the hexes ahead of the fighter until one takes them: something may stand on any of them, as the board is another whenever a battlefield is added. */
async function takeAStep(page: Page, chip: Locator, nameTag: Locator): Promise<void> {
  const before = await chip.textContent();
  const tag = (await nameTag.boundingBox())!;
  for (const aside of STEPS_ASIDE) {
    await page.mouse.click(tag.x + tag.width / 2 + aside, tag.y - STEP_AHEAD);
    const walked = await expect(chip).not.toHaveText(before ?? "", STEP_ANSWERED).then(() => true, () => false);
    if (walked) return;
  }
  throw new Error("No hex ahead of the fighter took them");
}

test("the muster leads into the mission: set the band down by hand, take turns with the enemy, retreat to the aftermath", async ({ page }) => {
  const battle = await openBoard(page);
  await expect(battle).toHaveAttribute("data-phase", "deployment");
  await expect(battle).toContainText("Rob the toll-gate");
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
  await takeAStep(page, acting, page.locator(`[data-testid="fighter-tag"][data-fighter="${name}"]`));
  // The walk plays out; then the fighter has either steps left, or none and their activation ended by itself.
  const walkedOn = async () => (await page.getByTestId("turn").textContent()) === "Your turn" || ((await acting.getAttribute("class")) ?? "").includes("standing-spent");
  await expect.poll(walkedOn, ENEMY_TURN).toBe(true);
  // An activation ends by itself only as the walk is made, so a fighter still acting once the walk has played out acts until told to stop.
  if (((await acting.getAttribute("class")) ?? "").includes("standing-acting")) await page.getByRole("button", { name: "End activation" }).click();
  await expect(acting).toHaveClass(/standing-spent/);
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  await expect(page).toHaveScreenshot("fighting.png", LAYOUT_ONLY);

  await page.getByRole("button", { name: "Retreat" }).click();
  const banner = page.getByTestId("banner");
  await expect(banner).toContainText("Defeat");
  await banner.getByRole("button", { name: "Back to camp" }).click();
  const aftermath = page.getByTestId("aftermath-screen");
  await expect(aftermath).toBeVisible(DRAWN);
  await expect(aftermath).toContainText("Rob the toll-gate");
  await expect(aftermath).toContainText("Upkeep for this mission");
  await expect(page.getByTestId("fates").locator("tbody [data-fighter]")).toHaveCount(band);
});

/** The share of neighbouring pixels in a patch of the board that differ only where squares of this size meet: 1 when it is all whole squares. */
async function inSquaresOf(page: Page, size: number): Promise<number> {
  const picture = await page.screenshot({ clip: PATCH, ...SCREENSHOT_TAKEN });
  return page.evaluate(async ({ png, size: side }) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    const changes = Array.from({ length: side }, () => 0);
    for (let y = 0; y < height; y += 1) {
      for (let x = 1; x < width; x += 1) {
        const at = (y * width + x) * 4;
        if (data[at] !== data[at - 4] || data[at + 1] !== data[at - 3] || data[at + 2] !== data[at - 2]) changes[x % side]! += 1;
      }
    }
    return Math.max(...changes) / changes.reduce((sum, count) => sum + count, 0);
  }, { png: picture.toString("base64"), size });
}

test("a mission is drawn in ordinary 3D, or as pixel art in the size chosen from the Look tray, and the choice is kept", async ({ page }) => {
  const battle = await openBoard(page);
  await page.getByRole("button", { name: "Set the rest down" }).click();
  const band = await chips(page, "placed").count();
  const look = page.getByRole("button", { name: /^Look/ });
  await expect(look).toContainText("3D");

  await look.click();
  const cards = page.getByRole("group", { name: "Looks" }).getByRole("button");
  await expect(cards).toHaveCount(LOOKS.length);
  expect(await cards.evaluateAll((all) => all.map((card) => (card as HTMLElement).dataset["look"]))).toEqual(LOOKS);
  await expect(page.locator(`[data-look="${FIRST_LOOK}"]`)).toHaveAttribute("aria-pressed", "true");
  for (const picture of await cards.locator("img").all()) await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page).toHaveScreenshot("looks.png", { ...LAYOUT_ONLY, mask: [cards.locator("img")] });
  await look.click();
  await expect(cards).toHaveCount(0);

  for (const id of ["pixel-2", "pixel-3", "pixel-4"] as const) {
    await look.click();
    await page.locator(`[data-look="${id}"]`).click();
    await expect(cards).toHaveCount(0);
    await expect(battle).toHaveAttribute("data-state", "ready", DRAWN);
    // The battle goes on as it was: only its look changes.
    await expect(chips(page, "placed")).toHaveCount(band);
    // The new look is drawn a frame or two after the board reports ready, so wait for its pixels.
    await expect.poll(() => inSquaresOf(page, PIXEL_SIZES[id]), { message: id, timeout: DRAWN.timeout }).toBe(1);
  }

  // A mission later on opens in the look chosen last.
  await page.getByRole("button", { name: "Start the battle" }).click();
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  await page.getByRole("button", { name: "Retreat" }).click();
  expect(await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))))).toContain("pixel-4");
});
