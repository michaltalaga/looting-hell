import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures.ts";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { WHOLE } from "../inSight.ts";
import { ADMIN_CONCEPT_ART, ADMIN_SOURCES_ROOT, ADMIN_URL, kitMadeFrom, madeFrom, resetContent, savedContent } from "./adminContent.ts";

interface SavedWarband {
  readonly recruits: readonly { readonly id: string; readonly cost: number; readonly stats: Readonly<Record<string, number>>; readonly equipment: readonly string[]; readonly figure: object }[];
}

test.use({ baseURL: ADMIN_URL });
/** How long one test may take: a page with a 3D view is drawn on the CPU in CI, slower still beside other 3D tests. */
const EDITOR_TEST_TIMEOUT_MS = 60_000;
// The tests share the content files, so they run one at a time, in order, each on a fresh copy.
test.describe.configure({ mode: "default", timeout: EDITOR_TEST_TIMEOUT_MS });

/**
 * How far a pixel's colour may differ before it counts. The editor's pages are dense with text, which
 * the cloud session's Chromium and CI's draw with slightly different edges: at Playwright's 0.2 a full
 * page differs by about 3,000 pixels, at 0.6 by a handful. A moved heading or a narrower column still
 * differs by thousands (measured 2026-12-16).
 */
const TEXT_PAGE = { threshold: 0.6 };
/** Hides a 3D view's drawing, for a screenshot of what lies over it. */
const NO_CANVAS = fileURLToPath(new URL("noCanvas.css", import.meta.url));
/** Hides letters and icons, whose edges differ between Chromium builds, so a screenshot compares layout only. */
const UI_KIT_PAGE_LAYOUT = fileURLToPath(new URL("uiKitPageLayout.css", import.meta.url));

test.beforeEach(async () => {
  await resetContent();
});

const unsaved = (page: Page) => page.getByTestId("unsaved");
const stage = (page: Page) => page.locator(".stage");
/** How long a 3D view may take to show its models: drawn on the CPU, as in CI, a warband takes seconds. */
const DRAWN = { timeout: 30_000 };
/** Whether the record's model is made and up to date, as the bar over its fields says. */
const modelState = (page: Page) => page.locator(".made-state");
/** A line of what the fighter shown has on, listed over its 3D view. */
const wornOver3d = (page: Page, place: string) => page.getByTestId("chosen").locator(`[data-place="${place}"]`);
/** The jobs the page started, listed in the sidebar: the list is in the page's screenshots once one is there. */
const jobsListed = (page: Page) => page.getByTestId("jobs").locator(".job");
/**
 * A page's screenshot leaves out the 3D view's drawing, which each machine's graphics draw a little
 * differently, and the menu, which names every record there is and so changes with the content (it has a
 * screenshot of its own). The 3D figures keep moving, drawn on the CPU, so such a screenshot takes seconds.
 */
const pageAlone = (page: Page) => ({ ...TEXT_PAGE, ...DRAWN, mask: [stage(page), page.locator("nav.sidebar")] });
/** Opens a branch of the menu, named by the way to it, such as Assets, then Props; one already open stays so. */
async function openMenu(page: Page, ...way: readonly string[]): Promise<Locator> {
  let branch = page.locator("nav.sidebar");
  for (const label of way) {
    branch = branch.locator(`[data-branch="${label}"]`);
    if ((await branch.getAttribute("open")) === null) await branch.locator(":scope > summary").click();
  }
  return branch;
}
/** Presses "New …" in a branch of the menu and names what it adds. */
async function addRecord(page: Page, way: readonly string[], itemLabel: string, name: string): Promise<void> {
  const branch = await openMenu(page, ...way);
  await branch.getByRole("button", { name: `New ${itemLabel}`, exact: true }).click();
  await branch.getByLabel(`Name of the new ${itemLabel}`, { exact: true }).fill(name);
  await branch.getByRole("button", { name: `Add the new ${itemLabel}`, exact: true }).click();
  await expect(page.getByRole("heading", { name, level: 2 })).toBeVisible();
}
/** Turns to a tab of a warband's page; its name may be followed by how much is still to be made. */
const turnTo = (page: Page, tab: string) => page.getByRole("tab", { name: new RegExp(`^${tab}`) }).click();
/** One fighter type on a warband's page. */
const fighterCard = (page: Page, id: string) => page.locator(`[data-item="${id}"]`);
/** One fighter type on a warband's page, opened from its line. */
async function openFighter(page: Page, id: string): Promise<Locator> {
  const fighter = fighterCard(page, id);
  await fighter.locator(":scope > summary").click();
  return fighter;
}
/** Adds a fighter type made on a model, picked by its picture; it is called after the model at first. */
async function addFighter(page: Page, model: string): Promise<Locator> {
  await page.getByRole("button", { name: "+ Add fighter type" }).click();
  await page.getByRole("group", { name: "What the new fighter type is" }).getByRole("button", { name: model, exact: true }).click();
  return fighterCard(page, model.toLowerCase());
}
/** How a fighter type looks, unfolded on its open card. */
async function openLooks(fighter: Locator): Promise<Locator> {
  const looks = fighter.locator("[data-group=figure]");
  await looks.locator(":scope > summary").click();
  return looks;
}
/** The section a warband's whole band stands in, side by side in 3D, and its stage once it is opened. */
const BAND_SECTION = "[data-panel-section='Whole band in 3D']";
const openBand = (page: Page) => page.getByRole("tab", { name: "Whole band" }).click();
const bandStage = (page: Page) => page.locator(`${BAND_SECTION} .stage`);
/** The big 3D view of one fighter beside a warband's fields. */
const viewer = (page: Page) => page.getByTestId("panel").locator(".stage");
/** A warband's concept art, big at the top of its page, and the colours taken from it. */
const cover = (page: Page) => page.locator("[data-cover='conceptArt']");
const coverPicture = (page: Page) => cover(page).locator(".cover-picture img");
const colours = (page: Page) => cover(page).locator(".swatch").evaluateAll((swatches) => swatches.map((swatch) => swatch.getAttribute("title")));
/** Pictures of concept art to upload, from the gallery's test pictures. */
const CONCEPT_ART = join(ADMIN_CONCEPT_ART, "megs-mob.jpg");
const uploadConceptArt = (page: Page, file: string) => page.getByLabel("Choose the concept art file").setInputFiles(file);
/** What folds away under a warband's concept art: how to change it. */
const changeConceptArt = (page: Page) => cover(page).locator("details > summary").click();
const warband = async (file: string) => (await savedContent(`warbands/${file}.json`)) as SavedWarband;
const recruit = async (file: string, id: string) => (await warband(file)).recruits.find((type) => type.id === id);

test("shows every fighter type of both warbands side by side", async ({ page }) => {
  await page.goto("/");
  const table = page.getByTestId("comparison-fighter-types");
  await expect(table.locator("tbody tr")).toHaveCount((await warband("mad-megs-mob")).recruits.length + (await warband("landsknechts")).recruits.length);
  await expect(table.locator('[data-row="mad-megs-mob/leader"]')).toBeVisible();
  await expect(table.locator('[data-row="landsknechts/captain"]')).toBeVisible();
  await expect(unsaved(page)).toHaveText("All saved");
  await expect(page).toHaveScreenshot("fighter-types-side-by-side.png", TEXT_PAGE);
});

test("the menu opens on the warbands alone; the rest unfolds level by level, or is found by name", async ({ page }) => {
  await page.goto("/");
  const menu = page.locator("nav.sidebar");
  const groups = menu.locator(".menu-tree > [data-branch] > summary .branch-label");
  await expect(groups).toHaveText(["Warbands", "Items", "Assets"]);
  await expect(menu.getByRole("button", { name: "Mad Meg's mob" })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Halberd" })).toBeHidden();
  const weapons = await openMenu(page, "Items", "Weapons");
  await expect(weapons.getByRole("button", { name: "Halberd" })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Breastplate" })).toBeHidden();
  await weapons.getByRole("button", { name: "Halberd" }).click();
  await expect(page.getByRole("heading", { name: "Halberd", level: 2 })).toBeVisible();
  await page.reload();
  await expect(weapons.getByRole("button", { name: "Halberd" })).toHaveAttribute("aria-current", "page");
  await page.mouse.move(0, 0);
  await expect(menu).toHaveScreenshot("menu.png", TEXT_PAGE);

  const find = menu.getByLabel("Find in the menu");
  await find.fill("breast");
  await expect(menu.getByRole("button", { name: "Halberd" })).toHaveCount(0);
  await menu.getByRole("button", { name: "Breastplate" }).click();
  await expect(page.getByRole("heading", { name: "Breastplate", level: 2 })).toBeVisible();
  await find.press("Escape");
  await expect(find).toHaveValue("");
  await expect((await openMenu(page, "Items", "Gear")).getByRole("button", { name: "Breastplate" })).toBeVisible();
});

test("edits are discarded, and brought back, from beside Save; an edit put right again is no change", async ({ page }) => {
  const before = (await recruit("mad-megs-mob", "leader"))?.stats["toughness"];
  await page.goto("/");
  const toughness = page.getByLabel("Toughness of Matriarch");
  const discard = page.getByRole("button", { name: "Discard", exact: true });
  await expect(discard).toBeHidden();
  await toughness.fill("6");
  await expect(discard).toBeVisible();
  await toughness.fill(String(before));
  await expect(unsaved(page)).toHaveText("All saved");
  await expect(discard).toBeHidden();
  await toughness.fill("6");
  await discard.click();
  await expect(toughness).toHaveValue(String(before));
  await expect(unsaved(page)).toHaveText("All saved");
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Undo discard", exact: true }).click();
  await expect(toughness).toHaveValue("6");
  await expect(unsaved(page)).toHaveText("1 unsaved change");
});

test("a stat changed in the table is saved to the warband's file, and stays after a reload", async ({ page }) => {
  const captainsToughness = (await recruit("landsknechts", "captain"))?.stats["toughness"];
  await page.goto("/");
  await page.getByLabel("Toughness of Matriarch").fill("5");
  await expect(unsaved(page)).toHaveText("1 unsaved change");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  expect((await recruit("mad-megs-mob", "leader"))?.stats["toughness"]).toBe(5);
  expect((await recruit("landsknechts", "captain"))?.stats["toughness"]).toBe(captainsToughness);
  await page.reload();
  await expect(page.getByLabel("Toughness of Matriarch")).toHaveValue("5");
});

test("sorting by a stat puts the highest first, and a second click the lowest", async ({ page }) => {
  await page.goto("/");
  const rows = page.locator("tbody tr");
  await page.getByRole("button", { name: "Size" }).click();
  await expect(rows.first()).toHaveAttribute("data-row", "mad-megs-mob/brute");
  await page.getByRole("button", { name: "Size ▼" }).click();
  await expect(rows.first().getByLabel(/^Size of/)).toHaveValue("2");
});

test("a new fighter type, with its gear, is added to a warband and saved", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Landsknecht company" }).click();
  await expect(page.getByRole("heading", { name: "Landsknecht company", level: 2 })).toBeVisible();
  const pikeman = await addFighter(page, "Man");
  // It opens by itself and is shown at once, ready to be dressed and given its name.
  await expect(pikeman).toHaveAttribute("open");
  await expect(viewer(page).locator(".stage-labels span")).toHaveText("Man", DRAWN);
  await pikeman.getByRole("button", { name: "Rename" }).click();
  await pikeman.getByLabel("Name", { exact: true }).fill("Pikeman");
  await page.keyboard.press("Enter");
  await expect(viewer(page).locator(".stage-labels span")).toHaveText("Pikeman", DRAWN);
  const cost = pikeman.getByLabel("Cost", { exact: true });
  const suggestion = pikeman.getByTestId("suggested-cost").locator(".suggestion-words");
  await expect(suggestion).toBeHidden();
  const startingCost = Number(await cost.inputValue());
  await pikeman.getByLabel("Toughness").fill("3");
  await pikeman.getByLabel("Add to Weapons").selectOption({ label: "Halberd" });
  await expect(pikeman.locator(".ref-card", { hasText: "Halberd" }).locator(".chip-note")).toHaveText("both hands");
  await expect(wornOver3d(page, "hands.right")).toHaveText("Right handHalberd");
  await expect(suggestion).toHaveText(/^Suggested \d+/);
  await expect(cost).toHaveValue(String(startingCost));
  const suggested = Number(/\d+/.exec((await suggestion.textContent()) ?? "")?.[0]);
  expect(suggested).toBeGreaterThan(startingCost);
  await pikeman.getByRole("button", { name: "Use the suggested cost" }).click();
  await expect(cost).toHaveValue(String(suggested));
  await expect(suggestion).toBeHidden();
  await cost.fill("30");
  await expect(suggestion).toHaveText(`Suggested ${suggested}`);
  await expect(page.getByRole("button", { name: "Landsknecht company" })).toHaveClass(/unsaved-dot/);
  await page.keyboard.press("Control+s");
  await expect(unsaved(page)).toHaveText("All saved");
  expect(await recruit("landsknechts", "man")).toMatchObject({ name: "Pikeman", cost: 30, stats: { toughness: 3 }, equipment: ["halberd"] });

  await (await openMenu(page, "Warbands", "All warbands")).getByRole("button", { name: "Fighter types side by side" }).click();
  await expect(page.locator('[data-row="landsknechts/man"]')).toBeVisible();
});

test("a warband's page lists its fighter types, a line each, which opens into its stats, gear and abilities", async ({ page }) => {
  await page.goto("/#record/warbands/mad-megs-mob");
  await expect(page.getByRole("heading", { name: "Mad Meg's mob", level: 2 })).toBeVisible();
  const fighters = page.locator(".item");
  await expect(fighters).toHaveCount((await warband("mad-megs-mob")).recruits.length);
  await expect(fighters.first()).toBeVisible();
  await expect(fighters.first().locator("[data-group=stats]")).toBeHidden();
  await openFighter(page, "rioter");
  await expect(page.locator('[data-item="rioter"] [data-group=stats]')).toBeVisible();
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
  await expect(page).toHaveScreenshot("warband-page.png", { ...pageAlone(page), mask: [stage(page), coverPicture(page)] });
});

test("a fighter type shows its stats big, each weapon with its numbers, its other gear, and how often an ability can be used", async ({ page }) => {
  await page.goto("/#record/warbands/landsknechts");
  const drummer = await openFighter(page, "drummer");
  await expect(drummer.locator("[data-group=stats] .stat-tile")).toHaveCount(4);
  await expect(drummer.getByLabel("Move", { exact: true })).toHaveValue(String((await recruit("landsknechts", "drummer"))?.stats["move"]));
  const knife = drummer.locator(".ref-card[data-ref=knife]");
  await expect(knife.locator(".stat-tile .label")).toHaveText(["Range", "Attacks", "Strength", "Damage", "Critical"]);
  await expect(knife.locator(".stat-tile .value")).toHaveText(["1", "3", "3", "1", "3"]);
  await expect(knife.locator(".chip-note")).toHaveText("right hand");
  await expect(drummer.locator(".chip", { hasText: "Drum" })).toBeVisible();
  await expect(drummer.locator("[data-group=figure] > summary")).toHaveText("Looks");
  await expect(choices(drummer, "Model")).toBeHidden();
  await expect(drummer).toHaveScreenshot("fighter-type-card.png", TEXT_PAGE);

  await page.goto("/#record/warbands/mad-megs-mob");
  await expect((await openFighter(page, "hag")).locator(".chip", { hasText: "Evil eye" })).toContainText("every 2 turns");
});

test("a weapon's numbers are changed on its own page, opened from a fighter's card, and gear is made a weapon", async ({ page }) => {
  await page.goto("/#record/warbands/mad-megs-mob");
  await (await openFighter(page, "hag")).locator(".ref-card[data-ref=ladle]").getByRole("link", { name: "Ladle" }).click();
  await expect(page.getByRole("heading", { name: "Ladle", level: 2 })).toBeVisible();
  await page.getByLabel("Strength").fill("4");
  await (await openMenu(page, "Items", "Gear")).getByRole("button", { name: "Breastplate" }).click();
  await expect(page.getByLabel("Range")).toBeHidden();
  await page.getByLabel("Weapon").check();
  await page.getByLabel("Looks like").selectOption({ label: "Mallet" });
  await page.getByLabel("Attacks").fill("2");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  const equipment = (await savedContent("equipment.json")) as readonly { readonly id: string; readonly weapon?: Readonly<Record<string, number>> }[];
  expect(equipment.find((item) => item.id === "ladle")?.weapon).toMatchObject({ strength: 4 });
  expect(equipment.find((item) => item.id === "breastplate")?.weapon).toEqual({ range: 1, attacks: 2, strength: 1, damage: 1, critical: 1 });
});

test("an ability is given a cooldown, and a fighter carrying it shows how often it can be used", async ({ page }) => {
  await page.goto("/#record/abilities/battle-cry");
  await expect(page.getByLabel("Turns")).toBeHidden();
  await page.getByLabel("Kind").selectOption({ label: "Cooldown" });
  await page.getByLabel("Turns").fill("3");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  expect(await savedContent("abilities.json")).toContainEqual(expect.objectContaining({ id: "battle-cry", cost: { kind: "cooldown", turns: 3 } }));
  await page.getByRole("button", { name: "Mad Meg's mob" }).click();
  await expect((await openFighter(page, "leader")).locator(".chip", { hasText: "Battle cry" })).toContainText("every 3 turns");
});

test("the game's own check stops a save that would break the game", async ({ page }) => {
  await page.goto("/#record/warbands/landsknechts");
  await openFighter(page, "captain");
  await page.getByRole("button", { name: "Remove Captain", exact: true }).click();
  const problems = page.getByTestId("problems");
  await expect(problems).toBeVisible();
  await expect(problems).toContainText("captain");
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  expect(await recruit("landsknechts", "captain")).toBeDefined();
  // The pointer, left over an input, would show its spin buttons, which each browser version draws its own way.
  await page.mouse.move(0, 0);
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
  await expect(page).toHaveScreenshot("problems.png", pageAlone(page));
});

test("a new weapon is added among the weapons, renamed, and saved to the equipment file", async ({ page }) => {
  await page.goto("/");
  await addRecord(page, ["Items", "Weapons"], "weapon", "Spike");
  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Pike");
  await page.getByLabel("Name", { exact: true }).press("Enter");
  await expect(page.getByRole("heading", { name: "Pike", level: 2 })).toBeVisible();
  await page.getByLabel("Add to Abilities").selectOption({ label: "Pike wall" });
  // Whoever carries it holds it, so it can't be saved before it says as what.
  await expect(page.getByTestId("problems")).toContainText("Pike");
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await page.getByLabel("Looks like").selectOption({ label: "Halberd" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  expect(await savedContent("equipment.json")).toContainEqual({ id: "spike", name: "Pike", weapon: { range: 1, attacks: 1, strength: 1, damage: 1, critical: 1 }, held: "halberd", abilities: [{ id: "pike-wall" }] });
});

test.describe("a warband's whole band", () => {
  // Six dressed figures at once: drawn flat out on the CPU, their view would leave the page waiting.
  test.use({ framesPerSecond: 2 });

  test("stands side by side in 3D, each named, as the figures they are, in a section of their own", async ({ page }) => {
    await page.goto("/#record/warbands/landsknechts");
    await expect(bandStage(page)).toHaveCount(0);
    await openBand(page);
    await expect(bandStage(page)).toHaveAttribute("data-state", "shown", DRAWN);
    await expect(bandStage(page)).toHaveAttribute("data-figures", "6", DRAWN);
    await expect(bandStage(page).locator(".stage-labels span")).toHaveCount(6);
    await expect(bandStage(page).locator(".stage-labels span").first()).toHaveText("Captain");
    await expect(page.locator(BAND_SECTION).getByTestId("panel-notes")).toBeHidden();
  });

  test("keeps its full quality when the fighter shown beside it is turned to pixel art", async ({ page }) => {
    await page.goto("/#record/warbands/landsknechts");
    await openBand(page);
    await expect(bandStage(page)).toHaveAttribute("data-figures", "6", DRAWN);
    await versionButton(page, "Pixel 3").first().click();
    await expect(viewer(page).first()).toHaveAttribute("data-version", "pixel-3", DRAWN);
    await expect(bandStage(page)).toHaveAttribute("data-version", "full");
  });
});

test("a fighter type is seen in the looks that have figures of their own, turned round and walking like any other, but a weapon is offered no such version", async ({ page }) => {
  await page.goto("/#record/warbands/mad-megs-mob");
  for (const [look, version] of [["Pixel 2 new", "pixel-2-new"], ["Drawn", "drawn"]] as const) {
    await versionButton(page, look).first().click();
    await expect(viewer(page).first()).toHaveAttribute("data-version", version, DRAWN);
    await expect(viewer(page).first()).toHaveAttribute("data-figures", "1", DRAWN);
    await page.getByRole("button", { name: "Walk", exact: true }).first().click();
    await expect(page.getByRole("button", { name: "Walk", exact: true }).first()).toHaveAttribute("aria-pressed", "true");
  }
  await page.goto("/#record/parts/halberd");
  await expect(versionButton(page, "Pixel 3")).toBeVisible();
  for (const look of ["Pixel 2 new", "Drawn"]) await expect(versionButton(page, look)).toBeHidden();
});

/** Adds a weapon to hold, whose model is still to be made. */
const addWeapon = (page: Page, name: string) => addRecord(page, ["Assets", "Weapons and tools"], "weapon or tool", name);

test("a new weapon to hold is made from a shape, seen in a figure's hand, and made again when its shape changes", async ({ page }) => {
  await page.goto("/");
  await addWeapon(page, "Reaper");
  await expect(modelState(page)).toHaveAttribute("data-state", "cannot");
  await page.getByRole("combobox", { name: "Shape", exact: true }).selectOption({ label: "Halberd" });
  await page.getByRole("button", { name: "Generate 3D model", exact: true }).click();
  await expect(modelState(page)).toHaveAttribute("data-state", "current", DRAWN);
  await expect(page.getByTestId("made-line")).toHaveText("Made.");
  await expect(stage(page)).toHaveAttribute("data-figures", "1", DRAWN);
  await expect(page.locator(".version-tag")).toBeVisible();
  await page.getByRole("combobox", { name: "Shape", exact: true }).selectOption({ label: "Scythe" });
  await expect(modelState(page)).toHaveAttribute("data-state", "outdated");
  await page.getByRole("button", { name: "Generate 3D model", exact: true }).click();
  await expect(modelState(page)).toHaveAttribute("data-state", "current", DRAWN);
  expect((await madeFrom("parts"))["reaper"]).toEqual({ shape: "scythe" });
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
});

test("a weapon's model is imported from a file under a licence, made for the game, fitted in the hand and saved", async ({ page }) => {
  await page.goto("/");
  await addWeapon(page, "Pike");
  await page.getByRole("combobox", { name: "Model from" }).selectOption({ label: "Imported model" });
  await expect(modelState(page)).toHaveAttribute("data-state", "cannot");
  await page.getByLabel("Choose the model file").setInputFiles(fileURLToPath(new URL("../../../public/models/props/barrel.glb", import.meta.url)));
  await expect(page.getByTestId("file-model")).toHaveText(/^barrel-[0-9a-f]{8}\.glb$/);
  await page.getByRole("combobox", { name: "Licence" }).selectOption({ label: "CC BY: credit the author" });
  await expect(modelState(page)).toHaveAttribute("data-state", "cannot");
  await page.getByLabel("Author", { exact: true }).fill("Anna");
  await page.getByLabel("Length (m)").fill("2.5");
  await expect(modelState(page)).toHaveAttribute("data-state", "none");
  await page.getByRole("button", { name: "Generate 3D model", exact: true }).click();
  await expect(modelState(page)).toHaveAttribute("data-state", "current", DRAWN);
  await page.getByTestId("advanced").locator("summary").click();
  await page.getByRole("group", { name: "Turn (°)" }).getByLabel("Z", { exact: true }).fill("90");
  await expect(modelState(page)).toHaveAttribute("data-state", "current");
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(0, 0);
  await expect(jobsListed(page)).toHaveCount(1);
  await expect(page).toHaveScreenshot("import-page.png", { ...pageAlone(page), mask: [...pageAlone(page).mask, page.getByTestId("file-model")] });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  const saved = (await savedContent("parts/pike.json")) as { model: string };
  expect(saved).toMatchObject({ source: "import", licence: "cc-by", author: "Anna", length: 2.5, fit: { turn: { z: 90 } } });
  expect(existsSync(join(ADMIN_SOURCES_ROOT, saved.model))).toBe(true);
  expect((await madeFrom("parts"))["pike"]).toEqual({ model: saved.model, length: 2.5 });
});

test("a weapon is made by AI: pictures drafted from a prompt, one used, its 3D model made from it, and saved", async ({ page }) => {
  await page.goto("/");
  await addWeapon(page, "Billhook");
  await page.getByRole("combobox", { name: "Model from" }).selectOption({ label: "Made by AI from a prompt" });
  const make = page.getByRole("button", { name: "Make pictures" });
  await expect(make).toBeDisabled();
  await page.getByLabel("Prompt", { exact: true }).fill("A billhook, rusty, with a wooden handle");
  await make.click();
  await expect(page.locator(".draft")).toHaveCount(4, DRAWN);
  await page.mouse.move(0, 0);
  await expect(jobsListed(page)).toHaveCount(1);
  await expect(page).toHaveScreenshot("pictures-page.png", pageAlone(page));
  await page.getByRole("button", { name: "Use draft 2" }).click();
  await expect(page.getByTestId("file-picture")).toHaveText(/^billhook-2-1-[0-9a-f]{8}\.jpg$/);
  await expect(page.locator(".file-picture")).toBeVisible();
  await expect(modelState(page)).toHaveAttribute("data-state", "none");
  await page.getByRole("button", { name: "Generate 3D model", exact: true }).click();
  await expect(modelState(page)).toHaveAttribute("data-state", "current", DRAWN);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  const saved = (await savedContent("parts/billhook.json")) as { picture: string; length: number };
  expect(saved).toMatchObject({ source: "ai", prompt: "A billhook, rusty, with a wooden handle" });
  expect((await madeFrom("parts"))["billhook"]).toEqual({ picture: saved.picture, length: saved.length });
  const mesh = saved.picture.replace(/\.jpg$/, "-mesh.glb");
  expect(existsSync(join(ADMIN_SOURCES_ROOT, mesh))).toBe(true);
  const notes = JSON.parse(await readFile(join(ADMIN_SOURCES_ROOT, "parts", "billhook", "sources.json"), "utf8")) as Record<string, unknown>;
  expect(new Set(Object.keys(notes))).toEqual(new Set([saved.picture, mesh].map((path) => path.split("/").at(-1))));
});

/** How many triangles the 3D view says it draws, once it has drawn the last change. */
const triangles = async (page: Page) => Number(((await page.getByTestId("stage-status").textContent()) ?? "").replace(/\D/g, ""));
/** The switch over a 3D view between full quality and the battle's pixel looks. */
const versionButton = (page: Page, name: string) => page.getByTestId("panel").getByRole("button", { name, exact: true });
/** Opens a record from the menu. */
async function openFromMenu(page: Page, way: readonly string[], name: string): Promise<void> {
  await (await openMenu(page, ...way)).getByRole("button", { name, exact: true }).click();
  await expect(page.getByRole("heading", { name, level: 2 })).toBeVisible();
}

/** Where on its page's 3D view a river's middle is, and what runs out of its spring's mouth, in shares of the view. */
const RIVER = { x: 0.25, y: 0.42, width: 0.25, height: 0.12 };
const MOUTH = { x: 0.56, y: 0.6, width: 0.08, height: 0.06 };

/** This part of the 3D view, as drawn now: nothing there moves but what is looked at. */
async function partOfView(page: Page, at: typeof RIVER): Promise<Buffer> {
  const { x, y, width, height } = (await stage(page).boundingBox())!;
  return page.screenshot({ ...DRAWN, clip: { x: x + width * at.x, y: y + height * at.y, width: width * at.width, height: height * at.height } });
}

async function expectMoving(page: Page, at: typeof RIVER): Promise<void> {
  const before = await partOfView(page, at);
  await expect.poll(async () => (await partOfView(page, at)).equals(before), DRAWN).toBe(false);
}

test("a preview fits its page at any window's size, so nothing scrolls on a page that holds little else", async ({ page }) => {
  for (const place of ["models/hellhound", "camp/bell-of-alarms", "parts/cleaver", "props/barrel"]) {
    await page.goto(`/#record/${place}`);
    await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
    for (const size of [{ width: 2560, height: 1289 }, { width: 1536, height: 730 }, { width: 1280, height: 593 }]) {
      await page.setViewportSize(size);
      await expect(stage(page)).toBeInViewport(WHOLE);
      expect(await page.locator("main").evaluate((main) => main.scrollHeight - main.clientHeight), `${place} at ${size.width} by ${size.height}`).toBe(0);
    }
  }
});

/** Where the forge's first level stands in the view, as shares of it, well clear of whoever stands beside the last. */
const FIRST_LEVEL = { x: 0.1, y: 0.25, width: 0.2, height: 0.55 };

test("a building in camp is watched going up and coming down, and seen half-built", async ({ page }) => {
  // One with no flag on it, so that nothing else moves.
  await page.goto("/#record/camp/cauldron-forge");
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
  await expect(choices(page, "Moves").locator('[aria-pressed="true"]')).toHaveText(["Stands"]);
  const picture = () => partOfView(page, FIRST_LEVEL);
  const whole = await picture();
  await choose(page, "Moves", "Half-built");
  await expect.poll(async () => (await picture()).equals(whole), DRAWN).toBe(false);
  const half = await picture();
  expect((await picture()).equals(half), "it stays half-built").toBe(true);
  await choose(page, "Moves", "Goes up");
  await expect.poll(async () => (await picture()).equals(half), DRAWN).toBe(false);
  await choose(page, "Moves", "Comes down");
  await choose(page, "Moves", "Stands");
  await expect(choices(page, "Moves").locator('[aria-pressed="true"]')).toHaveText(["Stands"]);
  await expect.poll(async () => (await picture()).equals(whole), DRAWN).toBe(true);
});

/** Where the flag on the higher bell tower flies in the view, as shares of it. */
const TOWER_FLAG = { x: 0.5, y: 0.15, width: 0.1, height: 0.12 };

test("the flag on a bell tower waves in the wind", async ({ page }) => {
  await page.goto("/#record/camp/bell-of-alarms");
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
  await expectMoving(page, TOWER_FLAG);
});

/** What on the page scrolls down, by its class: the page or a box on it, though not a box of text. */
const scrolling = (page: Page) =>
  page.locator("main").evaluate((main) =>
    [main, ...main.querySelectorAll(":not(textarea)")]
      .filter((part) => part.checkVisibility() && /auto|scroll/.test(getComputedStyle(part).overflowY) && part.scrollHeight > part.clientHeight + 1)
      .map((part) => part.className)
  );

test("pages with more on them fit a window too: only a long list scrolls, inside its own box", async ({ page }) => {
  const LARGE = { width: 2560, height: 1289 };
  const LAPTOP = { width: 1536, height: 730 };
  const LOW = { width: 1280, height: 593 };
  const tabs = async (place: string, names: readonly string[]) => {
    await page.goto(place);
    for (const name of names) {
      await page.getByRole("tab", { name }).click();
      for (const size of [LARGE, LAPTOP]) {
        await page.setViewportSize(size);
        await expect.poll(() => scrolling(page), `${name} at ${size.width} by ${size.height}`).toEqual([]);
      }
    }
  };
  await tabs("/#record/warbands/mad-megs-mob", ["Fighters", "Whole band", "UI kit", "Details"]);
  await page.getByRole("tab", { name: "Fighters" }).click();
  await page.setViewportSize(LOW);
  await expect.poll(() => scrolling(page)).toEqual(["foldable list"]);

  await page.goto("/#record/terrains/devils-fair");
  await expect.poll(() => scrolling(page)).toEqual(["foldable list"]);
  const addProp = page.getByRole("combobox", { name: "Add prop" });
  await expect(addProp).toBeInViewport(WHOLE);
  await addProp.selectOption({ label: "Barrel" });
  await expect(page.locator(".item-rows tbody tr").last()).toBeInViewport(WHOLE);
  await expect(addProp).toBeInViewport(WHOLE);
  await page.setViewportSize(LAPTOP);

  await page.goto("/#grid/ui-kits");
  await expect.poll(() => scrolling(page)).toEqual([]);
});

test("the models have a page each: people and the skeleton as they are before they are dressed, and hell's creatures, in full quality first, and in pixel art once that is chosen over it", async ({ page }) => {
  await page.goto("/");
  await expect((await openMenu(page, "Assets", "Models")).getByRole("button")).toHaveText(["Flayer demon", "Hellhound", "Human", "Skeleton"]);
  await openFromMenu(page, ["Assets", "Models"], "Human");
  await expect(stage(page).locator(".stage-labels span")).toHaveText(["Woman", "Man"], DRAWN);
  await openFromMenu(page, ["Assets", "Models"], "Skeleton");
  await expect(stage(page)).toHaveAttribute("data-figures", "1", DRAWN);
  await openFromMenu(page, ["Assets", "Models"], "Flayer demon");
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
  await expect(stage(page)).toHaveAttribute("data-version", "full");
  await expect(versionButton(page, "Full quality")).toHaveAttribute("aria-pressed", "true");
  const inFull = await triangles(page);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("creature-page.png", pageAlone(page));
  await versionButton(page, "Pixel 3").click();
  await expect(stage(page)).toHaveAttribute("data-version", "pixel-3", DRAWN);
  expect(await triangles(page)).toBeLessThan(inFull);
  await versionButton(page, "Pixel 2").click();
  await expect(stage(page)).toHaveAttribute("data-version", "pixel-2", DRAWN);
  await openFromMenu(page, ["Assets", "Models"], "Hellhound");
  await expect(stage(page)).toHaveAttribute("data-version", "full", DRAWN);
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
});

test("each lasting injury has a page with what it leaves on fighters, in full quality and in pixel art", async ({ page }) => {
  await page.goto("/");
  await expect((await openMenu(page, "Assets", "Lasting injuries")).getByRole("button")).toHaveText(["Lost an eye", "Mangled hand", "Smashed leg"]);
  await openFromMenu(page, ["Assets", "Lasting injuries"], "Smashed leg");
  await expect(stage(page).locator(".stage-labels span")).toHaveText(["Captain", "Camp follower", "Nailed skeleton"], DRAWN);
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
  await versionButton(page, "Pixel 3").click();
  await expect(stage(page)).toHaveAttribute("data-version", "pixel-3", DRAWN);
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
});

test("a weapon the figures hold is shown in a figure's hand, in both versions, and says that it isn't made here", async ({ page }) => {
  await page.goto("/");
  await openFromMenu(page, ["Assets", "Weapons and tools"], "Cleaver");
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
  await expect(page.locator(".version-tag")).toBeHidden();
  await expect(modelState(page)).toHaveCount(0);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("weapon-page.png", pageAlone(page));
  await versionButton(page, "Pixel 3").click();
  await expect(stage(page)).toHaveAttribute("data-version", "pixel-3", DRAWN);
  await expect(stage(page)).toHaveAttribute("data-state", "shown");
});

test("a prop is one entry with its full-quality model, whose page a link opens; one without says so", async ({ page }) => {
  await page.goto("/");
  await openFromMenu(page, ["Assets", "Props", "Furniture"], "Barrel");
  await expect(stage(page)).toHaveAttribute("data-figures", "2", DRAWN);
  await expect(page.locator(".version-tag")).toBeHidden();
  // The man beside it could move, but he only shows how large it is.
  await expect(page.getByRole("group", { name: "Moves" })).toBeHidden();
  const inFull = await triangles(page);
  await versionButton(page, "Pixel 3").click();
  await expect(stage(page)).toHaveAttribute("data-version", "pixel-3", DRAWN);
  expect(await triangles(page)).toBeLessThan(inFull);
  await versionButton(page, "Full quality").click();
  await page.locator(".made-elsewhere").getByRole("link").click();
  await expect(page.locator("[data-record='props/grim-barrel']")).toBeVisible();
  await expect(modelState(page)).toHaveAttribute("data-state", "current");
  await openFromMenu(page, ["Assets", "Props", "Buildings", "Not in full quality yet"], "Gallows");
  await expect(stage(page)).toHaveAttribute("data-figures", "2", DRAWN);
  await expect(page.locator(".version-tag")).toBeVisible();
});

test("a river's page shows its blood flowing, and as it is changed: gone once it is taken out, back once Discard is pressed", async ({ page }) => {
  await page.goto("/#record/props/blood-river");
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
  const inFull = await triangles(page);
  await expectMoving(page, RIVER);

  await page.getByText("How it is made").click();
  await page.getByText("Water, blood and pitch").click();
  await page.getByRole("button", { name: "Remove blood" }).click();
  await expect.poll(() => triangles(page), DRAWN).toBeLessThan(inFull);
  await page.getByRole("button", { name: "Discard" }).click();
  await expect.poll(() => triangles(page), DRAWN).toBe(inFull);
});

test("a river's page says what it begins with, which has a page of its own with its blood running out, and may be changed", async ({ page }) => {
  await page.goto("/#record/props/blood-river");
  await page.getByText("How it is made").click();
  const beginning = page.getByLabel("In a line, begins with");
  await expect(beginning.locator("option:checked")).toHaveText("Spring of boiling blood");
  await beginning.selectOption({ label: "Nothing else" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  expect(await savedContent("props/blood-river.json")).toMatchObject({ lineStart: null });

  await page.goto("/#record/props/blood-spring");
  await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
  await expectMoving(page, MOUTH);
});

test("a building of the camp stands at each of its levels, each named, with no switch where there is no pixel art", async ({ page }) => {
  await page.goto("/");
  await openFromMenu(page, ["Assets", "Camp", "Buildings"], "The Gaping Jaw");
  await expect(stage(page)).toHaveAttribute("data-figures", "4", DRAWN);
  await expect(page.locator(".stage-labels span")).toHaveText(["Level 1", "Level 2", "Level 3"]);
  await expect(page.locator(".version-switch")).toBeHidden();
  await expect(page.locator(".view input, .view select, .view textarea")).toHaveCount(0);
});

test("a sound is listened to on its page, silently here, and a weapon is given what it sounds like", async ({ page }) => {
  await page.goto(`${ADMIN_URL}#record/sounds/hit-blade`);
  const takes = page.locator(".sound-takes audio");
  await expect(takes.first()).toBeVisible();
  expect(await takes.count()).toBeGreaterThan(1);
  const played = await takes.first().evaluate(async (take: HTMLAudioElement) => {
    const over = new Promise((resolve) => take.addEventListener("ended", resolve));
    await take.play();
    await over;
    return { seconds: take.duration, muted: take.muted };
  });
  expect(played.seconds).toBeGreaterThan(0);
  expect(played.muted).toBe(true);

  await page.goto(`${ADMIN_URL}#record/equipment/ladle`);
  const sound = page.getByLabel("Sounds like");
  await expect(sound).toHaveValue("blunt");
  await sound.selectOption({ label: "Frying pan" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  await page.reload();
  await expect(sound).toHaveValue("pan");
  await page.getByRole("checkbox", { name: "Weapon" }).uncheck();
  await expect(sound, "only a weapon sounds like one").toHaveCount(0);
});

test("what was put away is in no menu, and still opens, is made and is saved at its address", async ({ page }) => {
  await page.goto("/#record/bodies/man");
  await expect(page.getByRole("heading", { level: 2 })).toBeVisible();
  const assets = await openMenu(page, "Assets");
  await expect(assets.locator('[data-branch="Models"]')).toBeVisible();
  await expect(assets.locator('[data-branch="Bodies"], [data-branch="Garments"], [data-branch="Fighter parts"], [data-branch="Figures"]')).toHaveCount(0);
  await page.getByLabel("Height", { exact: true }).fill("90");
  await page.getByRole("button", { name: "Generate 3D model", exact: true }).click();
  await expect(modelState(page)).toHaveAttribute("data-state", "current", DRAWN);
  await expect(stage(page)).toHaveAttribute("data-figures", "1", DRAWN);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  expect(await savedContent("bodies/man.json")).toMatchObject({ height: 90 });
  expect((await madeFrom("bodies"))["man"]).toMatchObject({ macros: { height: 0.9 } });
});

/** A row of choices shown as buttons, such as a figure's hats. */
const choices = (on: Page | Locator, row: string) => on.getByRole("group", { name: row, exact: true });
const choose = (on: Page | Locator, row: string, choice: string) => choices(on, row).getByRole("button", { name: choice, exact: true }).click();

test.describe("dressed figures", () => {
  // Every click dresses the figure again: drawn flat out on the CPU, its view would leave the clicks waiting.
  test.use({ framesPerSecond: 4 });

  test("a fighter type is dressed on its card by clicks, seen in 3D at once, and saved", async ({ page }) => {
    await page.goto("/#record/warbands/mad-megs-mob");
    const looks = await openLooks(await openFighter(page, "leader"));
    await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
    await expect(choices(looks, "Head").getByRole("button", { name: "Old", exact: true })).toHaveAttribute("aria-pressed", "true");
    // Every row of it at once is taller than the window.
    await page.setViewportSize({ width: 1280, height: 1400 });
    await looks.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    await expect(looks).toHaveScreenshot("fighter-looks.png", { ...TEXT_PAGE, ...DRAWN });

    const dressed = await triangles(page);
    await choose(looks, "Hat", "None");
    await choose(looks, "Apron", "None");
    await expect.poll(() => triangles(page), DRAWN).toBeLessThan(dressed);
    await choose(looks, "Hat", "Hood");
    await looks.getByLabel("Hat colour", { exact: true }).fill("#202428");
    await choose(looks, "Left hand", "Knife");
    await choose(looks, "Scar", "Through the eye");
    // A goat wears no hat: the row goes, and what it held stays for when a human head is back.
    await choose(looks, "Head", "Goat");
    await expect(choices(looks, "Hat")).toHaveCount(0);
    await expect(looks.getByLabel("Hat colour", { exact: true })).toHaveCount(0);
    await expect(choices(looks, "Scar").getByRole("button", { name: "Through the eye", exact: true })).toHaveAttribute("aria-pressed", "true");
    await choose(looks, "Head", "Skull");
    await expect(choices(looks, "Scar")).toHaveCount(0);
    await expect(choices(looks, "Hat").getByRole("button", { name: "Hood", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(choices(looks, "Legs")).toHaveCount(0);
    await choose(looks, "Clothes", "Tunic");
    await choose(looks, "Legs", "Skirt");
    await choose(looks, "Model", "Man");
    await looks.getByLabel("Weight", { exact: true }).fill("30");
    await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(unsaved(page)).toHaveText("All saved");
    const saved = await recruit("mad-megs-mob", "leader");
    expect(saved?.figure).toMatchObject({
      body: { build: "man", stoutness: 30 },
      head: { head: "head-skull", scar: "eye", hat: "hat-hood", hatColour: "#202428" },
      clothes: { main: "tunic", legs: "skirt", apron: "none" },
    });
    expect(saved?.equipment).toEqual(["frying-pan", "knife", "breastplate"]);
    expect(saved?.figure, "what is in the hands is kept once, as the weapons").not.toHaveProperty("hands");
  });

  test("a fighter type holds the weapons it has and wears the armour it has, whichever side of the page they are chosen on", async ({ page }) => {
    await page.goto("/#record/warbands/mad-megs-mob");
    const matriarch = await openFighter(page, "leader");
    const weapons = matriarch.locator(".ref-card header");
    const armour = matriarch.locator(".chip", { hasText: "Breastplate" });
    const [right, left, over] = [wornOver3d(page, "hands.right"), wornOver3d(page, "hands.left"), wornOver3d(page, "clothes.over")];
    await expect(viewer(page)).toHaveAttribute("data-state", "shown", DRAWN);
    await expect(weapons).toHaveText(["Frying panright hand×", "Cleaverleft hand×"]);
    await expect(right).toHaveText("Right handFrying pan");
    await expect(left).toHaveText("Left handCleaver");
    await expect(over).toHaveText("Over itBreastplate");
    const armoured = await triangles(page);

    // On the card, and the figure follows: the one weapon left is in the right hand.
    await matriarch.getByRole("button", { name: "Remove Frying pan" }).click();
    await expect(right).toHaveText("Right handCleaver");
    await expect(left).toHaveCount(0);
    await matriarch.getByLabel("Add to Weapons").selectOption({ label: "Knife" });
    await expect(left).toHaveText("Left handKnife");
    await matriarch.getByRole("button", { name: "Remove Breastplate" }).click();
    await expect(over).toHaveCount(0);
    await expect.poll(() => triangles(page), DRAWN).toBeLessThan(armoured);

    // On the figure, and the card follows: what takes both hands leaves no room for the other.
    await right.locator(".chosen-head").click();
    await choose(right, "Right hand", "Halberd");
    await expect(weapons).toHaveText(["Halberdboth hands×"]);
    await expect(left).toHaveCount(0);
    await matriarch.getByLabel("Add to Weapons").selectOption({ label: "Knife" });
    await expect(weapons).toHaveText(["Halberdboth hands×", "Knifenot in hand×"]);
    await expect(armour).toHaveCount(0);
    await page.getByTestId("chosen").getByRole("button", { name: "+ Add", exact: true }).click();
    await page.getByTestId("chosen").getByRole("button", { name: "Over it", exact: true }).click();
    await choose(over, "Over it", "Breastplate");
    await expect(armour).toBeVisible();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(unsaved(page)).toHaveText("All saved");
    expect((await recruit("mad-megs-mob", "leader"))?.equipment).toEqual(["halberd", "knife", "breastplate"]);

    // The same on the fighter type's own page, which the game opens.
    await page.goto("/#record/warbands/mad-megs-mob/recruits/leader");
    const itsWeapons = page.locator(".ref-card header");
    await expect(itsWeapons).toHaveText(["Halberdboth hands×", "Knifenot in hand×"]);
    await page.getByRole("button", { name: "Remove Halberd" }).click();
    await expect(right).toHaveText("Right handKnife");
    await right.locator(".chosen-head").click();
    await choose(right, "Right hand", "Mallet");
    await expect(itsWeapons).toHaveText(["Malletright hand×"]);
  });

  test("a fighter type is dressed on its 3D view, by its list and by clicks on what it wears, its card following, and all of it dropped or saved", async ({ page }) => {
    await page.goto("/#record/warbands/mad-megs-mob");
    await expect(viewer(page)).toHaveAttribute("data-state", "shown", DRAWN);
    const over = page.getByTestId("chosen");
    const line = (place: string) => over.locator(`[data-place="${place}"]`);
    const turn = (place: string) => line(place).locator(".chosen-head").click();
    const opened = over.locator('[data-place]:has([aria-expanded="true"])');
    await expect(line("head.hat")).toHaveText("HatKettle hat");
    await turn("body.build");
    await page.mouse.move(0, 0);
    await expect(over).toHaveScreenshot("chosen-over-3d.png", { ...TEXT_PAGE, ...DRAWN, stylePath: NO_CANVAS });

    const looks = await openLooks(await openFighter(page, "leader"));
    const dressed = await triangles(page);
    await turn("head.hat");
    await choose(line("head.hat"), "Hat", "Hood");
    await line("head.hat").getByLabel("Hat colour", { exact: true }).fill("#202428");
    await expect.poll(() => triangles(page), DRAWN).not.toBe(dressed);
    await expect(choices(looks, "Hat").getByRole("button", { name: "Hood", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(looks.getByLabel("Hat colour", { exact: true })).toHaveValue("#202428");
    await choose(looks, "Left hand", "Knife");
    await expect(line("hands.left")).toContainText("Knife");
    await choose(looks, "Apron", "None");
    await expect(line("clothes.apron")).toHaveCount(0);

    // A click on the figure itself opens what was clicked; a drag only turns it.
    const box = (await viewer(page).locator("canvas").boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.click(x, y);
    await expect(opened).toHaveCount(1);
    await expect(opened).toHaveAttribute("data-place", /^clothes\./);
    await opened.locator(".chosen-head").click();
    await expect(opened).toHaveCount(0);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y, { steps: 3 });
    await page.mouse.up();
    await expect(opened).toHaveCount(0);

    await page.getByRole("button", { name: "Discard", exact: true }).click();
    await expect(line("head.hat")).toContainText("Kettle hat");
    await expect(line("clothes.apron")).toHaveCount(1);
    await over.getByRole("button", { name: "+ Add", exact: true }).click();
    await over.getByRole("button", { name: "Scar", exact: true }).click();
    await choose(line("head.scar"), "Scar", "Through the eye");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(unsaved(page)).toHaveText("All saved");
    expect((await recruit("mad-megs-mob", "leader"))?.figure).toMatchObject({ head: { hat: "hat-kettle", scar: "eye" }, clothes: { apron: "apron" } });
  });

  test("a villager has a page: what they say to the player, and how they are dressed, on their 3D view too", async ({ page }) => {
    await page.goto("/");
    await (await openMenu(page, "Warbands", "Villagers")).getByRole("button", { name: "Gillis Verhulst Undertaker" }).click();
    await expect(viewer(page)).toHaveAttribute("data-state", "shown", DRAWN);
    const hat = page.getByTestId("chosen").locator('[data-place="head.hat"]');
    await expect(hat).toHaveText("HatHood");
    await hat.locator(".chosen-head").click();
    await choose(hat, "Hat", "Kettle hat");
    await page.getByLabel("What they do").fill("Digs");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(unsaved(page)).toHaveText("All saved");
    expect(await savedContent("villagers/undertaker.json")).toMatchObject({ trade: "Undertaker", work: "Digs", figure: { head: { hat: "hat-kettle" }, hands: { right: "spade" } } });
  });

  test("a fighter type is dressed in pixel art too, where its model is made again to show it as it is now", async ({ page }) => {
    await page.goto("/#record/warbands/mad-megs-mob");
    await expect(viewer(page)).toHaveAttribute("data-state", "shown", DRAWN);
    await versionButton(page, "Pixel 3").first().click();
    await expect(viewer(page)).toHaveAttribute("data-version", "pixel-3", DRAWN);
    await expect(viewer(page)).toHaveAttribute("data-state", "shown", DRAWN);
    const work = viewer(page).getByRole("status");
    // The game's own model shows it as it is, so none is made.
    await expect(work).toBeHidden();
    const line = (place: string) => page.getByTestId("chosen").locator(`[data-place="${place}"]`);

    // The one mesh it is drawn as says which of it is what.
    const box = (await viewer(page).locator("canvas").boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const opened = page.getByTestId("chosen").locator('[data-place]:has([aria-expanded="true"])');
    await expect(opened).toHaveAttribute("data-place", /^clothes\./);
    await opened.locator(".chosen-head").click();

    const made = page.waitForResponse((response) => /\/pixel-drafts\/\w+$/.test(response.url()) && response.request().method() === "GET", DRAWN);
    await line("head.hat").locator(".chosen-head").click();
    await choose(line("head.hat"), "Hat", "Hood");
    await expect(line("head.hat")).toContainText("Hood");
    expect((await made).ok()).toBe(true);
    await expect(work).toBeHidden(DRAWN);
    await expect(viewer(page)).toHaveAttribute("data-state", "shown", DRAWN);
    await expect(viewer(page)).toHaveAttribute("data-version", "pixel-3");
    // It has no place in the editor, so it isn't among the jobs.
    await expect(page.getByTestId("jobs")).toBeHidden();

    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(unsaved(page)).toHaveText("All saved");
    expect((await recruit("mad-megs-mob", "leader"))?.figure).toMatchObject({ head: { hat: "hat-hood" } });
  });

  test("a new fighter type is picked from pictures of the models there are, a creature too, which has nothing to put on", async ({ page }) => {
    await page.goto("/#record/warbands/mad-megs-mob");
    await expect(viewer(page)).toHaveAttribute("data-state", "shown", DRAWN);
    await page.getByRole("button", { name: "+ Add fighter type" }).click();
    const models = page.getByRole("group", { name: "What the new fighter type is" });
    await expect(models.getByRole("button")).toHaveText(["Woman", "Man", "Skeleton", "Flayer demon", "Hellhound"]);
    await expect(models.locator("img")).toHaveCount(5, DRAWN);
    await expect(models).toBeInViewport(WHOLE);
    await page.mouse.move(0, 0);
    await expect(models).toHaveScreenshot("fighter-models.png", { ...TEXT_PAGE, ...DRAWN, mask: [models.locator("img")] });
    await models.getByRole("button", { name: "Hellhound", exact: true }).click();
    await expect(viewer(page).locator(".stage-labels span")).toHaveText("Hellhound", DRAWN);
    await expect(page.getByTestId("chosen").locator("[data-place]")).toHaveText(["ModelHellhound"]);
    await expect(page.getByTestId("chosen").getByRole("button", { name: "+ Add", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(unsaved(page)).toHaveText("All saved");
    expect((await recruit("mad-megs-mob", "hellhound"))?.figure).toMatchObject({ body: { build: "hellhound" } });
  });

  test("a fighter type is copied under a new name, looks and all, and changed and saved without changing the original", async ({ page }) => {
    const rioter = (await recruit("mad-megs-mob", "rioter"))!;
    const before = (await warband("mad-megs-mob")).recruits.length;
    await page.goto("/#record/warbands/mad-megs-mob");
    const original = await openFighter(page, "rioter");
    await openLooks(original);
    await original.getByRole("button", { name: "Copy Rioter" }).click();
    const name = original.getByLabel("Name of the new copy of Rioter");
    await expect(name).toBeFocused();
    await expect(name).toHaveValue("Rioter 2");
    await page.mouse.move(0, 0);
    await expect(original.locator(":scope > header")).toHaveScreenshot("copy-fighter-type.png", TEXT_PAGE);
    await name.fill("Poacher");
    await page.keyboard.press("Enter");
    // The copy stands right under the original, open and shown in 3D, ready to be changed, its line in sight and not behind the list's title.
    await expect(page.locator(".item")).toHaveCount(before + 1);
    await expect(page.locator('[data-item="rioter"] + [data-item="poacher"]')).toHaveAttribute("open");
    await expect(viewer(page).locator(".stage-labels span")).toHaveText("Poacher", DRAWN);
    const copy = fighterCard(page, "poacher");
    await expect(copy.locator(":scope > summary")).toBeInViewport(WHOLE);
    const edges = await page.locator("details.list", { has: copy }).locator(":scope > summary").evaluate((title) => ({ title: title.getBoundingClientRect().bottom, copy: document.querySelector('[data-item="poacher"]')!.getBoundingClientRect().top }));
    expect(edges.copy).toBeGreaterThanOrEqual(edges.title);
    await copy.getByLabel("Toughness").fill("5");
    await choose(copy.locator("[data-group=figure]"), "Hat", "None");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(unsaved(page)).toHaveText("All saved");

    expect(await recruit("mad-megs-mob", "rioter")).toEqual(rioter);
    const saved = (await recruit("mad-megs-mob", "poacher"))!;
    expect(saved).toMatchObject({ name: "Poacher", cost: rioter.cost, stats: { ...rioter.stats, toughness: 5 }, equipment: rioter.equipment });
    const { id: _, head, ...rest } = rioter.figure as { readonly id: string; readonly head: object };
    expect(saved.figure).toMatchObject({ ...rest, id: "poacher", head: { ...head, hat: "none" } });
  });

  test("a skeleton, put away until foes are composed somewhere, is dressed as people are, or goes bare as only it may, and says so when it turns into one of them", async ({ page }) => {
    await page.goto("/#record/figures/nailed-skeleton");
    await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot("skeleton-page.png", pageAlone(page));
    await expect(page.getByLabel("Bone colour", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Weight", { exact: true })).toHaveCount(0);
    await expect(choices(page, "Hair")).toHaveCount(0);

    await choose(page, "Clothes", "Bare bones");
    await expect(choices(page, "Belt")).toHaveCount(0);
    await choose(page, "Between the ribs", "Nothing");
    await choose(page, "Clothes", "Tunic");
    await expect(choices(page, "Between the ribs")).toHaveCount(0);
    await choose(page, "Legs", "Trousers");
    await choose(page, "Over it", "Breastplate");
    await choose(page, "Feet", "Boots");
    await choose(page, "Head", "Skull");
    await choose(page, "Hat", "Kettle hat");
    await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);

    // Somebody with flesh can't have a nailed skull or go bare: what they wear instead shows as chosen, and turning back finds the bones as they were.
    await choose(page, "Clothes", "Rags");
    await choose(page, "Model", "Woman");
    await expect(choices(page, "Clothes").getByRole("button", { name: "Rags", exact: true })).toHaveCount(0);
    await expect(choices(page, "Clothes").getByRole("button", { name: "Dress", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Skin colour", { exact: true })).toBeVisible();
    await choose(page, "Model", "Skeleton");
    await expect(choices(page, "Clothes").getByRole("button", { name: "Rags", exact: true })).toHaveAttribute("aria-pressed", "true");
    await versionButton(page, "Pixel 3").click();
    await expect(stage(page)).toHaveAttribute("data-version", "pixel-3", DRAWN);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(unsaved(page)).toHaveText("All saved");
    expect(await savedContent("figures/nailed-skeleton.json")).toMatchObject({
      body: { build: "skeleton" },
      head: { head: "head-skull", hat: "hat-kettle" },
      clothes: { main: "rags", over: "breastplate", feet: "boots", ribs: "none" },
    });
  });

  test("a fighter type is shown making each move that fits what it holds, at a click", async ({ page }) => {
    await page.goto("/#record/warbands/landsknechts");
    await openLooks(await openFighter(page, "arquebusier"));
    await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
    const moves = choices(page, "Moves").getByRole("button");
    await expect(choices(page, "Moves").getByRole("button", { name: "Idle", exact: true })).toHaveAttribute("aria-pressed", "true");
    for (const move of await moves.all()) {
      await move.click();
      await expect(move).toHaveAttribute("aria-pressed", "true");
      await expect(choices(page, "Moves").locator('[aria-pressed="true"]')).toHaveCount(1);
    }
    await choose(page, "Moves", "Reload");
    // A knife isn't loaded, so the figure stands idle again, with a knife's moves.
    await choose(page, "Right hand", "Knife");
    await expect(choices(page, "Moves").getByRole("button", { name: "Reload", exact: true })).toHaveCount(0, DRAWN);
    await expect(choices(page, "Moves").locator('[aria-pressed="true"]')).toHaveText(["Idle"]);
    await choose(page, "Moves", "Attack");
    await choose(page, "Right hand", "Halberd");
    await expect(choices(page, "Moves").getByRole("button", { name: "Carry", exact: true })).toBeVisible(DRAWN);
    await expect(choices(page, "Moves").locator('[aria-pressed="true"]')).toHaveText(["Attack"]);
  });

  for (const build of ["Woman", "Man", "Skeleton"]) {
    test(`every piece of the wardrobe goes on a new fighter type at a click: ${build}`, async ({ page }) => {
      await page.goto("/#record/warbands/mad-megs-mob");
      const looks = await openLooks(await addFighter(page, build));
      await choose(looks, "Clothes", "Tunic");
      const rows = await looks.locator(".choices").evaluateAll((all) => all.map((row) => ({ name: row.getAttribute("aria-label") ?? "", choices: [...row.querySelectorAll("button")].map((button) => button.textContent ?? "") })));
      for (const row of rows.filter(({ name }) => !["Model", "Clothes"].includes(name))) {
        // Backwards, so each row ends at its first choice, which takes nothing away from the rows after it.
        for (const choice of row.choices.toReversed()) {
          await choose(looks, row.name, choice);
          await expect(choices(looks, row.name).getByRole("button", { name: choice, exact: true })).toHaveAttribute("aria-pressed", "true");
        }
      }
      await expect(stage(page)).toHaveAttribute("data-state", "shown", DRAWN);
    });
  }
});

test("a new prop is given its shape and size, its model generated and shown beside a man, and saved", async ({ page }) => {
  await page.goto("/");
  await addRecord(page, ["Assets", "Props"], "prop", "Signpost");
  await expect(modelState(page)).toHaveAttribute("data-state", "cannot");
  await page.getByRole("combobox", { name: "Shape", exact: true }).selectOption({ label: "Lamp post" });
  await page.getByLabel("Width", { exact: true }).fill("1.25");
  await page.getByLabel("Height", { exact: true }).fill("4");
  await page.getByRole("button", { name: "Generate 3D model", exact: true }).click();
  await expect(modelState(page)).toHaveAttribute("data-state", "current", DRAWN);
  await expect(stage(page)).toHaveAttribute("data-figures", "2", DRAWN);
  await page.mouse.move(0, 0);
  await expect(jobsListed(page)).toHaveCount(1);
  await expect(page).toHaveScreenshot("prop-page.png", pageAlone(page));
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  const size = { width: 1.25, depth: 1, height: 4 };
  expect(await savedContent("props/signpost.json")).toMatchObject({ id: "signpost", shape: "lamp_post", size });
  expect((await madeFrom("props"))["signpost"]).toEqual({ shape: "lamp_post", size });
});

test("a warband's concept art comes first: uploaded, or drawn from its prompt and one picked, its colours taken from it, and saved", async ({ page }) => {
  await page.goto("/#record/warbands/landsknechts");
  await expect(cover(page)).toContainText("No concept art yet");
  await uploadConceptArt(page, CONCEPT_ART);
  await expect(coverPicture(page)).toBeVisible();
  await expect.poll(() => colours(page)).toHaveLength(8);
  const uploaded = await colours(page);
  await expect(page.getByLabel("Prompt", { exact: true })).toBeHidden();
  await changeConceptArt(page);
  await expect(page.getByRole("button", { name: "Make concept art" })).toBeDisabled();
  await page.getByLabel("Prompt", { exact: true }).fill("A landsknecht company in slashed doublets, in a lineup");
  await page.getByRole("button", { name: "Make concept art" }).click();
  await expect(page.locator(".draft img")).toHaveCount(4, DRAWN);
  await page.getByRole("button", { name: "Use draft 2" }).click();
  await expect(coverPicture(page)).toHaveAttribute("src", /warbands\/landsknechts\//);
  await expect.poll(() => colours(page), DRAWN).not.toEqual(uploaded);
  await page.getByRole("heading", { name: "Landsknecht company", level: 2 }).scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("warband-concept-art.png", { ...pageAlone(page), mask: [stage(page), coverPicture(page), page.locator(".draft img")] });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(unsaved(page)).toHaveText("All saved");
  const saved = (await savedContent("warbands/landsknechts.json")) as { conceptArt: string; palette: string[]; prompt: string };
  expect(saved.conceptArt).toMatch(/^warbands\/landsknechts\//);
  expect(saved.palette).toEqual(await colours(page));
  expect(saved.prompt).toContain("landsknecht");
});

test("a warband's page shows its UI kit: Generate makes what is missing from what the kit is said to be made of, and saying something else only marks the pieces out of date", async ({ page }) => {
  await page.goto("/#record/warbands/landsknechts");
  const kit = page.locator("[data-grid-row='ui-kits/landsknechts']");
  await expect(kit).toBeHidden();
  await turnTo(page, "UI kit");
  await expect(kit).toBeVisible();
  await expect(kit).toContainText("Say what it is made of first");
  const pieces = await kit.locator("[data-cell]").count();
  expect(pieces).toBeGreaterThan(1);
  await expect(kit.locator("[data-state='cannot']")).toHaveCount(pieces);
  const madeOf = page.locator("summary", { hasText: "What it is made of" });
  await madeOf.click();
  for (const [part, words] of [["Cards and notes", "A blank sheet of drum skin"], ["Buttons", "A blank strip of slashed wool"], ["Round seals", "A round brass coin, worn blank"], ["Mouse cursor", "A worn brass blade"]] as const) await page.getByLabel(part, { exact: true }).fill(words);
  await madeOf.click();
  await expect(kit.locator("[data-state='missing']")).toHaveCount(pieces);
  await kit.getByRole("button", { name: "Generate what UI kit is missing" }).click();
  await expect(kit.locator("[data-state='ready']")).toHaveCount(pieces, { timeout: DRAWN.timeout * pieces });
  await expect(kit.getByRole("button", { name: "Generate what UI kit is missing" })).toHaveCount(0);
  await expect(kit.locator("[data-cell] img")).toHaveCount(pieces);
  await kit.getByRole("button", { name: "Open Button that leads on", exact: true }).click();
  await expect(kit.getByTestId("cell-details").locator("figcaption").first()).toHaveText("Result");
  await expect(kit.getByTestId("cell-details").locator("figcaption").nth(1)).toBeVisible();
  await page.mouse.move(0, 0);
  await page.locator("main.main").evaluate((main) => main.scrollTo({ top: 0, behavior: "instant" }));
  await expect(page).toHaveScreenshot("warband-ui-kit.png", { ...pageAlone(page), stylePath: UI_KIT_PAGE_LAYOUT, mask: [stage(page), page.locator("main.main img")] });
  await madeOf.click();
  await page.getByLabel("Mood of all of them", { exact: true }).fill("Loud and proud");
  await expect(kit.locator("[data-state='outdated']")).toHaveCount(pieces);
  await expect(kit.locator("[data-cell] img")).toHaveCount(pieces);
});

test("a UI kit piece that isn't right gets a note and four more tries, the one picked is put in use, and the whole kit is made again with a note", async ({ page }) => {
  await page.goto("/#record/warbands/mad-megs-mob");
  const kit = page.locator("[data-grid-row='ui-kits/mad-megs-mob']");
  await turnTo(page, "UI kit");
  const pieces = await kit.locator("[data-cell]").count();
  await expect(kit.locator("[data-state='ready']")).toHaveCount(pieces);
  await kit.getByRole("button", { name: "Button that leads on is not right", exact: true }).click();
  const details = kit.getByTestId("cell-details");
  await details.getByLabel("What isn't right about Mad Meg's mob · Button that leads on").fill("rusty iron, fewer ornaments");
  await details.getByRole("button", { name: "Make 4 more of Mad Meg's mob · Button that leads on" }).click();
  const versions = details.locator("[data-version]");
  await expect(versions).toHaveCount(5, { timeout: DRAWN.timeout * 4 });
  await expect(details.locator("[data-version='1']")).toHaveClass(/in-use/);
  await expect(details.locator("[data-version='5'] .version-note")).toHaveText("rusty iron, fewer ornaments");
  await details.getByRole("button", { name: "Use version 3 of Mad Meg's mob · Button that leads on" }).click();
  await expect(details.locator("[data-version='3']")).toHaveClass(/in-use/);
  await expect(details.locator("[data-version='1']")).not.toHaveClass(/in-use/);
  await expect(kit.locator("[data-cell='mad-megs-mob/button-onward']")).toHaveAttribute("data-state", "ready");
  expect((await kitMadeFrom("mad-megs-mob"))["button-onward"]).toMatchObject({ steer: { note: "rusty iron, fewer ornaments", variation: 3 } });
  await page.mouse.move(0, 0);
  await details.scrollIntoViewIfNeeded();
  await expect(page).toHaveScreenshot("ui-kit-not-right.png", { ...pageAlone(page), stylePath: UI_KIT_PAGE_LAYOUT, mask: [stage(page), page.locator("main.main img")] });

  await kit.locator(".row-not-right > summary").click();
  await kit.getByLabel("What isn't right about all of UI kit").fill("darker wood");
  await kit.getByRole("button", { name: "Make all of UI kit again with the note" }).click();
  await expect(kit.locator("[data-cell] .cell-line", { hasText: "Made." })).toHaveCount(pieces, { timeout: DRAWN.timeout * pieces });
  await expect(kit.locator("[data-state='ready']")).toHaveCount(pieces);
  const made = await kitMadeFrom("mad-megs-mob");
  for (const piece of Object.values(made)) expect(piece).toMatchObject({ steer: { note: "darker wood", variation: 0 } });
});

test("a warband's page says where its band gathers in camp", async ({ page }) => {
  await page.goto("/#record/warbands/landsknechts");
  await turnTo(page, "Details");
  const place = page.getByRole("combobox", { name: /^Gathers/ });
  await expect(place).toHaveValue("tavern");
  await place.selectOption({ label: "In the street" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => savedContent("warbands/landsknechts.json")).toMatchObject({ gathersAt: "street" });
});

test("a UI component's page shows only its name and its sketch without any warband's style", async ({ page }) => {
  await page.goto("/#record/ui-components/button-onward");
  await expect(page.getByRole("heading", { name: "Button that leads on", level: 2 })).toBeVisible();
  const components = await openMenu(page, "Assets", "UI components");
  await expect(components.getByRole("button", { name: "Button that leads on", exact: true })).toBeVisible();
  await expect(components.getByRole("button", { name: /^New/ })).toHaveCount(0);
  await expect(page.getByTestId("component-sketch").locator("canvas")).toBeVisible();
  await expect(page.locator(".view input, .view select, .view textarea")).toHaveCount(0);
  await expect(page.getByTestId("advanced")).toHaveCount(0);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("ui-component-page.png", pageAlone(page));
});

test("a garment's page shows what it is, with its sewing pattern's numbers folded under Advanced", async ({ page }) => {
  await page.goto("/#record/garments/kirtle");
  await expect(page.getByRole("heading", { name: "Kirtle", level: 2 })).toBeVisible();
  await expect(page.getByLabel("What it is")).toHaveValue(/kirtle/);
  const advanced = page.getByTestId("advanced");
  await expect(advanced.getByLabel(/^Hem width/)).toBeHidden();
  await advanced.locator("summary").click();
  await expect(advanced.getByLabel(/^Hem width/)).toHaveValue("1.7");
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("garment-page.png", pageAlone(page));
});

test("the fighters' grid makes a fighter type of a warband from its art, showing each step, and can't yet for a warband with no concept art", async ({ page }) => {
  await page.goto("/#grid/fighters");
  await expect(page.getByRole("heading", { name: "Fighters", level: 2 })).toBeVisible();
  await expect(page.locator('[data-cell="landsknechts/captain"]')).toHaveAttribute("data-state", "cannot");
  await expect(page.getByRole("button", { name: "Generate Landsknecht company Captain", exact: true })).toHaveCount(0);
  await expect(page.locator('[data-cell="mad-megs-mob/captain"]')).toHaveCount(0);
  const rioter = page.locator('[data-cell="mad-megs-mob/rioter"]');
  await expect(rioter).toHaveAttribute("data-state", "missing");
  await page.getByRole("button", { name: "Generate Mad Meg's mob Rioter", exact: true }).click();
  await expect(rioter).toHaveAttribute("data-state", "ready", DRAWN);
  await expect(rioter.locator("img")).toBeVisible();
  await page.getByRole("button", { name: "Open Mad Meg's mob Rioter", exact: true }).click();
  await expect(page.getByTestId("cell-details").locator("figcaption")).toHaveText(["Result", "1-concept", "2-views", "3-model", "4-clean", "5-rig"]);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("fighters-grid.png", TEXT_PAGE);
  const details = page.getByTestId("cell-details");
  await expect(details.locator("input.note")).toHaveCount(1);
  await details.getByRole("button", { name: "Make 4 more of Mad Meg's mob · Rioter" }).click();
  await expect(details.locator("[data-version]")).toHaveCount(5, { timeout: DRAWN.timeout * 4 });
  await details.getByRole("button", { name: "Use version 2 of Mad Meg's mob · Rioter" }).click();
  await expect(details.locator("[data-version='2']")).toHaveClass(/in-use/);
  await expect(rioter).toHaveAttribute("data-state", "ready");
  await page.getByRole("button", { name: /^Can't yet/ }).click();
  await expect(page.locator("[data-cell]:not([data-state='cannot'])")).toHaveCount(0);
  await expect(page.locator('[data-cell="landsknechts/captain"]')).toBeVisible();
  await page.getByRole("button", { name: /^Missing/ }).click();
  await expect(page.locator("[data-cell]:not([data-state='missing'])")).toHaveCount(0);
  await expect(page.locator('[data-cell="landsknechts/captain"]')).toHaveCount(0);
  await expect(page.locator(".grid-row", { hasText: "Landsknecht company" })).toHaveCount(0);
  await page.getByRole("button", { name: /^All/ }).click();
  await expect(rioter).toBeVisible();
  await expect(page.locator('[data-cell="landsknechts/captain"]')).toBeVisible();
});

test("a warband's page shows one fighter type big in 3D, another at a click on its magnifying glass or its line, in both versions", async ({ page }) => {
  await page.goto("/#record/warbands/mad-megs-mob");
  await expect(viewer(page)).toHaveAttribute("data-figures", "1", DRAWN);
  const name = viewer(page).locator(".stage-labels span");
  await expect(name).toHaveText("Matriarch");
  const glasses = page.getByRole("button", { name: /^Preview / });
  const pressed = page.locator("button[aria-label^='Preview '][aria-pressed='true']");
  await expect(glasses).toHaveCount((await warband("mad-megs-mob")).recruits.length);
  await expect(pressed).toHaveAccessibleName("Preview Matriarch");
  await page.getByRole("button", { name: "Preview Brute" }).click();
  await expect(name).toHaveText("Brute", DRAWN);
  await expect(pressed).toHaveAccessibleName("Preview Brute");
  await expect(page.locator('[data-item="brute"]')).not.toHaveAttribute("open");
  await openFighter(page, "rioter");
  await expect(name).toHaveText("Rioter", DRAWN);
  await expect(pressed).toHaveAccessibleName("Preview Rioter");
  const canvas = viewer(page).locator("canvas");
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 4, box.y + box.height / 3, { steps: 5 });
  await page.mouse.up();
  await viewer(page).getByRole("button", { name: "Reset view" }).click();
  await versionButton(page, "Pixel 3").click();
  await expect(viewer(page)).toHaveAttribute("data-version", "pixel-3", DRAWN);
  await expect(name).toHaveText("Rioter");
  await versionButton(page, "Full quality").click();
  await expect(viewer(page)).toHaveAttribute("data-version", "full", DRAWN);
  await page.getByRole("heading", { name: "Mad Meg's mob", level: 2 }).scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("warband-fighter-in-3d.png", { ...pageAlone(page), mask: [stage(page), coverPicture(page)] });
});
