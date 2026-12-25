import type { Page } from "@playwright/test";
import { band, building, chooseMission, coffer, hires, learnFates, missions, turnTo } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { OWN_COMPUTER, startGame } from "./newGame.ts";

// Every screen fits the window of a laptop, so that nothing on it has to be scrolled to. What fits a low window fits a tall one.
test.use({ draws3d: false });

const LAPTOPS = [{ width: 1536, height: 730 }, { width: 1366, height: 633 }];

/** What scrolls down on the page, by its class: the page itself or a box on it. */
const scrolling = (page: Page) =>
  page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll("body *")]
      .filter((part) => part.scrollHeight > part.clientHeight + 1 && (part === document.documentElement || (part.checkVisibility() && /auto|scroll/.test(getComputedStyle(part).overflowY))))
      .map((part) => (part === document.documentElement ? "the page" : part.className))
  );

async function expectToFit(page: Page, screen: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  for (const size of LAPTOPS) {
    await page.setViewportSize(size);
    await expect.poll(() => scrolling(page), `${screen} at ${size.width} by ${size.height}`).toEqual([]);
  }
}

test("the title, the player's games and the choice of a warband fit a laptop's window", async ({ page }) => {
  await page.goto("/");
  await expectToFit(page, "the title");
  await page.getByRole("menuitem", { name: "Options" }).click();
  await expect(page.getByTestId("options")).toBeInViewport({ ratio: 1 });
  await expectToFit(page, "the options");
  await page.goto("/games");
  await expectToFit(page, "the games");
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page.getByRole("button", { name: "Lead Mad Meg's mob" })).toBeVisible();
  await expectToFit(page, "the choice of a warband");
});

test("the games of a player with several fit a laptop's window", async ({ page }) => {
  for (const warband of ["Mad Meg's mob", "Landsknecht company", "Mad Meg's mob"]) await startGame(page, warband);
  await page.goto("/games");
  await expect(page.getByRole("button", { name: "Continue" })).toHaveCount(3);
  await expectToFit(page, "the games");
});

test.describe("on the computer that serves the game", () => {
  test.use(OWN_COMPUTER);

  test("the choice of how a warband starts fits a laptop's window", async ({ page }) => {
    await page.goto("/games");
    await page.getByRole("button", { name: "New game" }).click();
    await expect(page.getByRole("group", { name: "How the band starts" })).toBeVisible();
    await expectToFit(page, "the choice of a warband and its start");
  });

  test("a fighter's card with every status open and nearly all of them given fits a laptop's window", async ({ page }) => {
    await startGame(page);
    await (await band(page)).last().click();
    const statuses = page.getByTestId("statuses");
    await expectToFit(page, "the card of a fighter");
    await statuses.getByText("Status").click();
    for (const status of ["Cracked skull", "Lost an eye", "Smashed leg", "Mangled hand", "Owed wages"]) await statuses.getByRole("button", { name: status }).click();
    await expect(statuses.getByRole("button", { pressed: true })).toHaveCount(5);
    await expectToFit(page, "the card of a fighter with the statuses open");
  });
});

for (const warband of ["Mad Meg's mob", "Landsknecht company"]) {
  test(`the camp of ${warband}, its cards and its missions fit a laptop's window`, async ({ page }) => {
    await startGame(page, warband);
    await turnTo(page, "buildings");
    await expectToFit(page, "the buildings");
    await page.getByRole("button", { name: /^Look/ }).click();
    await expect(page.getByRole("group", { name: "Looks" })).toBeInViewport({ ratio: 1 });
    await expectToFit(page, "the looks to choose from");
    await page.getByRole("button", { name: /^Look/ }).click();
    await page.getByTestId("sound").getByRole("button").click();
    await expect(page.getByRole("group", { name: "Sound" })).toBeInViewport({ ratio: 1 });
    await expectToFit(page, "the sound options");
    await page.keyboard.press("Escape");
    await building(page, "bell-of-alarms");
    await expectToFit(page, "a building's card");
    await band(page);
    await expectToFit(page, "the band");
    await hires(page);
    await expectToFit(page, "the hires");
    await coffer(page);
    await expectToFit(page, "the ledger");
    await missions(page);
    await expectToFit(page, "the missions");
  });

  test(`${warband} picked for a mission, and what became of it, fit a laptop's window`, async ({ page }) => {
    await startGame(page, warband);
    await chooseMission(page, "Break into the counting house");
    await expectToFit(page, "the team");
    await page.getByRole("button", { name: "Quick battle" }).click();
    await expect(page.getByTestId("after-battle")).toHaveAttribute("data-phase", /choosing|known/);
    await expectToFit(page, "everybody after the battle");
    await learnFates(page);
    await expectToFit(page, "the aftermath");
  });
}
