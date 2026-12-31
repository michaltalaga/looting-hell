import type { Page } from "@playwright/test";
import { atRest } from "./atRest.ts";
import { band, funds, hire } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { SEED } from "./dice.ts";
import { GAMES_LAYOUT, leadWarband, OWN_COMPUTER } from "./newGame.ts";

test.use({ draws3d: false, ...OWN_COMPUTER });

/** Chooses how the band starts, on the page where a new game's warband is chosen. */
async function chooseStart(page: Page, start: string) {
  await page.goto(`/games?seed=${SEED}`);
  await page.getByRole("button", { name: "New game" }).click();
  const option = page.getByRole("group", { name: "How the band starts" }).getByRole("button", { name: start });
  await option.click();
  await expect(option).toHaveAttribute("aria-pressed", "true");
}

test("a band starts with its leader alone, and gold to recruit the rest", async ({ page }) => {
  await chooseStart(page, "Leader only");
  const mob = page.getByRole("article", { name: "Mad Meg's mob" });
  await expect(mob.getByRole("img")).toHaveCount(1);
  await expect(page).toHaveScreenshot("leader-only.png", GAMES_LAYOUT);
  await leadWarband(page, "Mad Meg's mob");
  await expect(band(page)).toHaveCount(1);
  await expect(funds(page)).toHaveText("645");
  await hire(page, "Rioter");
  await expect(band(page)).toHaveCount(2);
  await expect(funds(page)).toHaveText("580");
});

test("a band starts experienced, every fighter a level or two up", async ({ page }) => {
  await chooseStart(page, "Experienced band");
  await leadWarband(page, "Landsknecht company");
  const fighters = band(page);
  await expect(fighters).toHaveCount(6);
  await expect(fighters.filter({ hasText: /Level [23]/ })).toHaveCount(6);
  await expect(funds(page)).toHaveText("600");
});

test("everybody is drawn at one size, a leader alone as those in a whole band, however large the window", async ({ page }) => {
  for (const start of ["Leader only", "Straight to camp"]) {
    await chooseStart(page, start);
    await leadWarband(page, "Mad Meg's mob");
  }
  await page.goto("/games");
  const games = page.getByRole("article");
  await expect(games).toHaveCount(2);
  const leaders = games.getByRole("img", { name: /Matriarch/ });
  for (const width of [1500, 1000, 700, 390]) {
    await page.setViewportSize({ width, height: 800 });
    // And they stay so: they went from one size to another and back for good where their words came out on more lines in one of the two (2026-12-31).
    await atRest(leaders.first());
    await expect.poll(async () => {
      const [one, other] = await leaders.evaluateAll((drawn) => drawn.map((leader) => Math.round(leader.getBoundingClientRect().height)));
      return one === other && one! > 0;
    }, `at ${width}`).toBe(true);
  }
});
