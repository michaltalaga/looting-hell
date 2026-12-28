import type { Page } from "@playwright/test";
import { building, chooseMission, coffer, hellMap, hires, learnAll, missions, readMission } from "../campPage.ts";
import { expect, test } from "../fixtures.ts";
import { startGame } from "../newGame.ts";
import { noteBlows } from "../notedBlows.ts";
import { openOptions } from "../optionsTray.ts";
import { LOCAL_GAME_URLS, startLocalGame } from "./localGame.ts";
import type { LocalGame } from "./localGame.ts";

// The local server puts the styles on the page in the order the code asks for them, a build in another. A rule that
// wins over another of equal weight only by coming later then looks right in one of the two: the statistics lay half
// under the window on the local server alone (Michal, 2026-12-27). So no screen may look otherwise in any order.

/** How long the walk may take: the server starts first, and every style of every screen is read twice. */
const TIMEOUT_MS = 180_000;

let game: LocalGame;

test.use({ baseURL: LOCAL_GAME_URLS.styles, draws3d: false });
test.describe.configure({ timeout: TIMEOUT_MS });
test.beforeAll(async () => {
  test.setTimeout(TIMEOUT_MS);
  game = await startLocalGame(LOCAL_GAME_URLS.styles);
});
test.afterAll(() => game.stop());

/** Runs in the page: what of it is styled otherwise once its styles come in the opposite order. */
function changedByOrder(): readonly string[] {
  const styles = [...document.querySelectorAll<HTMLStyleElement>("style[data-vite-dev-id]")];
  const elements = [...document.querySelectorAll("body *")];
  // What moves by itself would differ between two looks.
  const still = document.createElement("style");
  still.textContent = "*, *::before, *::after { transition: none !important; animation: none !important; }";
  document.head.append(still);
  // As asked for, not as laid out: how wide words come out changes while a font is read anew.
  const read = () => elements.map((element) => new Map([...element.computedStyleMap()].map(([property, value]) => [property, [...value].join(" ")])));
  const before = read();
  document.head.append(...styles.toReversed());
  const after = read();
  document.head.append(...styles);
  still.remove();
  const changed = elements.flatMap((element, index) => {
    const properties = [...(before[index] ?? [])].filter(([property, value]) => after[index]?.get(property) !== value).map(([property]) => property);
    return properties.length > 0 ? [`<${element.localName} class="${element.getAttribute("class") ?? ""}">: ${properties.join(", ")}`] : [];
  });
  return [...new Set(changed)];
}

async function expectAnyOrder(page: Page, screen: string): Promise<void> {
  expect.soft(await page.evaluate(changedByOrder), `${screen} looks the same whatever order its styles come in`).toEqual([]);
}

test("no screen's look depends on the order its styles come in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("menuitem", { name: "Options" })).toBeVisible();
  await expectAnyOrder(page, "the title");

  await startGame(page);
  await expectAnyOrder(page, "the camp");
  await building(page, "gaping-jaw");
  await expectAnyOrder(page, "a building's card");
  await hires(page);
  await expectAnyOrder(page, "the hires");
  await coffer(page);
  await expectAnyOrder(page, "the ledger");
  await openOptions(page);
  await expectAnyOrder(page, "the options");
  await page.keyboard.press("Escape");

  await missions(page);
  await readMission(page);
  await expectAnyOrder(page, "the missions");
  await page.getByRole("button", { name: "Back to camp" }).click();
  await (await hellMap(page)).locator("[data-district]").first().click();
  await expectAnyOrder(page, "the map of hell");
  await page.keyboard.press("Escape");
  await chooseMission(page, "Plunder the sunken farm");
  await expectAnyOrder(page, "the team");
  await noteBlows(page);
  await page.getByRole("button", { name: "Quick battle" }).click();
  const afterBattle = await learnAll(page);
  await expectAnyOrder(page, "the screen after a battle");
  await afterBattle.getByRole("button", { name: "Details" }).click();
  await expectAnyOrder(page, "a battle's details");
  await page.getByRole("button", { name: "Statistics of this battle" }).click();
  await expect(page.getByTestId("champion")).toBeVisible();
  await expectAnyOrder(page, "a battle's statistics");

  await page.goto("/games");
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  await expectAnyOrder(page, "the games");
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page.getByRole("button", { name: "Lead Mad Meg's mob" })).toBeVisible();
  await expectAnyOrder(page, "the choice of a warband");
});
