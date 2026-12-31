import type { Locator, Page } from "@playwright/test";
import { atRest } from "./atRest.ts";
import { skipOpening } from "./battlePage.ts";
import { KIT_LAYOUT, brought, chooseMission, funds, goDown, learnAll, scene } from "./campPage.ts";
import { LEADER_FALLS } from "./dice.ts";
import { expect, test } from "./fixtures.ts";
import { OWN_COMPUTER, startGame } from "./newGame.ts";
import { DRAWN, TEST_IN_3D_MS } from "./patience.ts";
import { GLOW, glowOfHell } from "./pictures.ts";
import { hasDone, hasDrolleries, hasLearnt } from "./savedGame.ts";

// Everybody before the gate of Hell once a battle is over, as they are drawn: their fates learnt there, and then what they brought home handed over and sold in the camp. Drawn on the CPU, so it runs with the other heavy 3D specs.
// By dice of their own, the first quick battle fells three of the six who go: the leader dies, two are laid up.

const { seed: SEED, leader: LEADER, laidUp: [WOUNDED] } = LEADER_FALLS;

/** Somebody walks over to the fallen one first; in the camp the whole band walks down the road. */
const PLAYED_OUT = { timeout: 120_000 };
/** The screenshots are taken in this window, and the rest is played in a small one, drawn several times faster on a CPU. */
const WINDOW = { width: 960, height: 640 };
const SMALL_WINDOW = { width: 480, height: 320 };
/** The least that is promised for plundering the sunken farm, in gold. */
const PROMISED_FOR_THE_FARM = 150;
/** The model of what is to be brought from there. */
const ASKED_FOR = "/iron-strongbox-";
/** What a band has learnt that is one battle short of its second level. */
const NEARLY_A_LEVEL = 5;
/** The sheet has a line more once all is known, for which the viewer moves a little: whoever lies there comes out no more than so many pixels taller or shorter. */
const ANOTHER_LINE = 5;
/** Somebody who sits up is at least this many times as tall as lying. */
const SAT_UP = 1.5;

test.describe.configure({ timeout: TEST_IN_3D_MS });
test.use({ viewport: WINDOW });

const fallen = (page: Page, name: string) => page.getByTestId("after-battle").locator(".fate-tag").filter({ hasText: name });
/** How tall somebody is on the screen, in pixels. */
const tallness = async (page: Page, name: string) => (await fallen(page, name).boundingBox())?.height ?? Number.NaN;
/** Waits until somebody says this, their words whole in the picture: they are there for a few seconds only. */
const seenWhole = (page: Page, words: string) =>
  page.waitForFunction(
    (said) => {
      const box = [...document.querySelectorAll(".spoken-words")].find(({ textContent }) => textContent === said)?.getBoundingClientRect();
      return box !== undefined && box.width > 0 && box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
    },
    words,
    { polling: "raf", timeout: TEST_IN_3D_MS },
  );
/** Two say something at once, and neither's words lie over the other's. */
const bothReadable = (page: Page) =>
  page.waitForFunction(
    () => {
      const [one, other, ...more] = [...document.querySelectorAll(".spoken-words")].map((words) => words.getBoundingClientRect());
      return one !== undefined && other !== undefined && more.length === 0 && (one.bottom <= other.top + 1 || other.bottom <= one.top + 1);
    },
    undefined,
    { polling: "raf", timeout: TEST_IN_3D_MS },
  );
/** Has the page itself note, picture by picture, how solid the words of a new level are at their faintest: they once faded in over the light behind them, too briefly to be seen from here. */
const noteFaintestLevel = (screen: Locator) =>
  screen.evaluate((element) => {
    let faintest = 1;
    const look = () => {
      for (const words of element.querySelectorAll(".risen .growth-levels")) {
        let solid = 1;
        for (let part: Element | null = words; part && part !== element; part = part.parentElement) solid *= Number(getComputedStyle(part).opacity);
        faintest = Math.min(faintest, solid);
        element.setAttribute("data-faintest-level", String(faintest));
      }
      if (element.isConnected) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });

test("after a battle the fallen lie before the gate, a click on one shows whether they get up, and whoever rises a level is told of it plainly", async ({ page }) => {
  await startGame(page, "Mad Meg's mob", SEED);
  await hasLearnt(page, NEARLY_A_LEVEL);
  await chooseMission(page, "Plunder the sunken farm");
  await page.getByRole("button", { name: "Quick battle" }).click();
  const screen = page.getByTestId("after-battle");
  await expect(screen.locator('[data-view="gate"]')).toHaveAttribute("data-state", "ready", DRAWN);
  await expect(screen).toHaveAttribute("data-phase", "choosing", DRAWN);
  await expect(screen.locator("[data-fighter]")).toHaveCount(6);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("after-battle-3d.png", { ...KIT_LAYOUT, ...DRAWN });
  expect(await glowOfHell(page, screen, DRAWN)).toBeGreaterThan(GLOW);

  const lying = { leader: await tallness(page, LEADER), wounded: await tallness(page, WOUNDED.name) };
  await page.setViewportSize(SMALL_WINDOW);
  await screen.getByRole("button", { name: "Faster" }).click();
  await fallen(page, WOUNDED.name).click();
  await expect(fallen(page, WOUNDED.name)).toHaveAttribute("data-fate", "wounded", PLAYED_OUT);
  await expect(screen).toHaveAttribute("data-phase", "choosing", DRAWN);
  await fallen(page, LEADER).click();
  await expect(fallen(page, LEADER)).toHaveAttribute("data-fate", "dead", PLAYED_OUT);
  await expect(screen).toHaveAttribute("data-phase", "choosing", DRAWN);
  await noteFaintestLevel(screen);
  await screen.locator(".fate-tag:not([data-fate])").click();
  await expect(screen).toHaveAttribute("data-phase", "known", PLAYED_OUT);
  await expect(screen).toHaveAttribute("data-faintest-level", "1");
  // Everybody is seen again as from the start, in the window of the start: the wounded one sits up, the dead one lies where they lay.
  await page.setViewportSize(WINDOW);
  await expect.poll(() => tallness(page, WOUNDED.name), DRAWN).toBeGreaterThan(lying.wounded * SAT_UP);
  await expect.poll(async () => Math.abs((await tallness(page, LEADER)) - lying.leader), DRAWN).toBeLessThan(ANOTHER_LINE);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("after-battle-3d-known.png", { ...KIT_LAYOUT, ...DRAWN });

  // Whoever is pointed at lights up, and a click on them, not on their name alone, opens their card.
  const wounded = await fallen(page, WOUNDED.name).getAttribute("data-fighter");
  const body = await atRest(screen.locator(`[data-covers="fighter ${wounded}"]`));
  await page.mouse.move(body.x + body.width / 2, body.y + body.height / 2);
  await expect(fallen(page, WOUNDED.name)).toHaveClass(/pointed/);
  await page.mouse.down();
  await page.mouse.up();
  await expect(screen.locator("[data-fighter-card]")).toContainText(WOUNDED.name);
  // The band comes out from behind the card.
  const card = (await screen.locator(".camp-card-slot").boundingBox())!;
  await expect.poll(() => screen.locator("[data-covers]").evaluateAll((all) => Math.max(...all.map((each) => each.getBoundingClientRect().right))), DRAWN).toBeLessThanOrEqual(card.x);
});

test.describe("on the computer that serves the game", () => {
  test.use({ ...OWN_COMPUTER, viewport: SMALL_WINDOW });

  test("Hell's customs ask at its gate for anything to declare, whoever wanted the mission done pays there next, and then what the band found is sold in the camp, piece by piece", async ({ page }) => {
    await startGame(page);
    await hasDrolleries(page, ["customs"]);
    await chooseMission(page, "Plunder the sunken farm");
    await goDown(page);
    await skipOpening(page);
    // Won as picked, the band has on it all that it could have found.
    await page.getByTestId("end-battle").getByRole("button").click();
    await page.getByRole("group", { name: "End the battle" }).getByRole("button", { name: "End the battle" }).click();
    await page.getByRole("button", { name: "Count the losses" }).click(DRAWN);
    await learnAll(page, DRAWN);

    // All of it is written down: what was promised, and what was found beside that.
    await expect(brought(page)).toContainText(/Painting|Silver chalice|Brass candlestick|\d things/);
    expect(Number(/(\d+) gold( in all)?$/.exec((await brought(page).textContent()) ?? "")?.[1])).toBeGreaterThan(PROMISED_FOR_THE_FARM);
    const sold = page.waitForFunction(() => document.querySelector(".find-price.told") !== null, undefined, { polling: "raf", timeout: TEST_IN_3D_MS });
    const asked = seenWhole(page, "Anything to declare?");
    const answered = seenWhole(page, "No. Nothing to declare.");
    const readable = bothReadable(page);
    const stamped = seenWhole(page, "So noted. Next!");
    await page.getByRole("button", { name: "Back to camp" }).click();

    const client = page.getByTestId("client");
    await expect(client).toContainText("Grete Huber", DRAWN);
    await expect(client).toBeInViewport();
    // It is theirs from the start, whether or not anybody looks on.
    const coffer = (await funds(page).textContent()) ?? "";
    const waiting = (await client.textContent()) ?? "";
    await asked;
    await answered;
    await readable;
    await stamped;
    await expect(client).toHaveText(waiting);
    await expect(client).not.toHaveText(waiting, PLAYED_OUT);
    await sold;
    await expect(client).toHaveCount(0);
    await expect(funds(page)).toHaveText(coffer);
  });

  test("what somebody was given for a mission stands in the camp on another day too", async ({ page }) => {
    const chests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes(ASKED_FOR)) chests.push(request.url());
    });
    await startGame(page);
    await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
    expect(chests).toEqual([]);
    await hasDone(page, ["sunken-farm"]);
    await expect.poll(() => chests, DRAWN).toHaveLength(1);
  });
});
