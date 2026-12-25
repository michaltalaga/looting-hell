import type { Page } from "@playwright/test";
import { KIT_LAYOUT, band, building, card, chooseMission, coffer, funds, hires, learnAll, lineUp, missions, scene, takeMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { expectToWear } from "./kitWorn.ts";
import { isSave, startGame } from "./newGame.ts";
import { openOptions } from "./optionsTray.ts";
import { expectPicturesShown } from "./pictures.ts";

// In a browser that draws no 3D, where the buildings and the band are laid out plainly. What the 3D camp shows is looked at in camp3d.spec.ts.
test.use({ draws3d: false });

test.beforeEach(async ({ page }) => {
  await startGame(page);
});

test("a new campaign starts at camp with the starting mob", async ({ page }) => {
  await expect(page).toHaveTitle(/Looting Hell/);
  await expect(funds(page)).toHaveText("500");
  await expect(band(page)).toHaveCount(6);
  await expect(await hires(page)).toContainText("6 of 10 places");
  await expect(await building(page, "bonesetters-tent")).toContainText("Level 1 of 2");
});

test("what is clicked in the camp is told on a card beside it", async ({ page }) => {
  await expect(scene(page).locator("[data-plot]")).toHaveCount(6);
  await expect(scene(page).locator("[data-plot].status-built")).toHaveCount(1);
  await expect(page.locator(".camp-card")).toHaveCount(0);
  const jaw = await building(page, "gaping-jaw");
  await expect(jaw).toContainText("The Gaping Jaw");
  await building(page, "reliquary");
  await expect(jaw).toBeHidden();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".camp-card")).toHaveCount(0);
  await (await building(page, "gaping-jaw")).getByRole("button", { name: "Build · 160 gold" }).click();
  await expect(scene(page).locator('[data-plot="gaping-jaw"].status-built')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".camp-card")).toHaveCount(0);
});

test("a building is torn down from its card, which says what that brings before it is done, and stays gone", async ({ page }) => {
  const jaw = await building(page, "gaping-jaw");
  await expect(jaw.getByTestId("tear-down")).toHaveCount(0);
  await jaw.getByRole("button", { name: "Build · 160 gold" }).click();
  await expect(funds(page)).toHaveText("340");
  const tearDown = jaw.getByRole("button", { name: "Tear down · +80 gold" });
  await expect(tearDown).toBeHidden();
  await jaw.getByText("Tear down", { exact: true }).click();
  await expect(jaw).toContainText("What is left of it sells for 80 gold. It cost 160.");
  await expect(jaw.getByTestId("building-tools")).toHaveCount(0);
  await page.mouse.move(0, 0);
  await expect(jaw).toHaveScreenshot("tear-down.png", { threshold: KIT_LAYOUT.threshold, stylePath: KIT_LAYOUT.stylePath });

  const saved = page.waitForResponse(isSave);
  await tearDown.click();
  await saved;
  await expect(jaw).toContainText("Not built");
  await expect(jaw.getByTestId("tear-down")).toHaveCount(0);
  await expect(scene(page).locator('[data-plot="gaping-jaw"].status-unbuilt')).toBeVisible();
  await expect(funds(page)).toHaveText("420");
  await expect(await coffer(page)).toContainText("Torn down: The Gaping Jaw+80");
  await page.reload();
  await expect(await building(page, "gaping-jaw")).toContainText("Not built");
  await expect(funds(page)).toHaveText("420");
});

test("the gold floats over the camp and opens the ledger, until a click elsewhere", async ({ page }) => {
  await coffer(page);
  await scene(page).click({ position: { x: 5, y: 400 } });
  await expect(page.getByTestId("ledger")).toBeHidden();
  await coffer(page);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("ledger")).toBeHidden();
});

test("beside the gold stands what a turn costs with nobody sent out, in red, which grows with the band", async ({ page }) => {
  const perTurn = page.getByTestId("per-turn");
  const cost = async () => Number(/^\(−(\d+)\)$/.exec(await perTurn.innerText())?.[1]);
  const before = await cost();
  expect(before).toBeGreaterThan(0);
  const [red = 0, green = 0] = await perTurn.evaluate((sum) => (getComputedStyle(sum).color.match(/\d+/g) ?? []).map(Number));
  expect(red).toBeGreaterThan(green * 1.5);
  await (await hires(page)).getByRole("button", { name: "Hire a ringer · 55 gold" }).click();
  await expect(funds(page)).toHaveText("445");
  expect(await cost()).toBeGreaterThan(before);
});

test("nothing over the camp tells of the game around it: no logo, and the way out is in the options", async ({ page }) => {
  await expect(page.getByRole("img", { name: "Looting Hell" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Main menu" })).toHaveCount(0);
  await expect((await openOptions(page)).getByRole("button", { name: "Main menu" })).toBeVisible();
});

test("every fighter has their picture at once, with no model loaded for it", async ({ page }) => {
  const models: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith(".glb")) models.push(request.url());
  });
  // This browser draws no 3D, so a picture shown was made ahead.
  await page.reload();
  await expectPicturesShown(scene(page).locator(".line-up-figure img"));
  await expect(scene(page).locator(".line-up-figure img")).toHaveCount(6);
  expect(models).toEqual([]);
});

test("the game's own files come from the browser's store the second time", async ({ page }) => {
  await expectPicturesShown(scene(page).locator(".line-up-figure img"));
  await page.goto("/games");
  await page.getByRole("button", { name: "New game" }).waitFor();
  await page.goBack();
  await expectPicturesShown(scene(page).locator(".line-up-figure img"));
  const files = await page.evaluate(() => (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter(({ name }) => name.includes("/assets/")).map(({ name, transferSize }) => ({ name, fetched: transferSize > 0 })));
  expect(files.length).toBeGreaterThan(0);
  expect(files.filter(({ fetched }) => fetched)).toEqual([]);
});

test("a click on a fighter tells of them, and there is nothing to change them with", async ({ page }) => {
  const fighters = band(page);
  await expect(fighters).toHaveCount(6);
  const told = page.locator("[data-fighter-card]");
  for (const fighter of await fighters.all()) {
    await fighter.click();
    await expect(fighter).toHaveAttribute("aria-pressed", "true");
    await expect(told).toContainText((await fighter.locator(".line-up-name").textContent()) ?? "");
    await expect(fighter).toContainText("Level 1");
    await expect(fighter).toContainText("unhurt");
  }
  // Only the game run on the developer's own machine has the content editor beside it.
  await expect(told.getByRole("button", { name: /^Edit/ })).toHaveCount(0);
});

test("on a phone the camp fits the screen across, and a card covers it until it is closed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.reload();
  for (const group of ["Buildings", "Band"]) {
    await scene(page).getByRole("group", { name: group }).getByRole("button").first().click();
    await expect(page.locator(".camp-card")).toBeInViewport();
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page.locator(".camp-card")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  const toMissions = page.getByTestId("camp-screen").getByRole("button", { name: "Missions", exact: true });
  await expect(toMissions).toBeInViewport({ ratio: 1 });
  await toMissions.click();
  await expect(page.getByTestId("board-screen")).toBeVisible();
});

test("each band has its own buildings beside the shared ones", async ({ page }) => {
  await expect(scene(page).locator('[data-plot="gaping-jaw"]')).toBeVisible();
  await expect(await building(page, "gaping-jaw")).toContainText("Mad Meg's mob's own");
  await expect(await building(page, "bell-of-alarms")).toContainText("Shared");
  await startGame(page, "Landsknecht company");
  await expect(scene(page).locator("[data-plot]")).toHaveCount(5);
  await expect(scene(page).locator('[data-plot="drill-yard"]')).toBeVisible();
  await expect(scene(page).locator('[data-plot="gaping-jaw"]')).toHaveCount(0);
  await expect(funds(page)).toHaveText("600");
  await expect(await hires(page)).toContainText("6 of 7 places");
});

test("the whole loop: build, hire, muster, fight, aftermath, back to camp", async ({ page }) => {
  await (await building(page, "gaping-jaw")).getByRole("button", { name: "Build · 160 gold" }).click();
  await expect(funds(page)).toHaveText("340");
  await expect(card(page, "gaping-jaw")).toContainText("Level 1 of 3");

  await (await hires(page)).getByRole("button", { name: "Hire a rioter · 55 gold" }).click();
  await expect(funds(page)).toHaveText("285");
  await expect(band(page)).toHaveCount(7);
  await expect(await coffer(page)).toContainText("The Gaping Jaw");
  await expect(page.getByTestId("ledger")).toContainText("Hire Grietje");
  await expect(page.getByTestId("ledger-total")).toHaveText("285");

  await chooseMission(page, "Rob the toll-gate");
  const muster = page.getByTestId("muster-screen");
  await expect(page.getByTestId("muster-mission")).toContainText("Rob the toll-gate");
  await expect(page.getByTestId("muster-mission")).toContainText("100–160 gold");
  await expect(muster.getByText("7 going", { exact: true })).toBeVisible();
  await expect(page.getByTestId("mission-cost")).toHaveText("101 gold");
  await expect(page.getByTestId("mission-kept")).toHaveText("−1 to 59 gold");
  await muster.getByRole("button", { name: "Stats, gear and abilities" }).click();
  await expect(page.getByTestId("battle-roster")).toBeVisible();
  await expect(page.getByTestId("battle-roster").locator("tbody [data-fighter]")).toHaveCount(7);

  await page.keyboard.press("Escape");
  await expect(page.getByTestId("battle-roster")).toBeHidden();
  await lineUp(page).filter({ hasText: "Grietje" }).click();
  await expect(muster.getByText("6 going", { exact: true })).toBeVisible();
  await expect(page.getByTestId("battle-roster").locator("tbody [data-fighter]")).toHaveCount(6);
  await expect(page.getByTestId("mission-cost")).toHaveText("92 gold");

  await page.getByRole("button", { name: "Quick battle" }).click();
  const afterBattle = await learnAll(page);
  await expect(afterBattle.locator("[data-fighter]")).toHaveCount(6);
  await expect(afterBattle).toContainText("Rob the toll-gate");
  await expect(afterBattle).toContainText("Upkeep for this mission, 92 gold (wages 72, buildings 20)");
  const gained = Number((await page.getByTestId("aftermath-total").textContent())?.replace(/\D/g, ""));

  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  const ledger = await coffer(page);
  await expect(ledger).toContainText(`When you arrived${285 + gained}`);
  await expect(ledger).toContainText("Upkeep−20");
  await expect(ledger).toContainText("Wages−72");
  await expect(page.getByTestId("ledger-total")).toHaveText(String(285 + gained - 92));
});

test("the same seed fights the same battle", async ({ page, openElsewhere }) => {
  const fight = async (target: Page) => {
    await chooseMission(target);
    await target.getByRole("button", { name: "Quick battle" }).click();
    // The words shown, without the hidden name that a drawn figure holds until its picture is taken.
    return (await learnAll(target)).innerText();
  };
  const other = await openElsewhere();
  await startGame(other);
  expect(await fight(page)).toBe(await fight(other));
});

test("the campaign survives a reload", async ({ page }) => {
  await (await building(page, "bell-of-alarms")).getByRole("button", { name: /Build/ }).click();
  const saved = page.waitForResponse(isSave);
  await chooseMission(page, "Strip the burning chapel");
  await saved;
  await page.reload();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
  await expect(page.getByTestId("muster-mission")).toContainText("Strip the burning chapel");
  await expect(funds(page)).toHaveText("300");
  await page.getByRole("button", { name: "Other missions" }).click();
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(await building(page, "bell-of-alarms")).toContainText("Level 1 of 2");
});

test("locked and unaffordable choices are disabled and say why", async ({ page }) => {
  const relic = (await building(page, "reliquary")).getByRole("button", { name: /Build/ });
  await expect(relic).toBeDisabled();
  await expect(relic).toHaveAttribute("title", "Needs Cauldron Forge, level 2.");
  await expect(card(page, "reliquary")).toContainText("Needs Cauldron Forge, level 2.");

  await (await building(page, "bell-of-alarms")).getByRole("button", { name: /Build/ }).click();
  await (await building(page, "gaping-jaw")).getByRole("button", { name: /Build/ }).click();
  await expect(funds(page)).toHaveText("140");
  const forge = (await building(page, "cauldron-forge")).getByRole("button", { name: /Build/ });
  await expect(forge).toBeDisabled();
  await expect(forge).toHaveAttribute("title", "Not enough gold: it costs 160 and you have 140.");
});

test("the band can't outgrow its camp, until a tavern makes room", async ({ page }) => {
  const rioter = async () => (await hires(page)).getByRole("button", { name: /Hire a rioter/ });
  for (let hired = 0; hired < 4; hired++) await (await rioter()).click();
  await expect(band(page)).toHaveCount(10);
  await expect(await hires(page)).toContainText("10 of 10 places");
  await expect(await rioter()).toBeDisabled();
  await expect(await rioter()).toHaveAttribute("title", "No free places: the warband holds 10.");
  await page.keyboard.press("Escape");
  await (await building(page, "gaping-jaw")).getByRole("button", { name: /Build/ }).click();
  await expect(await hires(page)).toContainText("10 of 12 places");
  await expect(await rioter()).toBeEnabled();
});

test("the camp leads into the missions, and every screen on the way leads back to it", async ({ page }) => {
  const back = page.getByRole("button", { name: "Back to camp" });
  await missions(page);
  await back.click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  await takeMission(page);
  await page.getByRole("button", { name: "Other missions" }).click();
  await back.click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  await takeMission(page);
  await back.click();
  await expect(scene(page)).toBeVisible();
  await expect(page.getByTestId("board-screen")).toBeHidden();
});

test("Main menu leads out of the game, which goes on later as it was left", async ({ page }) => {
  await (await building(page, "gaping-jaw")).getByRole("button", { name: /Build/ }).click();
  await expect(funds(page)).toHaveText("340");
  await (await openOptions(page)).getByRole("button", { name: "Main menu" }).click();
  await expect(page.getByTestId("title-screen")).toBeVisible();
  await page.goto("/games");
  await page.getByRole("article", { name: "Mad Meg's mob" }).getByRole("button", { name: "Continue" }).click();
  await expect(funds(page)).toHaveText("340");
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
  await expect(funds(page)).toHaveText("445");
  await expect(page.getByRole("button", { name: "Hire a ringer · 55 gold" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".camp-card")).toHaveCount(0);
});

test("the camp wears its warband's UI kit", async ({ page }) => {
  const app = page.locator("#app");
  for (const piece of ["card", "note", "button", "main-button", "token"]) await expect(app).toHaveClass(new RegExp(`\\bkit-${piece}\\b`));
  await expectToWear(page.locator(".options-toggle"), "token-normal");
  const toMainMenu = (await openOptions(page)).getByRole("button", { name: "Main menu" });
  await expectToWear(toMainMenu, "button-normal");
  await toMainMenu.hover();
  await expectToWear(toMainMenu, "button-hover");
  await page.keyboard.press("Escape");
  const jaw = await building(page, "gaping-jaw");
  await expectToWear(jaw, "card-normal");
  await expectToWear(jaw.locator(".card-foot .button"), "main-button-normal");
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("camp-in-ui-kit.png", KIT_LAYOUT);
});
