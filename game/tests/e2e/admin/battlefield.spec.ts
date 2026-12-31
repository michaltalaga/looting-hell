import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures.ts";
import { DRAWN, TEST_IN_3D_MS } from "../patience.ts";
import { layoutOnly } from "../screenshots.ts";
import { ADMIN_URL, resetContent, savedContent } from "./adminContent.ts";

test.use({ baseURL: ADMIN_URL });
// Each test starts from a fresh copy of the content, which they share.
test.describe.configure({ mode: "default", timeout: TEST_IN_3D_MS });
const LAYOUT_ONLY = { ...DRAWN, ...layoutOnly("admin/battlefieldLayout.css") };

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

test("a battlefield's page shows one, then the next, and back", async ({ page }) => {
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

  const unlit = await picture(page);
  const ground = page.getByRole("button", { name: "Walkable ground" });
  await ground.click();
  await expect(ground).toHaveAttribute("aria-pressed", "true");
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

test("a place's colours and mist are changed on its page, and seen on it at once", async ({ page }) => {
  await open(page, "cave", "Cave");
  const own = page.locator("[data-group=mood]").first();
  const drawn = async () => {
    await shown(page);
    return picture(page);
  };
  const before = await drawn();
  await own.locator("summary").click();
  await own.getByLabel("Light leans to").fill("#2040ff");
  await expect.poll(async () => (await drawn()).equals(before), DRAWN).toBe(false);
  const blue = await drawn();
  await own.getByLabel("Mist over the ground").check();
  await expect(own.getByLabel("How high it reaches (m)")).toBeVisible();
  await expect.poll(async () => (await drawn()).equals(blue), DRAWN).toBe(false);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByTestId("unsaved")).toHaveText("All saved");
  const { mood } = (await savedContent("terrains/cave.json")) as { mood: { sky: string; colours: { lights: string }; mist: { thickness: number } } };
  expect(mood.colours.lights).toBe("#2040ff");
  expect(mood.mist.thickness).toBeGreaterThan(0);
  expect(mood.sky).toMatch(/^#/u);
});
