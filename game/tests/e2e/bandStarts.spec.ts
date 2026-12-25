import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { band, funds, hires } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, OWN_COMPUTER, SEED } from "./newGame.ts";

test.use({ draws3d: false, ...OWN_COMPUTER });

/** Layout only, as the other screens of games are compared. */
const LAYOUT_ONLY = { threshold: 0.6, stylePath: fileURLToPath(new URL("gamesLayout.css", import.meta.url)) };

/** Chooses how the band starts, on the page where a new game's warband is chosen. */
async function chooseStart(page: Page, start: string) {
  await page.goto(`/games?seed=${SEED}`);
  await page.getByRole("button", { name: "New game" }).click();
  const option = page.getByRole("group", { name: "How the band starts" }).getByRole("button", { name: start });
  await option.click();
  await expect(option).toHaveAttribute("aria-pressed", "true");
}

async function lead(page: Page, warband: string) {
  await page.getByRole("button", { name: `Lead ${warband}` }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
}

test("a band starts with its leader alone, and gold to recruit the rest", async ({ page }) => {
  await chooseStart(page, "Leader only");
  const mob = page.getByRole("article", { name: "Mad Meg's mob" });
  await expect(mob.getByRole("img")).toHaveCount(1);
  await expect(page).toHaveScreenshot("leader-only.png", LAYOUT_ONLY);
  await lead(page, "Mad Meg's mob");
  await expect(band(page)).toHaveCount(1);
  await expect(funds(page)).toContainText("855 gold");
  await (await hires(page)).getByRole("button", { name: /Hire a rioter/ }).click();
  await expect(band(page)).toHaveCount(2);
  await expect(funds(page)).toContainText("790 gold");
});

test("a band starts experienced, every fighter a few levels up", async ({ page }) => {
  await chooseStart(page, "Experienced band");
  await lead(page, "Landsknecht company");
  const fighters = band(page);
  await expect(fighters).toHaveCount(6);
  await expect(fighters.filter({ hasText: /Level [3-5]/ })).toHaveCount(6);
  await expect(funds(page)).toContainText("600 gold");
});

test("everybody is drawn at one size, a leader alone as those in a whole band, however large the window", async ({ page }) => {
  for (const start of ["Leader only", "Ready band"]) {
    await chooseStart(page, start);
    const saved = page.waitForResponse(isSave);
    await lead(page, "Mad Meg's mob");
    await saved;
  }
  await page.goto("/games");
  const games = page.getByRole("article");
  await expect(games).toHaveCount(2);
  const leaders = games.getByRole("img", { name: /Matriarch/ });
  for (const width of [1500, 1000, 700, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(async () => {
      const [one, other] = await leaders.evaluateAll((drawn) => drawn.map((leader) => Math.round(leader.getBoundingClientRect().height)));
      return one === other && one! > 0;
    }, `at ${width}`).toBe(true);
  }
});
