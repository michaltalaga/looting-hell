import type { Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { expect, test } from "./fixtures.ts";
import { isSave, startGame } from "./newGame.ts";

/**
 * The camp in its UI kit, compared by layout: where each piece sits and how wide its edges are, the painted
 * pictures and the 3D drawing left out (only the windows, plates and buttons laid over them are compared).
 */
const KIT_LAYOUT = { threshold: 0.6, fullPage: true, stylePath: ["kitLayout.css", "artHidden.css"].map((file) => fileURLToPath(new URL(file, import.meta.url))) };

const funds = (page: Page) => page.getByTestId("funds");
const scene = (page: Page) => page.getByTestId("camp-scene");
const card = (page: Page, id: string) => page.locator(`[data-improvement="${id}"]`);
const band = (page: Page) => scene(page).locator("[data-fighter]");

/** Opens a building's card by clicking it in the camp, unless it is open already. */
async function building(page: Page, id: string) {
  if (!(await card(page, id).isVisible())) await scene(page).locator(`[data-plot="${id}"]`).click();
  await expect(card(page, id)).toBeVisible();
  return card(page, id);
}

/** Opens the card of hires by clicking the free place in the band, unless it is open already. */
async function hires(page: Page) {
  const hireCard = page.getByRole("article", { name: "Hire" });
  if (!(await hireCard.isVisible())) await scene(page).locator(".camp-hire").click();
  await expect(hireCard).toBeVisible();
  return hireCard;
}

/** Opens the coffer's card, with the ledger, unless it is open already. */
async function coffer(page: Page) {
  if (!(await page.getByTestId("ledger").isVisible())) await page.getByTestId("coffer").click();
  await expect(page.getByTestId("ledger")).toBeVisible();
  return page.getByTestId("ledger");
}

test.beforeEach(async ({ page }) => {
  await startGame(page);
});

test("a new campaign starts at camp with the starting mob", async ({ page }) => {
  await expect(page).toHaveTitle(/Looting Hell/);
  await expect(funds(page)).toContainText("120 gold");
  await expect(band(page)).toHaveCount(6);
  await expect(page.getByText("6 of 8 places")).toBeVisible();
  await expect(page.locator('[aria-current="step"]')).toHaveText("Camp");
});

test("the camp is a scene: each building on its plot, the band round the fire, and a card for whatever is clicked", async ({ page }) => {
  await expect(scene(page)).toHaveAttribute("data-scene", "painted");
  await expect(scene(page).locator("[data-plot]")).toHaveCount(6);
  await expect(scene(page).locator(".camp-building.built")).toHaveCount(0);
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
  await expect(scene(page).locator('[data-plot="gaping-jaw"].built')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".camp-card")).toHaveCount(0);
});

test("the whole loop: build, hire, muster, fight, aftermath, back to camp", async ({ page }) => {
  await (await building(page, "gaping-jaw")).getByRole("button", { name: "Build · 40 gold" }).click();
  await expect(funds(page)).toContainText("80 gold");
  await expect(card(page, "gaping-jaw")).toContainText("Level 1 of 3");

  await (await hires(page)).getByRole("button", { name: "Hire a rioter · 27 gold" }).click();
  await expect(funds(page)).toContainText("53 gold");
  await expect(band(page)).toHaveCount(7);
  await expect(await coffer(page)).toContainText("The Gaping Jaw");
  await expect(page.getByTestId("ledger")).toContainText("Hire Grietje");
  await expect(page.getByTestId("ledger-total")).toHaveText("53");

  await page.getByRole("button", { name: "To the muster" }).click();
  const muster = page.getByTestId("muster-screen");
  await expect(muster).toBeVisible();
  await expect(muster.getByText("7 of 7 places")).toBeVisible();
  await expect(page.getByTestId("battle-roster").locator("tbody [data-fighter]")).toHaveCount(7);

  await muster.getByRole("checkbox", { name: /Grietje/ }).uncheck();
  await expect(muster.getByText("6 of 7 places")).toBeVisible();
  await expect(page.getByTestId("battle-roster").locator("tbody [data-fighter]")).toHaveCount(6);

  await page.getByRole("button", { name: "Seal the roster and fight" }).click();
  const aftermath = page.getByTestId("aftermath-screen");
  await expect(aftermath).toBeVisible();
  await expect(page.getByTestId("fates").locator("tbody [data-fighter]")).toHaveCount(6);
  await expect(aftermath).toContainText("Upkeep for this battle, 2 gold");
  const gained = Number((await page.getByTestId("aftermath-total").textContent())?.replace(/\D/g, ""));

  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  const ledger = await coffer(page);
  await expect(ledger).toContainText(`When you arrived${53 + gained}`);
  await expect(ledger).toContainText("Upkeep−2");
  await expect(page.getByTestId("ledger-total")).toHaveText(String(53 + gained - 2));
  await expect(page.getByText("1 battle played")).toBeVisible();
});

test("the same seed fights the same battle", async ({ page, browser }) => {
  const fight = async (target: Page) => {
    await target.getByRole("button", { name: "To the muster" }).click();
    await target.getByRole("button", { name: "Seal the roster and fight" }).click();
    return target.getByTestId("fates").textContent();
  };
  const other = await browser.newPage();
  await startGame(other);
  expect(await fight(page)).toBe(await fight(other));
  await other.close();
});

test("the campaign survives a reload", async ({ page }) => {
  await (await building(page, "bonesetters-tent")).getByRole("button", { name: /Build/ }).click();
  const saved = page.waitForResponse(isSave);
  await page.getByRole("button", { name: "To the muster" }).click();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
  await saved;
  await page.reload();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
  await expect(funds(page)).toContainText("85 gold");
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(await building(page, "bonesetters-tent")).toContainText("Level 1 of 2");
});

test("locked and unaffordable choices are disabled and say why", async ({ page }) => {
  const relic = (await building(page, "reliquary")).getByRole("button", { name: /Build/ });
  await expect(relic).toBeDisabled();
  await expect(relic).toHaveAttribute("title", "Needs Cauldron Forge, level 2.");
  await expect(card(page, "reliquary")).toContainText("Needs Cauldron Forge, level 2.");

  await (await building(page, "bell-of-alarms")).getByRole("button", { name: /Build/ }).click();
  await (await building(page, "gaping-jaw")).getByRole("button", { name: /Build/ }).click();
  await expect(funds(page)).toContainText("20 gold");
  const brute = (await hires(page)).getByRole("button", { name: /Hire a brute/ });
  await expect(brute).toBeDisabled();
  await expect(brute).toHaveAttribute("title", "Not enough gold: it costs 60 and you have 20.");
});

test("the steps move between camp and muster", async ({ page }) => {
  await page.getByRole("navigation", { name: "Between fights" }).getByRole("button", { name: "Muster" }).click();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
  await expect(page.locator('[aria-current="step"]')).toHaveText("Muster");
  await page.getByRole("navigation", { name: "Between fights" }).getByRole("button", { name: "Camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
});

test("an empty muster cannot fight", async ({ page }) => {
  await page.getByRole("button", { name: "To the muster" }).click();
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
  const hire = (await hires(page)).getByRole("button", { name: "Hire a rioter · 30 gold" });
  await hire.focus();
  await page.keyboard.press("Enter");
  await expect(funds(page)).toContainText("90 gold");
  await expect(page.getByRole("button", { name: "Hire a rioter · 30 gold" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".camp-card")).toHaveCount(0);
});

test("the camp is drawn in 3D at a click, and stays so after a reload", async ({ page }) => {
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(scene(page)).toHaveAttribute("data-scene", "3d");
  await expect(scene(page)).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
  await expect(scene(page).locator("canvas")).toBeVisible();
  await expect(scene(page).locator("[data-plot]")).toHaveCount(6);
  await expect(band(page)).toHaveCount(6);
  await (await building(page, "gaping-jaw")).getByRole("button", { name: "Build · 40 gold" }).click();
  await expect(funds(page)).toContainText("80 gold");
  // Building redraws the building's model: the picture holds still only once it has loaded again.
  await expect(scene(page)).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
  await page.keyboard.press("Escape");
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("camp-3d.png", KIT_LAYOUT);
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-scene", "3d");
  await page.getByRole("button", { name: "Painted", exact: true }).click();
  await expect(scene(page)).toHaveAttribute("data-scene", "painted");
});

test("the camp wears its warband's UI kit", async ({ page }) => {
  const app = page.locator("#app");
  for (const piece of ["window", "tooltip", "button", "token"]) await expect(app).toHaveClass(new RegExp(`\\bkit-${piece}\\b`));
  /** The file a CSS picture value names, without its folder. */
  const fileOf = (value: string) => /url\("?([^")]+)"?\)/.exec(value)?.[1]?.split("/").pop() ?? "none";
  const piece = (name: string) => app.evaluate((element, variable) => getComputedStyle(element).getPropertyValue(variable), `--kit-${name}`).then(fileOf);
  const shown = (locator: ReturnType<Page["locator"]>) => locator.evaluate((element) => getComputedStyle(element).borderImageSource).then(fileOf);
  const toMuster = page.getByRole("button", { name: "To the muster" });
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
