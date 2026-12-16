import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures.ts";
import { ADMIN_URL, resetContent, savedContent } from "./adminContent.ts";

interface SavedWarband {
  readonly recruits: readonly { readonly id: string; readonly cost: number; readonly stats: Readonly<Record<string, number>>; readonly equipment: readonly string[] }[];
}

test.use({ baseURL: ADMIN_URL });
// The tests share the content files, so they run one at a time, in order, each on a fresh copy.
test.describe.configure({ mode: "default" });

/**
 * How far a pixel's colour may differ before it counts. The editor's pages are dense with text, which
 * the cloud session's Chromium and CI's draw with slightly different edges: at Playwright's 0.2 a full
 * page differs by about 3,000 pixels, at 0.6 by a handful. A moved heading or a narrower column still
 * differs by thousands (measured 2026-12-16).
 */
const TEXT_PAGE = { threshold: 0.6 };

test.beforeEach(async () => {
  await resetContent();
});

// TEMPORARY, on a side branch only: print a failed screenshot's actual image and diff, to see them from CI's log.
// oxlint-disable-next-line no-empty-pattern
test.afterEach(async ({}, testInfo) => {
  if (testInfo.status === testInfo.expectedStatus) return;
  const { readdir, readFile } = await import("node:fs/promises");
  for (const name of await readdir(testInfo.outputDir)) {
    if (!name.endsWith(".png")) continue;
    const data = (await readFile(`${testInfo.outputDir}/${name}`)).toString("base64");
    console.log(`PNG-BEGIN ${name}`);
    for (let i = 0; i < data.length; i += 4000) console.log(`PNG-LINE ${data.slice(i, i + 4000)}`);
    console.log(`PNG-END ${name}`);
  }
});

const unsaved = (page: Page) => page.getByTestId("unsaved");
const warband = async (file: string) => (await savedContent(`warbands/${file}.json`)) as SavedWarband;
const recruit = async (file: string, id: string) => (await warband(file)).recruits.find((type) => type.id === id);

test("shows every fighter type of both warbands side by side", async ({ page }) => {
  await page.goto("/");
  const table = page.getByTestId("comparison-fighter-types");
  await expect(table.locator("tbody tr")).toHaveCount(12);
  await expect(table.locator('[data-row="mad-megs-mob/leader"]')).toBeVisible();
  await expect(table.locator('[data-row="landsknechts/captain"]')).toBeVisible();
  await expect(unsaved(page)).toHaveText("All saved");
  await expect(page).toHaveScreenshot("fighter-types-side-by-side.png", TEXT_PAGE);
});

test("a stat changed in the table is saved to the warband's file, and stays after a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Fight of Leader").fill("5");
  await expect(unsaved(page)).toHaveText("1 unsaved change");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  expect((await recruit("mad-megs-mob", "leader"))?.stats["fight"]).toBe(5);
  expect((await recruit("landsknechts", "captain"))?.stats["fight"]).toBe(4);
  await page.reload();
  await expect(page.getByLabel("Fight of Leader")).toHaveValue("5");
});

test("sorting by a stat puts the highest first, and a second click the lowest", async ({ page }) => {
  await page.goto("/");
  const rows = page.locator("tbody tr");
  await page.getByRole("button", { name: "Shoot" }).click();
  await expect(rows.first()).toHaveAttribute("data-row", "landsknechts/arquebusier");
  await page.getByRole("button", { name: "Shoot ▼" }).click();
  await expect(rows.first().getByLabel(/^Shoot of/)).toHaveValue("1");
});

test("a new fighter type, with its gear, is added to a warband and saved", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Landsknecht company" }).click();
  await expect(page.getByRole("heading", { name: "Landsknecht company", level: 2 })).toBeVisible();
  await page.getByLabel("Name of the new fighter type").fill("Pikeman");
  await page.getByRole("button", { name: "Add the new fighter type" }).click();
  const pikeman = page.locator('[data-item="pikeman"]');
  await expect(pikeman.getByRole("heading", { name: "Pikeman" })).toBeVisible();
  await pikeman.getByLabel("Cost").fill("30");
  await pikeman.getByLabel("Fight").fill("3");
  await pikeman.getByLabel("Add to Equipment").selectOption({ label: "Halberd" });
  await expect(pikeman.getByText("Halberd")).toBeVisible();
  await expect(page.getByRole("button", { name: "Landsknecht company" })).toHaveClass(/unsaved-dot/);
  await page.keyboard.press("Control+s");
  await expect(unsaved(page)).toHaveText("All saved");
  expect(await recruit("landsknechts", "pikeman")).toMatchObject({ cost: 30, stats: { fight: 3 }, equipment: ["halberd"] });

  await page.getByRole("button", { name: "Fighter types side by side" }).click();
  await expect(page.locator('[data-row="landsknechts/pikeman"]')).toBeVisible();
});

test("a warband's page shows each fighter type with its stats, gear and abilities", async ({ page }) => {
  await page.goto("/#record/warbands/mad-megs-mob");
  await expect(page.getByRole("heading", { name: "Mad Meg's mob", level: 2 })).toBeVisible();
  await expect(page.locator(".item")).toHaveCount(6 + 6);
  await expect(page).toHaveScreenshot("warband-page.png", TEXT_PAGE);
});

test("the game's own check stops a save that would break the game", async ({ page }) => {
  await page.goto("/#record/warbands/landsknechts");
  await page.getByRole("button", { name: "Remove Captain", exact: true }).click();
  const problems = page.getByTestId("problems");
  await expect(problems).toBeVisible();
  await expect(problems).toContainText("captain");
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  expect(await recruit("landsknechts", "captain")).toBeDefined();
  // The pointer, left over an input, would show its spin buttons, which each browser version draws its own way.
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("problems.png", TEXT_PAGE);
});

test("new equipment is added, named, and saved to the equipment file", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Name of the new item").fill("Pike");
  await page.getByRole("button", { name: "Add the new item" }).click();
  await expect(page.getByRole("heading", { name: "Pike", level: 2 })).toBeVisible();
  await page.getByLabel("Add to Abilities").selectOption({ label: "Pike wall" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  expect(await savedContent("equipment.json")).toContainEqual({ id: "pike", name: "Pike", abilities: [{ id: "pike-wall" }] });
});
