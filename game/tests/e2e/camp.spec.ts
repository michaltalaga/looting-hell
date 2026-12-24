import type { Page } from "@playwright/test";
import { KIT_LAYOUT, band, building, card, chooseMission, coffer, funds, hires, missions, scene, turnTo } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, startGame } from "./newGame.ts";

// What the 3D camp shows is looked at in camp3d.spec.ts.
test.use({ draws3d: false });

test.beforeEach(async ({ page }) => {
  await startGame(page);
});

test("a new campaign starts at camp with the starting mob", async ({ page }) => {
  await expect(page).toHaveTitle(/Looting Hell/);
  await expect(funds(page)).toContainText("500 gold");
  await expect(await band(page)).toHaveCount(6);
  await expect(page.getByText("6 of 10 places", { exact: true })).toBeVisible();
  await expect(page.locator('[aria-current="step"]')).toHaveText("Camp");
  await expect(await building(page, "bonesetters-tent")).toContainText("Level 1 of 2");
});

test("the buildings stand side by side, and what is clicked is told on a card beside them", async ({ page }) => {
  await expect(scene(page).locator("[data-plot]")).toHaveCount(6);
  await expect(scene(page).locator(".building-tile.status-built")).toHaveCount(1);
  await expect(page.locator(".camp-card")).toHaveCount(1);
  const jaw = await building(page, "gaping-jaw");
  await expect(jaw).toContainText("The Gaping Jaw");
  await building(page, "reliquary");
  await expect(jaw).toBeHidden();
  await coffer(page);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".camp-card")).toHaveCount(0);
  await (await building(page, "gaping-jaw")).getByRole("button", { name: "Build · 160 gold" }).click();
  await expect(scene(page).locator('[data-plot="gaping-jaw"].status-built')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".camp-card")).toHaveCount(0);
});

test("the whole band stands side by side, its leader told of first, and stays so after a reload", async ({ page }) => {
  const fighters = await band(page);
  await expect(fighters).toHaveCount(6);
  const told = page.locator("[data-fighter-card]");
  await expect(told).toContainText("Mother Geertruy");
  for (const fighter of await fighters.all()) {
    await fighter.click();
    await expect(fighter).toHaveAttribute("aria-pressed", "true");
    await expect(told).toContainText((await fighter.locator(".line-up-name").textContent()) ?? "");
    await expect(fighter).toContainText("Level 1");
    await expect(fighter).toContainText("unhurt");
  }
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-scene", "band");
  await expect(scene(page).locator("[data-fighter]")).toHaveCount(6);
});

test("on a phone the band and the buildings fit the screen, and a card covers them until it is closed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.reload();
  for (const view of ["band", "buildings"] as const) {
    await turnTo(page, view);
    await expect(page.locator(".camp-card")).toHaveCount(0);
    await scene(page).getByRole("group").getByRole("button").first().click();
    await expect(page.locator(".camp-card")).toBeInViewport();
    await page.getByRole("button", { name: "Close" }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test("a browser that draws no 3D shows the buildings in place of the camp", async ({ page }) => {
  await page.locator('[data-kind="camp"]').click();
  await expect(scene(page)).toHaveAttribute("data-scene", "buildings");
});

test("each band has its own buildings beside the shared ones", async ({ page }) => {
  await expect(scene(page).locator('[data-plot="gaping-jaw"]')).toBeVisible();
  await expect(await building(page, "gaping-jaw")).toContainText("Mad Meg's mob's own");
  await expect(await building(page, "bell-of-alarms")).toContainText("Shared");
  await startGame(page, "Landsknecht company");
  await expect(scene(page).locator("[data-plot]")).toHaveCount(5);
  await expect(scene(page).locator('[data-plot="drill-yard"]')).toBeVisible();
  await expect(scene(page).locator('[data-plot="gaping-jaw"]')).toHaveCount(0);
  await expect(funds(page)).toContainText("600 gold");
  await expect(page.getByText("6 of 7 places", { exact: true })).toBeVisible();
});

test("the whole loop: build, hire, muster, fight, aftermath, back to camp", async ({ page }) => {
  await (await building(page, "gaping-jaw")).getByRole("button", { name: "Build · 160 gold" }).click();
  await expect(funds(page)).toContainText("340 gold");
  await expect(card(page, "gaping-jaw")).toContainText("Level 1 of 3");

  await (await hires(page)).getByRole("button", { name: "Hire a rioter · 55 gold" }).click();
  await expect(funds(page)).toContainText("285 gold");
  await expect(await band(page)).toHaveCount(7);
  await expect(await coffer(page)).toContainText("The Gaping Jaw");
  await expect(page.getByTestId("ledger")).toContainText("Hire Grietje");
  await expect(page.getByTestId("ledger-total")).toHaveText("285");

  await chooseMission(page, "Rob the toll-gate");
  const muster = page.getByTestId("muster-screen");
  await expect(page.getByTestId("muster-mission")).toContainText("Rob the toll-gate");
  await expect(muster.getByText("7 of 7 places")).toBeVisible();
  await expect(page.getByTestId("mission-cost")).toHaveText("101 gold");
  await expect(page.getByTestId("mission-costs")).toContainText("100–160 gold");
  await expect(page.getByTestId("battle-roster").locator("tbody [data-fighter]")).toHaveCount(7);

  await muster.getByRole("checkbox", { name: /Grietje/ }).uncheck();
  await expect(muster.getByText("6 of 7 places")).toBeVisible();
  await expect(page.getByTestId("battle-roster").locator("tbody [data-fighter]")).toHaveCount(6);
  await expect(page.getByTestId("mission-cost")).toHaveText("92 gold");

  await page.getByRole("button", { name: "Quick battle" }).click();
  const aftermath = page.getByTestId("aftermath-screen");
  await expect(aftermath).toBeVisible();
  await expect(page.getByTestId("fates").locator("tbody [data-fighter]")).toHaveCount(6);
  await expect(aftermath).toContainText("Rob the toll-gate");
  await expect(aftermath).toContainText("Upkeep for this mission, 92 gold (wages 72, buildings 20)");
  const gained = Number((await page.getByTestId("aftermath-total").textContent())?.replace(/\D/g, ""));

  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  const ledger = await coffer(page);
  await expect(ledger).toContainText(`When you arrived${285 + gained}`);
  await expect(ledger).toContainText("Upkeep−20");
  await expect(ledger).toContainText("Wages−72");
  await expect(page.getByTestId("ledger-total")).toHaveText(String(285 + gained - 92));
  await expect(page.getByText("1 mission done")).toBeVisible();
});

test("the same seed fights the same battle", async ({ page, browser }) => {
  const fight = async (target: Page) => {
    await chooseMission(target);
    await target.getByRole("button", { name: "Quick battle" }).click();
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
  await expect(funds(page)).toContainText("300 gold");
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(await building(page, "bell-of-alarms")).toContainText("Level 1 of 2");
});

test("missions show their reward and rough word of their guards, and a watchtower counts the guards", async ({ page }) => {
  const toll = (await missions(page)).locator('[data-mission="toll-gate"]');
  await expect((await missions(page)).locator("[data-mission]")).toHaveCount(4);
  await expect(toll).toContainText("100–160 gold");
  await expect(toll).toContainText("Rough word");
  await expect(toll).toContainText("Toll-imps, a handful");
  await (await building(page, "bell-of-alarms")).getByRole("button", { name: /Build/ }).click();
  await expect(funds(page)).toContainText("300 gold");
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
  await expect(funds(page)).toContainText("140 gold");
  const forge = (await building(page, "cauldron-forge")).getByRole("button", { name: /Build/ });
  await expect(forge).toBeDisabled();
  await expect(forge).toHaveAttribute("title", "Not enough gold: it costs 160 and you have 140.");
});

test("the band can't outgrow its camp, until a tavern makes room", async ({ page }) => {
  const rioter = async () => (await hires(page)).getByRole("button", { name: /Hire a rioter/ });
  for (let hired = 0; hired < 4; hired++) await (await rioter()).click();
  await expect(await band(page)).toHaveCount(10);
  await expect(page.getByText("10 of 10 places", { exact: true }).first()).toBeVisible();
  await expect(await rioter()).toBeDisabled();
  await expect(await rioter()).toHaveAttribute("title", "No free places: the warband holds 10.");
  await page.keyboard.press("Escape");
  await (await building(page, "gaping-jaw")).getByRole("button", { name: /Build/ }).click();
  await expect(page.getByText("10 of 12 places", { exact: true }).first()).toBeVisible();
  await expect(await rioter()).toBeEnabled();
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
  const quick = page.getByRole("button", { name: "Quick battle" });
  await expect(quick).toBeDisabled();
  await expect(quick).toHaveAttribute("title", "Choose at least one fighter.");
  await expect(page.getByRole("button", { name: "Start the mission" })).toBeDisabled();
});

test("Your games leads back to the list, where the game goes on as it was left", async ({ page }) => {
  const saved = page.waitForResponse(isSave);
  await (await building(page, "gaping-jaw")).getByRole("button", { name: /Build/ }).click();
  await expect(funds(page)).toContainText("340 gold");
  await saved;
  await page.getByRole("button", { name: "Your games" }).click();
  await expect(page.getByTestId("games-list")).toBeVisible();
  await page.getByRole("article", { name: "Mad Meg's mob" }).getByRole("button", { name: "Continue" }).click();
  await expect(funds(page)).toContainText("340 gold");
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
  await turnTo(page, "band");
  await scene(page).locator(".camp-hire").focus();
  await page.keyboard.press("Enter");
  const hire = (await hires(page)).getByRole("button", { name: "Hire a ringer · 55 gold" });
  await hire.focus();
  await page.keyboard.press("Enter");
  await expect(funds(page)).toContainText("445 gold");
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
