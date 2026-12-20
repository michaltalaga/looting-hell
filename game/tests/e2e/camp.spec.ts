import type { Page } from "@playwright/test";
import { KIT_LAYOUT, band, building, card, chooseMission, coffer, funds, hires, missions, scene } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, startGame } from "./newGame.ts";

test.beforeEach(async ({ page }) => {
  await startGame(page);
});

test("a new campaign starts at camp with the starting mob", async ({ page }) => {
  await expect(page).toHaveTitle(/Looting Hell/);
  await expect(funds(page)).toContainText("120 gold");
  await expect(band(page)).toHaveCount(6);
  await expect(page.getByText("6 fighters", { exact: true })).toBeVisible();
  await expect(page.locator('[aria-current="step"]')).toHaveText("Camp");
  await expect(await building(page, "bonesetters-tent")).toContainText("Level 1 of 2");
});

test("the camp shows its buildings as cards, the band beneath, and a card for whatever is clicked", async ({ page }) => {
  await expect(scene(page)).toHaveAttribute("data-scene", "cards");
  await expect(scene(page).locator("[data-plot]")).toHaveCount(6);
  await expect(scene(page).locator(".building-tile.status-built")).toHaveCount(1);
  await expect(page.locator(".camp-card")).toHaveCount(0);
  const jaw = await building(page, "gaping-jaw");
  await expect(jaw).toContainText("The Gaping Jaw");
  await band(page).first().click();
  await expect(page.locator("[data-fighter-card]")).toBeVisible();
  await expect(jaw).toBeHidden();
  await band(page).first().click();
  await expect(page.locator(".camp-card")).toHaveCount(0);
  await coffer(page);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".camp-card")).toHaveCount(0);
  await (await building(page, "gaping-jaw")).getByRole("button", { name: "Build · 40 gold" }).click();
  await expect(scene(page).locator('[data-plot="gaping-jaw"].status-built')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".camp-card")).toHaveCount(0);
});

test("the camp can be drawn as a painted scene instead, and stays so after a reload", async ({ page }) => {
  await page.getByRole("button", { name: "Painted", exact: true }).click();
  await expect(scene(page)).toHaveAttribute("data-scene", "painted");
  await expect(scene(page).locator("[data-plot]")).toHaveCount(6);
  await expect(scene(page).locator(".camp-building.built")).toHaveCount(1);
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-scene", "painted");
  await page.getByRole("button", { name: "Cards", exact: true }).click();
  await expect(scene(page)).toHaveAttribute("data-scene", "cards");
});

test("each band has its own buildings beside the shared ones", async ({ page }) => {
  await expect(scene(page).locator('[data-plot="gaping-jaw"]')).toBeVisible();
  await expect(await building(page, "gaping-jaw")).toContainText("Mad Meg's mob's own");
  await expect(await building(page, "bell-of-alarms")).toContainText("Shared");
  await startGame(page, "Landsknecht company");
  await expect(scene(page).locator("[data-plot]")).toHaveCount(4);
  await expect(scene(page).locator('[data-plot="drill-yard"]')).toBeVisible();
  await expect(scene(page).locator('[data-plot="gaping-jaw"]')).toHaveCount(0);
  await expect(funds(page)).toContainText("150 gold");
});

test("the whole loop: build, hire, muster, fight, aftermath, back to camp", async ({ page }) => {
  await (await building(page, "gaping-jaw")).getByRole("button", { name: "Build · 40 gold" }).click();
  await expect(funds(page)).toContainText("80 gold");
  await expect(card(page, "gaping-jaw")).toContainText("Level 1 of 3");

  await (await hires(page)).getByRole("button", { name: "Hire a rioter · 62 gold" }).click();
  await expect(funds(page)).toContainText("18 gold");
  await expect(band(page)).toHaveCount(7);
  await expect(await coffer(page)).toContainText("The Gaping Jaw");
  await expect(page.getByTestId("ledger")).toContainText("Hire Grietje");
  await expect(page.getByTestId("ledger-total")).toHaveText("18");

  await chooseMission(page, "Rob the toll-gate");
  const muster = page.getByTestId("muster-screen");
  await expect(page.getByTestId("muster-mission")).toContainText("Rob the toll-gate");
  await expect(muster.getByText("7 of 7 places")).toBeVisible();
  await expect(page.getByTestId("mission-cost")).toHaveText("32 gold");
  await expect(page.getByTestId("mission-costs")).toContainText("25–40 gold");
  await expect(page.getByTestId("battle-roster").locator("tbody [data-fighter]")).toHaveCount(7);

  await muster.getByRole("checkbox", { name: /Grietje/ }).uncheck();
  await expect(muster.getByText("6 of 7 places")).toBeVisible();
  await expect(page.getByTestId("battle-roster").locator("tbody [data-fighter]")).toHaveCount(6);
  await expect(page.getByTestId("mission-cost")).toHaveText("29 gold");

  await page.getByRole("button", { name: "Seal the roster and fight" }).click();
  const aftermath = page.getByTestId("aftermath-screen");
  await expect(aftermath).toBeVisible();
  await expect(page.getByTestId("fates").locator("tbody [data-fighter]")).toHaveCount(6);
  await expect(aftermath).toContainText("Rob the toll-gate");
  await expect(aftermath).toContainText("Upkeep for this mission, 29 gold (wages 24, buildings 5)");
  const gained = Number((await page.getByTestId("aftermath-total").textContent())?.replace(/\D/g, ""));

  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  const ledger = await coffer(page);
  await expect(ledger).toContainText(`When you arrived${53 + gained}`);
  await expect(ledger).toContainText("Upkeep−5");
  await expect(ledger).toContainText("Wages−24");
  await expect(page.getByTestId("ledger-total")).toHaveText(String(53 + gained - 29));
  await expect(page.getByText("1 mission done")).toBeVisible();
});

test("the same seed fights the same battle", async ({ page, browser }) => {
  const fight = async (target: Page) => {
    await chooseMission(target);
    await target.getByRole("button", { name: "Seal the roster and fight" }).click();
    return target.getByTestId("fates").textContent();
  };
  const other = await browser.newPage();
  await startGame(other);
  expect(await fight(page)).toBe(await fight(other));
  await other.close();
});

test("the campaign survives a reload", async ({ page }) => {
  await (await building(page, "bell-of-alarms")).getByRole("button", { name: /Build/ }).click();
  const saved = page.waitForResponse(isSave);
  await chooseMission(page, "Strip the burning chapel");
  await saved;
  await page.reload();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
  await expect(page.getByTestId("muster-mission")).toContainText("Strip the burning chapel");
  await expect(funds(page)).toContainText("70 gold");
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(await building(page, "bell-of-alarms")).toContainText("Level 1 of 2");
});

test("missions show their reward and rough word of their guards, and a watchtower counts the guards", async ({ page }) => {
  const toll = (await missions(page)).locator('[data-mission="toll-gate"]');
  await expect((await missions(page)).locator("[data-mission]")).toHaveCount(4);
  await expect(toll).toContainText("25–40 gold");
  await expect(toll).toContainText("Rough word");
  await expect(toll).toContainText("Toll-imps, a handful");
  await (await building(page, "bell-of-alarms")).getByRole("button", { name: /Build/ }).click();
  await expect(funds(page)).toContainText("70 gold");
  await expect((await missions(page)).locator('[data-mission="toll-gate"]')).toContainText("Scouted");
  await expect(page.locator('[data-mission="toll-gate"]')).toContainText("Toll-imps: 3");
});

test("locked and unaffordable choices are disabled and say why", async ({ page }) => {
  const relic = (await building(page, "reliquary")).getByRole("button", { name: /Build/ });
  await expect(relic).toBeDisabled();
  await expect(relic).toHaveAttribute("title", "Needs Cauldron Forge, level 2.");
  await expect(card(page, "reliquary")).toContainText("Needs Cauldron Forge, level 2.");

  await (await building(page, "bell-of-alarms")).getByRole("button", { name: /Build/ }).click();
  await (await building(page, "gaping-jaw")).getByRole("button", { name: /Build/ }).click();
  await expect(funds(page)).toContainText("30 gold");
  const brute = (await hires(page)).getByRole("button", { name: /Hire a brute/ });
  await expect(brute).toBeDisabled();
  await expect(brute).toHaveAttribute("title", "Not enough gold: it costs 60 and you have 30.");
});

test("the steps move between camp and the muster of the mission chosen", async ({ page }) => {
  const steps = page.getByRole("navigation", { name: "Between fights" });
  await expect(steps.getByRole("button", { name: "Muster" })).toHaveCount(0);
  await chooseMission(page);
  await steps.getByRole("button", { name: "Camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  await steps.getByRole("button", { name: "Muster" }).click();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
  await expect(page.locator('[aria-current="step"]')).toHaveText("Muster");
  await page.getByRole("navigation", { name: "Between fights" }).getByRole("button", { name: "Camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
});

test("an empty muster cannot fight", async ({ page }) => {
  await chooseMission(page);
  for (const box of await page.getByRole("checkbox").all()) await box.uncheck();
  const seal = page.getByRole("button", { name: "Seal the roster and fight" });
  await expect(seal).toBeDisabled();
  await expect(seal).toHaveAttribute("title", "Choose at least one fighter.");
});

test("Your games leads back to the list, where the game goes on as it was left", async ({ page }) => {
  const saved = page.waitForResponse(isSave);
  await (await building(page, "gaping-jaw")).getByRole("button", { name: /Build/ }).click();
  await expect(funds(page)).toContainText("80 gold");
  await saved;
  await page.getByRole("button", { name: "Your games" }).click();
  await expect(page.getByTestId("games-list")).toBeVisible();
  await page.getByRole("article", { name: "Mad Meg's mob" }).getByRole("button", { name: "Continue" }).click();
  await expect(funds(page)).toContainText("80 gold");
  await expect(await building(page, "gaping-jaw")).toContainText("Level 1 of 3");
});

test("an address naming no saved game leads to the list of games", async ({ page, pageErrors }) => {
  await page.goto("/camp?game=00000000-0000-0000-0000-000000000000");
  await expect(page.getByTestId("games-list")).toBeVisible();
  // The browser logs the store's "not found" for the missing game; nothing else may go wrong.
  pageErrors.splice(0, pageErrors.length, ...pageErrors.filter((error) => !error.includes("404")));
  await page.goto("/camp");
  await expect(page.getByTestId("games-list")).toBeVisible();
});

test("the keyboard can drive the camp", async ({ page }) => {
  await scene(page).locator(".camp-hire").focus();
  await page.keyboard.press("Enter");
  const hire = (await hires(page)).getByRole("button", { name: "Hire a ringer · 55 gold" });
  await hire.focus();
  await page.keyboard.press("Enter");
  await expect(funds(page)).toContainText("65 gold");
  await expect(page.getByRole("button", { name: "Hire a ringer · 55 gold" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".camp-card")).toHaveCount(0);
});

test("the camp wears its warband's UI kit", async ({ page }) => {
  const app = page.locator("#app");
  for (const piece of ["window", "tooltip", "button", "token"]) await expect(app).toHaveClass(new RegExp(`\\bkit-${piece}\\b`));
  /** The file a CSS picture value names, without its folder. */
  const fileOf = (value: string) => /url\("?([^")]+)"?\)/.exec(value)?.[1]?.split("/").pop() ?? "none";
  const piece = (name: string) => app.evaluate((element, variable) => getComputedStyle(element).getPropertyValue(variable), `--kit-${name}`).then(fileOf);
  const shown = (locator: ReturnType<Page["locator"]>) => locator.evaluate((element) => getComputedStyle(element).borderImageSource).then(fileOf);
  const toMuster = page.getByRole("button", { name: "Missions", exact: true });
  await expect.poll(() => page.locator(".coffer-token").evaluate((element) => getComputedStyle(element).backgroundImage).then(fileOf)).toBe(await piece("token-normal"));
  await expect.poll(() => shown(page.locator(".camp-title"))).toBe(await piece("window-normal"));
  const jaw = await building(page, "gaping-jaw");
  await expect.poll(() => shown(jaw)).toBe(await piece("tooltip-normal"));
  await expect.poll(() => shown(toMuster)).toBe(await piece("button-normal"));
  await toMuster.hover();
  await expect.poll(() => shown(toMuster)).toBe(await piece("button-hover"));
  expect(await piece("button-hover")).not.toBe(await piece("button-normal"));
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("camp-in-ui-kit.png", KIT_LAYOUT);
});
