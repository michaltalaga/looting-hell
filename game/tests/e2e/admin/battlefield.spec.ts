import type { Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { expect, test } from "../fixtures.ts";
import { ADMIN_URL, resetContent, savedContent } from "./adminContent.ts";

test.use({ baseURL: ADMIN_URL });
// Each test starts from a fresh copy of the content, which they share.
test.describe.configure({ mode: "default", timeout: 180_000 });
/** How long a battlefield may take to be drawn, on the CPU as in CI. */
const DRAWN = { timeout: 60_000 };
/** Text's edges differ between Chromium builds, hence the threshold (see editor.spec.ts). */
const LAYOUT_ONLY = { ...DRAWN, threshold: 0.6, stylePath: fileURLToPath(new URL("battlefieldLayout.css", import.meta.url)) };

test.beforeEach(async () => {
  await resetContent();
});

const battlefield = (page: Page) => page.locator(".stage.battlefield");
const shown = (page: Page) => expect(battlefield(page)).toHaveAttribute("data-state", "shown", DRAWN);
const pieces = async (page: Page) => Number(await battlefield(page).getAttribute("data-pieces"));
/** The picture as drawn, for telling one battlefield from another. */
const picture = (page: Page) => battlefield(page).locator("canvas").screenshot({ ...DRAWN, animations: "disabled" });

async function open(page: Page, id: string, name: string): Promise<void> {
  await page.goto(`/#record/terrains/${id}`);
  await expect(page.getByRole("heading", { name, level: 2 })).toBeVisible();
  await shown(page);
}

test("a battlefield's page shows one, then the next, and back, in full quality or as pixel art", async ({ page }) => {
  await open(page, "street", "Street with houses");
  const number = page.getByTestId("battlefield-number");
  const back = page.getByRole("button", { name: "Previous battlefield" });
  await expect(back).toBeDisabled();
  const [firstNumber, first] = [await number.textContent(), await picture(page)];

  await page.getByRole("button", { name: "Next battlefield" }).click();
  await expect(number).not.toHaveText(firstNumber!);
  await shown(page);
  expect((await picture(page)).equals(first)).toBe(false);
  await back.click();
  await expect(number).toHaveText(firstNumber!);
  await expect(back).toBeDisabled();
  await shown(page);

  const inFull = await pieces(page);
  await page.getByRole("button", { name: "Pixel 3" }).click();
  await expect(page.getByRole("button", { name: "Pixel 3" })).toHaveAttribute("aria-pressed", "true");
  await shown(page);
  await expect(number).toHaveText(firstNumber!);
  expect(await pieces(page)).toBe(inFull);
  const inPerspective = await picture(page);
  expect(inPerspective.equals(first)).toBe(false);
  await page.getByRole("button", { name: "Perspective" }).click();
  await shown(page);
  expect((await picture(page)).equals(inPerspective)).toBe(false);
  await page.getByRole("button", { name: "Full quality" }).click();
  await shown(page);

  const unlit = await picture(page);
  const hexes = page.getByRole("button", { name: "Blocked hexes" });
  await hexes.click();
  await expect(hexes).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await picture(page)).equals(unlit), DRAWN).toBe(false);
});

test("a battlefield is shown in every size a mission may ask for, fuller of props the larger it is", async ({ page }) => {
  await open(page, "street", "Street with houses");
  const sizes = page.getByRole("group", { name: "Size" }).getByRole("button");
  await expect(sizes).toHaveText(["Small", "Medium", "Large"]);
  const counts: number[] = [];
  for (const size of await sizes.all()) {
    await size.click();
    await expect(size).toHaveAttribute("aria-pressed", "true");
    await shown(page);
    counts.push(await pieces(page));
  }
  expect(counts).toEqual([...new Set(counts)].sort((a, b) => a - b));
  expect(counts).toHaveLength(3);
});

test("a battlefield gets a new prop, seen on it at once and checked before it is saved", async ({ page }) => {
  await open(page, "cave", "Cave");
  const before = await pieces(page);
  await page.getByLabel("Add prop").selectOption({ label: "Barrel" });
  await expect(battlefield(page)).toHaveAttribute("data-pieces", String(before + 1), DRAWN);
  await page.getByLabel("At least of Barrel", { exact: true }).fill("5");
  await expect(page.getByTestId("problems")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await page.getByLabel("At most of Barrel", { exact: true }).fill("5");
  await page.getByLabel("Where of Barrel", { exact: true }).selectOption({ label: "In rows" });
  await expect(page.getByTestId("problems")).toBeHidden();
  await expect(battlefield(page)).toHaveAttribute("data-pieces", String(before + 5), DRAWN);
  await shown(page);
  // A focused number box shows spin buttons, which each browser version draws its own way.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("battlefield-page.png", { ...LAYOUT_ONLY, mask: [page.locator("nav.sidebar")] });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByTestId("unsaved")).toHaveText("All saved");
  expect(((await savedContent("terrains/cave.json")) as { props: unknown[] }).props.at(-1)).toEqual({ prop: "barrel", count: { min: 5, max: 5 }, place: "rows" });
});
