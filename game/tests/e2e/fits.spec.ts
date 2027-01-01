import type { Page } from "@playwright/test";
import { band, building, chooseMission, coffer, hellMap, hires, learnAll, mapInFront, missions, readMission, recruit } from "./campPage.ts";
import { expectToFit } from "./fit.ts";
import { expect, test } from "./fixtures.ts";
import { WHOLE } from "./inSight.ts";
import { OWN_COMPUTER, startGame } from "./newGame.ts";
import { noteBlows } from "./notedBlows.ts";
import { openOptions } from "./optionsTray.ts";
import { campIsAt } from "./savedGame.ts";

// What is drawn in 3D is checked with the rest of the 3D camp (camp3d.spec.ts).
test.use({ draws3d: false });

test("the title, the player's games and the choice of a warband fit a laptop's window", async ({ page }) => {
  await page.goto("/");
  await expectToFit(page, "the title");
  await page.getByRole("menuitem", { name: "Options" }).click();
  await expect(page.getByTestId("options")).toBeInViewport(WHOLE);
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
    await band(page).last().click();
    const statuses = page.getByTestId("statuses");
    await expectToFit(page, "the card of a fighter");
    await page.getByRole("button", { name: "Status", exact: true }).click();
    for (const status of ["Cracked skull", "Lost an eye", "Smashed leg", "Mangled hand", "Owed wages"]) await statuses.getByRole("button", { name: status }).click();
    await expect(statuses.getByRole("button", { pressed: true })).toHaveCount(5);
    await expectToFit(page, "the card of a fighter with statuses chosen");
    await statuses.getByRole("button", { name: "Save" }).click();
    await expect(statuses.getByRole("button", { name: "Save" })).toBeDisabled();
    await expectToFit(page, "the card of a fighter with the statuses open");
    // Folded away again, they leave room for what the fighter brings into a battle: the most is told of the leader.
    await band(page).first().click();
    for (const status of ["Cracked skull", "Lost an eye", "Smashed leg", "Mangled hand"]) await statuses.getByRole("button", { name: status }).click();
    await statuses.getByRole("button", { name: "Save" }).click();
    await page.getByRole("button", { name: "Status", exact: true }).click();
    await expect(statuses).toBeHidden();
    await expectToFit(page, "the card of the leader with wounds of every kind");
  });
});

/** As many as a warband may come to have to hire, more than any has yet. */
const MANY_TO_HIRE = 12;

/** Lines up copies of those there are to hire until there are so many, each under a name of two lines, for looks alone. */
const haveToHire = (page: Page, many: number) =>
  page.locator(".hires").evaluate((line, wanted) => {
    const [first] = line.children;
    if (!first) throw new Error("There is nobody to hire");
    while (line.childElementCount < wanted) {
      const another = first.cloneNode(true) as Element;
      another.querySelector(".line-up-name")?.replaceChildren("Master of the watch");
      line.append(another);
    }
  }, many);

test("what somebody in the camp waits for, on their card, on the board and on the map of hell, fits a laptop's window", async ({ page }) => {
  await startGame(page);
  await campIsAt(page, 1, ["bonesetters-tent", "fences-stall", "cauldron-forge", "gaping-jaw"], { built: { "fences-stall": 1 } });
  for (const id of ["cauldron-forge", "gaping-jaw"]) {
    await building(page, id);
    await expectToFit(page, "the card of who waits");
  }
  await page.keyboard.press("Escape");
  await missions(page);
  for (const name of ["Get the cauldron", "Get the giant's jaw"]) {
    await expect(await readMission(page, name)).toBeInViewport(WHOLE);
    await expectToFit(page, "what somebody waits for, on the board");
    await page.keyboard.press("Escape");
  }
  await page.keyboard.press("Escape");
  await hellMap(page);
  const map = mapInFront(page);
  for (const district of ["kitchens", "pawnshops"]) {
    await map.locator(`[data-district="${district}"]`).click();
    await expect(map.locator(".hell-map-told .quest-sheet")).toBeInViewport(WHOLE);
    await expectToFit(page, "what somebody waits for, on the map");
  }
});

for (const warband of ["Mad Meg's mob", "Landsknecht company"]) {
  test(`the camp of ${warband}, its cards and its missions fit a laptop's window`, async ({ page }) => {
    await startGame(page, warband);
    await expectToFit(page, "the camp");
    await expect(await openOptions(page)).toBeInViewport(WHOLE);
    await expectToFit(page, "the options");
    await page.keyboard.press("Escape");
    await building(page, "bell-of-alarms");
    await expectToFit(page, "a building's card");
    await band(page).first().click();
    await expectToFit(page, "a fighter's card");
    await hires(page);
    await expectToFit(page, "the hires");
    for (const name of await page.locator("[data-recruit] .line-up-name").allTextContents()) {
      await recruit(page, name);
      await expectToFit(page, `the card of a ${name} to hire`);
    }
    await page.getByRole("button", { name: "Back" }).click();
    await haveToHire(page, MANY_TO_HIRE);
    await expectToFit(page, `${MANY_TO_HIRE} to hire`);
    await coffer(page);
    await expectToFit(page, "the ledger");
    await missions(page);
    await expectToFit(page, "the missions");
    for (const name of await page.locator("[data-mission] h2").allTextContents()) {
      await expect(await readMission(page, name)).toBeInViewport(WHOLE);
      await expectToFit(page, "what is known of a mission");
      // It lies over the sheet beside it.
      await page.keyboard.press("Escape");
    }
  });

  test(`the map of hell of ${warband}, whatever is looked at on it, fits a laptop's window`, async ({ page }) => {
    await startGame(page, warband);
    await hellMap(page);
    const map = mapInFront(page);
    const sights = map.locator("[data-level], [data-district], [data-below]");
    for (let index = 0; index < (await sights.count()); index += 1) {
      await sights.nth(index).click();
      await expect(map.locator(".hell-map-told .quest-sheet")).toBeInViewport(WHOLE);
      await expectToFit(page, `the map of hell, ${(await sights.nth(index).textContent()) || "what lies further down"} looked at`);
    }
  });

  test(`${warband} picked for a mission, and what became of it, fit a laptop's window`, async ({ page }) => {
    await startGame(page, warband);
    await chooseMission(page, "Plunder the sunken farm");
    await expectToFit(page, "the team");
    await page.getByRole("button", { name: "Quick battle" }).click();
    await expect(page.getByTestId("after-battle").locator('[data-state="ready"]')).toBeAttached();
    await expectToFit(page, "everybody after the battle");
    await noteBlows(page);
    await learnAll(page);
    await expectToFit(page, "all that is told after the battle");
    await page.getByRole("button", { name: "Details" }).click();
    await expect(page.getByTestId("battle-details").locator(".large-sheet")).toBeInViewport(WHOLE);
    await expectToFit(page, "a battle's details");
    await page.getByRole("button", { name: "Statistics of this battle" }).click();
    const statistics = page.getByTestId("statistics");
    await expect(statistics.getByTestId("champion")).toBeVisible();
    await expectToFit(page, "a battle's statistics");
    // Back to the details, and from them to the screen.
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await (await openOptions(page)).getByRole("button", { name: "Show statistics" }).click();
    await expect(statistics.getByRole("region", { name: "The whole campaign" })).toBeVisible();
    await expectToFit(page, "the campaign's statistics");
    await statistics.getByText("Gold in and out").click();
    await expectToFit(page, "the gold in and out");
    await statistics.getByRole("button", { name: "Plunder the sunken farm" }).click();
    await expect(statistics.getByTestId("champion")).toBeVisible();
    await expectToFit(page, "a battle's statistics beside the list of battles");
  });
}
