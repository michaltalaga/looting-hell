import type { Locator, Page } from "@playwright/test";
import { atRest } from "./atRest.ts";
import { skipOpening } from "./battlePage.ts";
import { KIT_LAYOUT, chooseMission, goDown } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { OWN_COMPUTER, startGame } from "./newGame.ts";
import { DRAWN, TEST_IN_3D_MS } from "./patience.ts";
import { GLOW, glowOfHell } from "./pictures.ts";
import { hasDrolleries, hasLearnt } from "./savedGame.ts";

// Everybody in 3D before the gate of Hell once a battle is over: fates learnt, the loot put into the chest. Drawn on the CPU, so it runs with the other heavy 3D specs.
// With the tests' seed, the first quick battle fells three of the six who go: the leader dies, two are laid up.

/** Somebody walks over to the fallen one first, and everybody to the chest. */
const PLAYED_OUT = { timeout: 120_000 };
/** The screenshots are taken in this window, and the rest is played in a small one, drawn several times faster on a CPU. */
const WINDOW = { width: 960, height: 640 };
const SMALL_WINDOW = { width: 480, height: 320 };
/** The least that is promised for plundering the sunken farm, in gold. */
const PROMISED_FOR_THE_FARM = 150;
/** What a band has learnt that is one battle short of its second level. */
const NEARLY_A_LEVEL = 5;
/** Somebody who sits up is at least this many times as tall as lying. */
const SAT_UP = 1.5;

test.describe.configure({ timeout: TEST_IN_3D_MS });
test.use({ viewport: WINDOW });

const fallen = (page: Page, name: string) => page.getByTestId("after-battle").locator(".fate-tag").filter({ hasText: name });
/** How tall somebody is on the screen, in pixels. */
const tallness = async (page: Page, name: string) => (await fallen(page, name).boundingBox())?.height ?? Number.NaN;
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

test("after a battle the fallen lie before the gate, a click on one shows whether they get up, the gold goes into the chest, and who rises a level is told of it plainly", async ({ page }) => {
  await startGame(page);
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

  const lying = { leader: await tallness(page, "Mother Geertruy"), wounded: await tallness(page, "Neel Ladle") };
  await page.setViewportSize(SMALL_WINDOW);
  await screen.getByRole("button", { name: "Faster" }).click();
  await fallen(page, "Neel Ladle").click();
  await expect(fallen(page, "Neel Ladle")).toHaveAttribute("data-fate", "wounded", PLAYED_OUT);
  await expect(screen).toHaveAttribute("data-phase", "choosing", DRAWN);
  await fallen(page, "Mother Geertruy").click();
  await expect(fallen(page, "Mother Geertruy")).toHaveAttribute("data-fate", "dead", PLAYED_OUT);
  await expect(screen).toHaveAttribute("data-phase", "choosing", DRAWN);
  await noteFaintestLevel(screen);
  await screen.locator(".fate-tag:not([data-fate])").click();
  await expect(screen).toHaveAttribute("data-phase", "looting", PLAYED_OUT);
  await expect(page.getByTestId("aftermath-total")).toHaveText("0");
  await expect(page.getByTestId("takings")).toHaveText(/^[1-9]\d*$/, PLAYED_OUT);
  await expect(screen).toHaveAttribute("data-phase", "known", PLAYED_OUT);
  await expect(screen).toHaveAttribute("data-faintest-level", "1");
  // Everybody is seen again as from the start, in the window of the start: the wounded one sits up, the dead one lies where they lay.
  await page.setViewportSize(WINDOW);
  await expect.poll(() => tallness(page, "Neel Ladle"), DRAWN).toBeGreaterThan(lying.wounded * SAT_UP);
  await expect.poll(async () => Math.abs((await tallness(page, "Mother Geertruy")) - lying.leader), DRAWN).toBeLessThan(2);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("after-battle-3d-known.png", { ...KIT_LAYOUT, ...DRAWN });

  // Whoever is pointed at lights up, and a click on them, not on their name alone, opens their card.
  const neel = await fallen(page, "Neel Ladle").getAttribute("data-fighter");
  const body = await atRest(screen.locator(`[data-covers="fighter ${neel}"]`));
  await page.mouse.move(body.x + body.width / 2, body.y + body.height / 2);
  await expect(fallen(page, "Neel Ladle")).toHaveClass(/pointed/);
  await page.mouse.down();
  await page.mouse.up();
  await expect(screen.locator("[data-fighter-card]")).toContainText("Neel Ladle");
  // The band comes out from behind the card.
  const card = (await screen.locator(".camp-card-slot").boundingBox())!;
  await expect.poll(() => screen.locator("[data-covers]").evaluateAll((all) => Math.max(...all.map((each) => each.getBoundingClientRect().right))), DRAWN).toBeLessThanOrEqual(card.x);
});

test.describe("on the computer that serves the game", () => {
  test.use({ ...OWN_COMPUTER, viewport: SMALL_WINDOW });

  test("a band that comes back laden has nothing to declare to Hell's customs, whoever wanted the mission done pays for it, and then what the band found is sold off the pile, piece by piece", async ({ page }) => {
    await startGame(page);
    await hasDrolleries(page, ["customs"]);
    await chooseMission(page, "Plunder the sunken farm");
    await goDown(page);
    await skipOpening(page);
    // Won as picked, the band has on it all that it could have found.
    await page.getByTestId("end-battle").getByRole("button").click();
    await page.getByRole("group", { name: "End the battle" }).getByRole("button", { name: "End the battle" }).click();
    await page.getByRole("button", { name: "Count the losses" }).click(DRAWN);

    const screen = page.getByTestId("after-battle");
    const client = page.getByTestId("client");
    const sold = page.waitForFunction(() => [...document.querySelectorAll(".find-price")].some((price) => price.classList.contains("told")), undefined, { polling: "raf", ...PLAYED_OUT });
    // Said for a few seconds only, whole in the picture.
    const asked = page.waitForFunction(
      () => {
        const words = [...document.querySelectorAll(".spoken-words")].find(({ textContent }) => textContent === "Anything to declare?")?.getBoundingClientRect();
        return words !== undefined && words.width > 0 && words.left >= 0 && words.top >= 0 && words.right <= innerWidth && words.bottom <= innerHeight;
      },
      undefined,
      { polling: "raf", ...PLAYED_OUT },
    );
    await expect(screen).toHaveAttribute("data-phase", "looting", DRAWN);
    await screen.getByRole("button", { name: "Faster" }).click();
    const customs = page.getByTestId("customs");
    await expect(customs).toContainText("Waits for your declaration");
    await expect(client).toBeHidden();
    await asked;
    await expect(customs).toContainText("Stamped: nothing to declare", PLAYED_OUT);
    await expect(client).toContainText("Grete Huber", PLAYED_OUT);
    const waiting = (await client.textContent()) ?? "";
    await expect(client).not.toHaveText(waiting, PLAYED_OUT);
    await sold;
    await expect(screen).toHaveAttribute("data-phase", "known", PLAYED_OUT);
    await expect(screen.locator(".find-price.told")).toHaveCount(0);
    const total = Number(await page.getByTestId("aftermath-total").textContent());

    // All of it is written down: what was promised, and what was found beside that.
    await page.setViewportSize(WINDOW);
    await screen.getByRole("button", { name: "Details" }).click();
    const details = page.getByTestId("battle-details");
    await expect(details).toContainText(/Painting|Silver chalice|Brass candlestick/);
    expect(total).toBeGreaterThan(PROMISED_FOR_THE_FARM);
  });
});
