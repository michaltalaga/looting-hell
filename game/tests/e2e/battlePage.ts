import type { Locator, Page } from "@playwright/test";
import type { Box } from "./atRest.ts";
import { atRest } from "./atRest.ts";
import { expect } from "./fixtures.ts";
import { DRAWN } from "./patience.ts";
import { framesDrawn } from "./pictures.ts";
import { layoutOnly } from "./screenshots.ts";

// What the battle's browser tests share.

/** How long a stretch of the way may take a band to walk, drawn at a couple of frames a second. */
const WALKED = { timeout: 120_000 };
/** The computer's whole turn, played out step by step at a couple of frames a second. */
export const ENEMY_TURN = { timeout: 120_000 };
/** How long it may take to where a sign shows, with every stop on the way. */
const FOLLOWED = { timeout: 240_000 };
/** How long to look for a button that may just have gone. */
const QUICKLY = { timeout: 5_000 };
/** More than the wheel ever has to turn, in the pixels it reports: the view goes as far out, or as near, as the game lets it, wherever it was. */
const ALL_THE_WAY = 3000;
/** Where the band stands in the window as a battle begins, as shares of its width and of its height from the top: the view goes away from there, as far as it can, for the whole field to be in the window. */
const BAND_COMES_IN = { across: 0.5, down: 0.72 };
/** How far out from the nearest it can be the view is for a fight, about as near as a battle begins, in the pixels a wheel reports. */
const NEAR_BY = 700;
/** Where the band goes with the whole field in the window, one after another: up the middle of the field, then round it, clear of the panels. */
const ROUND_THE_FIELD: readonly (readonly [across: number, down: number])[] = [[0.5, 0.55], [0.63, 0.45], [0.63, 0.3], [0.5, 0.26], [0.38, 0.3], [0.36, 0.55], [0.5, 0.65], [0.64, 0.66]];
/** How often it goes round at most: guards may be elsewhere on their round as it comes by. */
const ROUNDS = 3;
/** How long the view takes at most to get where it is going, in seconds, and in frames where few are drawn. */
const GLIDES = { seconds: 1, frames: 4 };

/** How a battle's screenshots are compared: by layout only, with the 3D board, the letters and the UI kit's pictures left out. Drawn on the CPU, taking one takes seconds. */
export const LAYOUT_ONLY = { ...layoutOnly("kitPieces.css", "layoutOnly.css"), ...DRAWN };
/** The same once a fight has begun, without what its course leaves on the screen. */
export const FIGHT_LAYOUT_ONLY = { ...layoutOnly("kitPieces.css", "layoutOnly.css", "fightLayout.css"), ...DRAWN };

/** Waits for a battle that is opening to be ready, skipping its splash by a key as a player may, which leaves the panels and the board to the player. */
export async function skipOpening(page: Page): Promise<Locator> {
  const battle = page.getByTestId("hex-battle");
  await battle.waitFor(DRAWN);
  await page.keyboard.press("Escape");
  await expect(battle).toHaveAttribute("data-opening", "over", DRAWN);
  await expect(page.getByTestId("battle-opening")).toHaveCount(0, DRAWN);
  await expect(battle).toHaveAttribute("data-state", "ready", DRAWN);
  return battle;
}

/** Waits until everybody who fights, the enemies not yet seen too, is ready to be shown: the battle has nothing left to load then. */
export async function everybodyReady(page: Page, timeout = DRAWN.timeout): Promise<void> {
  await page.getByTestId("hex-battle").and(page.locator('[data-state="ready"]:not([data-expecting])')).waitFor({ timeout });
}

/** The player's fighters who stand like this, such as those who still wait to act, as the panel shows them. */
export const chips = (page: Page, standing: string): Locator => page.locator(`.band .tactics-chip.standing-${standing}`);

/** Those of the player's fighters who go where the next click sends them. */
export const picked = (page: Page): Locator => page.locator('.tactics-chip[aria-pressed="true"]');

const isWalking = async (page: Page) => (await page.getByTestId("hex-battle").getAttribute("data-phase")) === "walking";

/** Waits until everybody of the band has got to where they were sent, or a fight has begun on the way. */
const bandHasStopped = (page: Page) => expect.poll(async () => !(await isWalking(page)) || (await chips(page, "underWay").count()) === 0, WALKED).toBe(true);

/**
 * Presses something that may be gone already. The page is told of the press, with no use of the mouse: a click of Playwright's
 * that its time limit cuts off, as on a machine that draws a frame a second, goes on keeping the mouse from everything else on the page.
 */
async function press(button: Locator): Promise<void> {
  await button.dispatchEvent("click", {}, QUICKLY).catch(() => {});
}

/** What the line under the board says once an order can't be carried out after all. */
const CALLED_OFF = "is called off";

/** How far below its name tag a fighter's head is in a small window, in pixels: whoever stands before them may hide the rest. */
const HEAD_BELOW_TAG = 20;

/** Where in that window the head of whoever has this name tag is. */
export const headUnder = ({ x, y, width, height }: Box): { readonly x: number; readonly y: number } => ({ x: x + width / 2, y: y + height + HEAD_BELOW_TAG });

/** What ends the turn of the one acting, whether they then load what they have shot with or not. */
export const endButton = (page: Page): Locator => page.getByRole("button", { name: /^(End activation|Load and end)$/ });

/** Has the next of the player's fighters act, once it is their turn, in a small window: gives their name. */
export async function chooseNext(page: Page): Promise<string> {
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  const next = chips(page, "ready").first();
  const name = (await next.locator(".chip-name").textContent()) ?? "";
  await next.click();
  await expect(chips(page, "acting")).toHaveCount(1);
  // The walk and the odds show a frame later.
  await framesDrawn(page);
  return name;
}

/** The cursor the browser has for the mouse over the board. */
export const boardCursor = (page: Page) => page.getByTestId("battlefield").evaluate((board) => getComputedStyle(board).cursor);

/** Looks for the mouse over the board to be the game's own cursor for a blow by hand, or for a shot. */
export const expectToAim = (page: Page, attack: "strike" | "shoot") =>
  expect.poll(() =>
    page.getByTestId("battlefield").evaluate((board, name) => {
      const wanted = board.parentElement!.appendChild(document.createElement("i"));
      wanted.style.cursor = `var(${name})`;
      const { cursor } = getComputedStyle(wanted);
      wanted.remove();
      return getComputedStyle(board).cursor === cursor;
    }, `--cursor-${attack}`), DRAWN).toBe(true);

/** Whether it is the player's turn now. A battle that ends just then says nothing of turns any more, so this never waits for it to. */
export const isYourTurn = async (page: Page): Promise<boolean> => (await page.getByTestId("turn").allTextContents()).includes("Your turn");

/** What the one acting still has for this round, as their portrait says it, such as "4 of 6 action points"; nothing once nobody is acting. */
export const toldOfActing = async (page: Page): Promise<string> => (await chips(page, "acting").locator(".chip-doing").allTextContents()).join();

/**
 * Has the one acting attack whoever's head is at this spot by a click, by hand or by a shot, and waits until the line of news has told of it in these
 * words, once the blow has landed, and they may go on with fewer action points or are done for this round. The page itself looks for the words at every
 * frame: an enemy may strike three seconds later, and the line then tells of that instead, all that a slow machine's looks from outside may find.
 * Says whether they attacked: whoever has to walk up first may find that it can't be done any more, as when an enemy moved or stood there unseen.
 */
export async function attackByClick(page: Page, { x, y }: { readonly x: number; readonly y: number }, attack: "strike" | "shoot", told: string): Promise<boolean> {
  await page.mouse.move(x, y);
  await expectToAim(page, attack);
  const before = await toldOfActing(page);
  const isTold = page.waitForFunction(
    ({ told, calledOff }) => {
      const says = (line: string, words: string) => document.querySelector(`[data-testid="${line}"]`)?.textContent?.includes(words);
      return says("news-line", told) ? "attacked" : says("hint", calledOff) && "called off";
    },
    { told, calledOff: CALLED_OFF },
    { polling: "raf", ...ENEMY_TURN },
  );
  const [answer] = await Promise.all([isTold, page.mouse.click(x, y)]);
  if ((await answer.jsonValue()) === "called off") return false;
  await expect.poll(async () => {
    const left = await toldOfActing(page);
    return left === "" || (left !== before && (await isYourTurn(page)));
  }, ENEMY_TURN).toBe(true);
  return true;
}

/** Has the view go to an enemy, by their portrait, as they may stand under a button or beyond the window's edge, and says where their head is then. */
async function headOfEnemy(page: Page, id: string): Promise<{ readonly x: number; readonly y: number }> {
  await page.locator(`.enemies .tactics-chip[data-fighter="${id}"]`).click(DRAWN);
  return headUnder(await atRest(page.locator(`[data-testid="fighter-tag"][data-fighter="${id}"]`)));
}

/** Has the one acting, of this name, strike an enemy in reach by a click on them, or shoot at one, and waits until the blow has landed; says whether they struck; `told` is what the line of news then says. They may have the action points for another then. */
export async function strikeInReach(page: Page, name: string, told = `${name} strikes`, attack: "strike" | "shoot" = "strike"): Promise<boolean> {
  const odds = page.getByTestId("hit-chance");
  if ((await odds.count()) === 0) return false;
  await expect(odds.first()).toHaveText(/^\d+%$/);
  const id = (await page.getByTestId("fighter-tag").filter({ has: odds }).first().getAttribute("data-fighter")) ?? "";
  const isStruck = await attackByClick(page, await headOfEnemy(page, id), attack, told);
  // What else they may strike shows a frame later.
  await framesDrawn(page);
  return isStruck;
}

/** Has the next of the player's fighters strike for as long as an enemy is in reach and their action points last, and ends their turn then. */
export async function strikeAllTurn(page: Page): Promise<void> {
  const name = await chooseNext(page);
  while (await strikeInReach(page, name));
  if (await toldOfActing(page)) await endButton(page).click();
}

/** Waits until the view has got where it was going. */
const viewArrived = (page: Page) =>
  page.evaluate(({ seconds, frames }) =>
    new Promise<void>((resolve) => {
      const from = performance.now();
      let drawn = 0;
      const look = () => {
        drawn += 1;
        if (drawn >= frames && performance.now() - from >= seconds * 1000) resolve();
        else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }), GLIDES);

/** Turns the wheel over a spot of the window, which goes away from the board where more than 0. The page is told of it, as a wheel's own event may be lost while the CPU draws the board. */
export async function turnWheel(page: Page, wheel: number, across: number, down: number): Promise<void> {
  const { width, height } = page.viewportSize()!;
  await page.getByTestId("battlefield").dispatchEvent("wheel", { deltaY: wheel, clientX: width * across, clientY: height * down, cancelable: true });
  await viewArrived(page);
}

/** Goes so far out that the whole field is in the window, however large it is and however near the view was. */
const seeTheWholeField = (page: Page): Promise<void> => turnWheel(page, ALL_THE_WAY, BAND_COMES_IN.across, BAND_COMES_IN.down);

/** Comes as near again as a fight is looked at, whatever the field and the band. */
async function comeNear(page: Page): Promise<void> {
  await turnWheel(page, -ALL_THE_WAY, 0.5, 0.5);
  await turnWheel(page, NEAR_BY, 0.5, 0.5);
}

/** Has the page press Pause whenever the band has stopped, as a quick player would, so that what the guards do meanwhile doesn't go by how long a machine takes from one step of a test to the next. For a test that then calls "Go on". */
export async function pauseAtEveryStop(page: Page): Promise<void> {
  await page.evaluate(() => {
    const look = () => {
      const battle = document.querySelector('[data-testid="hex-battle"][data-phase="walking"]:not([data-opening]), [data-testid="hex-battle"][data-phase="walking"][data-opening="over"]');
      const isOnTheWay = battle?.querySelector(".band .tactics-chip.standing-underWay");
      if (battle && !isOnTheWay) [...battle.querySelectorAll("button")].find(({ textContent }) => textContent === "Pause")?.click();
      requestAnimationFrame(look);
    };
    look();
  });
}

/** Sends the whole band to what the sign over the board stands for, by a click on it, and again each time a guard who comes in sight stops them, until this holds. */
export async function followSign(page: Page, isDone: () => Promise<void>): Promise<void> {
  await expect(async () => {
    await seeTheWholeField(page);
    await press(page.getByRole("button", { name: "Pick all" }));
    const { x, y, width, height } = await atRest(page.getByTestId("goal-sign"));
    await page.mouse.click(x + width / 2, y + height / 2);
    await press(page.getByRole("button", { name: "Go on" }));
    await framesDrawn(page);
    await bandHasStopped(page);
    await isDone();
  }).toPass(FOLLOWED);
}

const isPaused = async (page: Page) => (await page.getByTestId("turn").textContent(QUICKLY)) === "Paused";

/** Stops time if the band, walking about, has an enemy in sight, and says where in the window that one's head is then; null if there is none. */
async function enemyInSight(page: Page): Promise<{ readonly x: number; readonly y: number } | null> {
  const portrait = page.locator(".enemies .tactics-chip").first();
  if ((await portrait.count()) === 0) return null;
  if (!(await isPaused(page))) await press(page.getByRole("button", { name: "Pause" }));
  await framesDrawn(page);
  if ((await portrait.count()) === 0 || !(await isWalking(page))) return null;
  // Only with the mouse on their portrait is their tag over their head.
  return headOfEnemy(page, (await portrait.getAttribute("data-fighter", DRAWN)) ?? "");
}

/**
 * Walks the whole band up the field and round it, seen from so far that all of it is in the window, until the fight begins; then the view
 * comes near again. Whenever an enemy is in sight as they stop, they attack: to go on until they are noticed is a matter of
 * luck, as guards may look the other way each time they come by.
 */
export async function meetTheEnemy(page: Page): Promise<void> {
  const { width, height } = page.viewportSize()!;
  await seeTheWholeField(page);
  await bandHasStopped(page);
  for (const [across, down] of Array.from({ length: ROUNDS }, () => ROUND_THE_FIELD).flat()) {
    if (!(await isWalking(page))) break;
    // Picked anew each time: where one of the band stood on the last spot, the click there picked them alone.
    await press(page.getByRole("button", { name: "Pick all" }));
    const spot = (await enemyInSight(page)) ?? { x: width * across, y: height * down };
    await page.mouse.click(spot.x, spot.y);
    await framesDrawn(page);
    if (await isPaused(page)) await press(page.getByRole("button", { name: "Go on" }));
    await bandHasStopped(page);
  }
  await expect(page.getByTestId("hex-battle")).toHaveAttribute("data-phase", "fighting");
  await viewArrived(page);
  await comeNear(page);
}
