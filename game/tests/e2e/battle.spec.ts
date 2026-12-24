import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";
import { countPixels } from "./pictures.ts";

/** How long the board and its fighters may take to show: drawn on the CPU, as in CI, a board takes seconds. */
const DRAWN = { timeout: 60_000 };
/** While the CPU draws the board, taking one screenshot takes seconds (over 5 s in CI). */
const SCREENSHOT_TAKEN = { timeout: 60_000 };
/** A battle of one against one, played in slow motion on the CPU, ends within this. */
const WHOLE_BATTLE = { timeout: 120_000 };
/**
 * Screenshots show the layout only: the 3D board and the letters are hidden (see the style sheet).
 * CI's Chromium still draws the edges of borders and shapes differently (about 140 pixels at the default
 * threshold); at 0.6 a side panel moved by 4 px still differs by about 300.
 */
const LAYOUT_ONLY = { threshold: 0.6, stylePath: fileURLToPath(new URL("layoutOnly.css", import.meta.url)), ...SCREENSHOT_TAKEN };

const LOOKS_SHADOW_PIXELS = 1_500;

/** The part of the board clear of the panels, bars and tags of a fight of one against one. */
const FIELD = { x: 290, y: 70, width: 700, height: 670 };
/** Pixels of blood that one fight of one against one leaves at least; and how many crimson ones there may be without any. */
const BLOOD_LEFT = 600;
const NO_BLOOD = 200;

// Drawn on the CPU, the 3D board makes every test here slow.
test.describe.configure({ timeout: 180_000 });

const ready = (page: Page) => expect(page.locator(".skirmish")).toHaveAttribute("data-state", "ready", DRAWN);
const side = (page: Page, id: string) => page.locator(`[data-side="${id}"]`);
/** The bar's button that names the board now and opens the tray of boards. */
const boardButton = (page: Page) => page.getByTestId("board-picker").getByRole("button", { name: /^Board/ });
const count = (page: Page, id: string) => page.getByTestId(`${id}-count`);

/** How many pixels of the field are crimson, as blood is even by night; fires are orange. */
async function crimson(page: Page): Promise<number> {
  const picture = await page.screenshot({ clip: FIELD, ...SCREENSHOT_TAKEN });
  return countPixels(page, picture, (red, green, blue) => red > 24 && red > green * 2.5 && red > blue * 1.4 && blue >= green * 0.9);
}

test("the camp's top bar leads to the skirmish, which draws its board, shows its frame rate and leads back", async ({ page }) => {
  await startGame(page);
  await page.getByRole("link", { name: "Skirmish" }).click();
  // Cloudflare serves battle.html at /battle.
  await expect(page).toHaveURL(/\/battle/);
  await ready(page);
  await expect(boardButton(page)).toBeVisible();
  await expect(count(page, "south")).toHaveText("No fighters yet");
  await expect(page.getByTestId("frame-rate")).toContainText(/\d+ FPS/, DRAWN);
  await page.getByRole("link", { name: /Back/ }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
});

test("a link sets the skirmish up: board, warbands and fighters", async ({ page }) => {
  await page.goto("/battle.html?seed=1&terrain=street&south=landsknechts&north=mad-megs-mob&fighters=9");
  await ready(page);
  await expect(boardButton(page)).toContainText("Street with houses");
  await expect(side(page, "south").getByRole("button", { name: "Landsknecht company" })).toHaveAttribute("aria-pressed", "true");
  await expect(count(page, "south")).toHaveText("5 of 5 standing");
  await expect(count(page, "north")).toHaveText("4 of 4 standing");
  await expect(page).toHaveScreenshot("set-up.png", LAYOUT_ONLY);
});

test("set a fighter of each warband down and fight: the computer fights back until one side wins", async ({ page }) => {
  await page.goto("/battle.html?seed=5&terrain=open-field");
  await ready(page);
  await side(page, "south").locator(".recruit-card").first().click();
  await side(page, "north").locator(".recruit-card").first().click();
  await expect(count(page, "south")).toHaveText("1 of 1 standing");
  await expect(count(page, "north")).toHaveText("1 of 1 standing");
  const mine = side(page, "south").locator(".fighter-chip");
  await mine.click();
  await expect(mine).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("fighter-tag")).toHaveCount(1);
  expect(await crimson(page)).toBeLessThan(NO_BLOOD);
  // Clicking an enemy while a fighter of yours is chosen sends it to attack.
  await side(page, "north").locator(".fighter-chip").click();
  await page.getByRole("button", { name: "Fight" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(mine).toContainText(/Walking|Fighting/, DRAWN);
  await expect(page.getByTestId("banner")).toContainText("wins", WHOLE_BATTLE);
  await expect(page.locator(".fighter-chip.activity-down")).toHaveCount(1);
  // The blows that landed left blood on the ground.
  await expect.poll(() => crimson(page), DRAWN).toBeGreaterThan(BLOOD_LEFT);
});

test("a click on the board sends the chosen fighters there, and Escape lets them go", async ({ page }) => {
  await page.goto("/battle.html?seed=5&terrain=open-field&fighters=2");
  await ready(page);
  await side(page, "south").getByRole("button", { name: "Choose all" }).click();
  await expect(page.getByTestId("fighter-tag")).toHaveCount(1);
  const board = page.getByTestId("battlefield");
  const box = (await board.boundingBox())!;
  await board.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await page.getByRole("button", { name: "Fight" }).click();
  await expect(side(page, "south").locator(".fighter-chip")).toContainText("Walking", DRAWN);
  await board.press("Escape");
  await expect(page.getByTestId("fighter-tag")).toHaveCount(0);
});

test("dragging on the board turns the view, and the mouse wheel zooms in", async ({ page }) => {
  await page.goto("/battle.html?seed=5&terrain=open-field&fighters=4");
  await ready(page);
  await side(page, "south").getByRole("button", { name: "Choose all" }).click();
  const tags = page.getByTestId("fighter-tag");
  await expect(tags).toHaveCount(2);
  // The line from one chosen fighter's name tag to the other's, as the screen shows it.
  const between = async () => {
    const [a, b] = await Promise.all([tags.nth(0).boundingBox(), tags.nth(1).boundingBox()]);
    return { x: b!.x - a!.x, y: b!.y - a!.y };
  };
  const length = ({ x, y }: { x: number; y: number }) => Math.hypot(x, y);
  const angle = ({ x, y }: { x: number; y: number }) => Math.atan2(y, x);
  const board = page.getByTestId("battlefield");
  const box = (await board.boundingBox())!;
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const start = await between();
  await page.mouse.move(middle.x, middle.y);
  // While the CPU draws the board a wheel event can be lost, so the wheel turns again on every poll until the view has zoomed.
  await expect.poll(async () => {
    await page.mouse.wheel(0, -400);
    return length(await between());
  }, DRAWN).toBeGreaterThan(length(start) * 1.3);
  const zoomed = await between();
  await page.mouse.down();
  await page.mouse.move(middle.x + 150, middle.y, { steps: 10 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs(angle(await between()) - angle(zoomed)), DRAWN).toBeGreaterThan(0.3);
  // A drag is not a click: the chosen fighters were not sent anywhere.
  await expect(tags).toHaveCount(2);
});

test("another board or another warband for a side can be chosen at any time", async ({ page }) => {
  await page.goto("/battle.html?seed=2&terrain=street&fighters=4");
  await ready(page);
  await boardButton(page).click();
  const boards = page.getByRole("group", { name: "Boards" });
  await expect(boards.getByRole("button", { pressed: true })).toHaveText("Street with houses");
  // The last board of the list is within the window: the tray holds however many there are.
  await expect(boards.getByRole("button").last()).toBeInViewport();
  await boards.getByRole("button", { name: "Cave", exact: true }).click();
  await expect(boards).toHaveCount(0);
  await expect(boardButton(page)).toContainText("Cave");
  await expect(count(page, "south")).toHaveText("2 of 2 standing");
  await side(page, "north").getByRole("button", { name: "Mad Meg's mob" }).click();
  await expect(count(page, "north")).toHaveText("No fighters yet");
  await side(page, "south").getByRole("button", { name: "Computer" }).click();
  await expect(page.getByTestId("hint")).toContainText("computer");
  await ready(page);
  await expect(page).toHaveScreenshot("another-board.png", LAYOUT_ONLY);
});

test("Bomb drops a bomb where the board is clicked: the fighters it hits fall, and those it misses stay up", async ({ page }) => {
  await page.goto("/battle.html?seed=5&terrain=open-field&fighters=4");
  await ready(page);
  // A chosen fighter's name tag shows where it stands: the bomb goes off on the first one.
  await side(page, "south").getByRole("button", { name: "Choose all" }).click();
  const tag = (await page.getByTestId("fighter-tag").first().boundingBox())!;
  const bomb = page.getByRole("button", { name: "Bomb" });
  await bomb.click();
  await expect(bomb).toHaveAttribute("aria-pressed", "true");
  await page.mouse.click(tag.x + tag.width / 2, tag.y + tag.height * 1.5);
  await expect(side(page, "south").locator(".fighter-chip.activity-down")).not.toHaveCount(0, DRAWN);
  // The enemy across the board was out of its reach.
  await expect(count(page, "north")).toHaveText("2 of 2 standing");
  await bomb.click();
  await expect(bomb).toHaveAttribute("aria-pressed", "false");
});

test("Look draws the battlefield in another style, each loading every texture it needs, and the look chosen is kept", async ({ page }) => {
  // Five looks, each compiling its shaders on the CPU, take CI over the three minutes a test here gets.
  test.slow();
  const missing: string[] = [];
  page.on("response", (response) => {
    if (response.url().includes("/textures/styles/") && !response.ok()) missing.push(response.url());
  });
  await page.goto("/battle.html?seed=1&terrain=street&fighters=4");
  await ready(page);
  const look = page.getByRole("button", { name: /^Look/ });
  await expect(look).toContainText("As made");
  await look.click();
  const cards = page.locator(".look-card");
  await expect(cards).toHaveCount(6);
  // Each Chromium scales the pictures and blurs the tray's shadow a little differently (about 500 pixels between a cloud
  // session and CI), so the pictures are boxed out and that much is let through: a card or the tray out of place differs
  // by over 10,000.
  await expect(page).toHaveScreenshot("looks.png", { ...LAYOUT_ONLY, mask: [page.locator(".look-picture")], maxDiffPixels: LOOKS_SHADOW_PIXELS });
  // Every look in turn: its textures load and its light and outlines draw without an error (the fixture fails on any).
  for (const name of ["Hand-painted game", "Chunky painted", "Cel-shaded", "Ligne claire", "Gouache and ink"]) {
    if (!(await cards.first().isVisible())) await look.click();
    await page.getByRole("button", { name }).click();
    await expect(look).toContainText(name);
    await expect(page.locator(".look-card")).toHaveCount(0);
    await page.waitForLoadState("networkidle");
  }
  await expect(page.locator(".skirmish")).toHaveAttribute("data-look", "gouache-ink");
  expect(missing).toEqual([]);
  // The look chosen last is kept for next time; the address can ask for another.
  await page.goto("/battle.html?seed=1&terrain=street");
  await expect(page.locator(".skirmish")).toHaveAttribute("data-look", "gouache-ink");
  await page.goto("/battle.html?seed=1&terrain=street&look=as-made");
  await expect(page.locator(".skirmish")).toHaveAttribute("data-look", "as-made");
  await ready(page);
});
