import type { Page } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "../fixtures.ts";
import { chooseMission, scene, setOut } from "../campPage.ts";
import { WHOLE } from "../inSight.ts";
import { startGame } from "../newGame.ts";
import { LOCAL_GAME_URLS, startLocalGame } from "./localGame.ts";
import type { LocalGame } from "./localGame.ts";

/** How long one test may take: the server starts anew, and the editor's 3D view is drawn on the CPU. */
const TIMEOUT_MS = 120_000;
/** How long what is drawn on the CPU may take to show. */
const DRAWN = { timeout: 30_000 };
/** The camp in 3D takes longer. */
const CAMP_DRAWN = { timeout: 90_000 };
/** A laptop's window, and a low one. */
const WINDOWS = [{ width: 1536, height: 730 }, { width: 1366, height: 633 }];

let game: LocalGame;

test.use({ baseURL: LOCAL_GAME_URLS.editor });
test.describe.configure({ mode: "default", timeout: TIMEOUT_MS });
test.beforeAll(async () => {
  test.setTimeout(TIMEOUT_MS);
  game = await startLocalGame(LOCAL_GAME_URLS.editor);
});
test.afterAll(() => game.stop());

const saved = async (file: string) => JSON.parse(await readFile(join(game.folder, file), "utf8")) as Record<string, unknown>;
const rioter = async () => ((await saved("src/themes/lootingHell/content/warbands/mad-megs-mob.json"))["recruits"] as { id: string; name: string; stats: { wounds: number }; figure: { head: { hat: string } } }[]).find(({ id }) => id === "rioter")!;
/** The card of the fighter picked in the camp. */
const chosen = (page: Page) => page.getByRole("complementary", { name: "Chosen" });
/** The editor over the camp. */
const editor = (page: Page) => page.getByRole("dialog", { name: /^Edit / });
const inEditor = (page: Page) => page.frameLocator('iframe[title^="Edit "]');

/** Starts a game, picks its first Rioter in the camp and opens the editor on their type. */
async function editRioter(page: Page): Promise<string> {
  const id = await startGame(page);
  await expect(scene(page)).toHaveAttribute("data-state", "ready", CAMP_DRAWN);
  await scene(page).getByRole("button", { name: /, Rioter$/ }).first().click();
  await chosen(page).getByRole("button", { name: "Edit Rioter" }).click();
  await expect(inEditor(page).getByRole("heading", { name: "Rioter" })).toBeVisible(DRAWN);
  return id;
}

test("the game run on one's own computer opens on its title screen, which says its release too", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("menuitem", { name: /Campaign/ })).toBeVisible(DRAWN);
  await expect(page.getByText(/^v\d+\.\d+\.\d+ · /)).toBeVisible();
});

test("the editor over the camp fits its window, and is closed with nothing changed", async ({ page }) => {
  await editRioter(page);
  const stage = inEditor(page).locator(".stage").first();
  await expect(stage).toHaveAttribute("data-state", "shown", DRAWN);
  // Its words are the editor's own, drawn a little differently by each build of the browser.
  await expect(page).toHaveScreenshot("editor-over-the-camp.png", { threshold: 0.6, mask: [stage], ...DRAWN });
  for (const size of WINDOWS) {
    await page.setViewportSize(size);
    await expect(stage).toBeInViewport(WHOLE);
    expect(await inEditor(page).locator("main").evaluate((main) => main.scrollHeight - main.clientHeight), `at ${size.width} by ${size.height}`).toBe(0);
  }
  await inEditor(page).getByRole("button", { name: "Close" }).click();
  await expect(editor(page)).toHaveCount(0);
  await chosen(page).getByRole("button", { name: "Edit Rioter" }).click();
  await inEditor(page).getByLabel("Wounds").fill("30");
  // What isn't saved is never lost to a key.
  await page.keyboard.press("Escape");
  await inEditor(page).getByRole("heading", { name: "Rioter" }).press("Escape");
  await expect(inEditor(page).getByLabel("Wounds")).toHaveValue("30");
  await inEditor(page).getByRole("button", { name: "Cancel" }).click();
  await expect(editor(page)).toHaveCount(0);
  expect((await rioter()).stats.wounds).not.toBe(30);
  await expect(chosen(page).getByRole("button", { name: "Edit Rioter" })).toBeFocused();
});

test("a fighter type changed over the camp shows there once saved, with a model of its own, in the same game", async ({ page }) => {
  const id = await editRioter(page);
  const picture = chosen(page).locator(".fighter-card-figure img");
  const before = await picture.getAttribute("src");
  const editing = inEditor(page);
  await editing.locator('[data-place="head.hat"] .chosen-head').click();
  await editing.getByRole("button", { name: "Kettle hat" }).click();
  await editing.getByRole("button", { name: "Rename" }).click();
  await editing.getByLabel("Name").fill("Firebrand");
  await editing.getByRole("button", { name: "Save", exact: true }).click();
  await expect(editor(page)).toHaveCount(0, DRAWN);

  await expect(chosen(page).getByRole("button", { name: "Edit Firebrand" })).toBeVisible(DRAWN);
  expect(new URL(page.url()).searchParams.get("game")).toBe(id);
  expect(await rioter()).toMatchObject({ name: "Firebrand", figure: { head: { hat: "hat-kettle" } } });
  await expect(picture).toBeVisible(DRAWN);
  expect(await picture.getAttribute("src")).not.toBe(before);
  // Its models are the ones just made: the stand-in for Blender gives it another fighter's.
  const [made, brute] = await Promise.all(["rioter", "brute"].map((figure) => readFile(join(game.folder, `public/models/trial/dressed/smooth/${figure}.glb`))));
  expect(made?.equals(brute!)).toBe(true);
});

test("the editor beside the game shows a battlefield with its textures", async ({ page }) => {
  // The game's own files, asked for by a page that isn't at the site's root.
  const texture = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith("-albedo.png"));
  await page.goto("/admin/#record/terrains/street");
  await expect(page.locator(".stage.battlefield")).toHaveAttribute("data-state", "shown", CAMP_DRAWN);
  expect((await texture).ok()).toBe(true);
});

test("a mission starts in a game left open while a pull changed its code", async ({ page }) => {
  await startGame(page);
  await expect(scene(page)).toHaveAttribute("data-state", "ready", CAMP_DRAWN);
  await page.waitForLoadState("networkidle");
  const path = "src/tacticsOverlay.ts";
  const file = join(game.folder, path);
  const before = await readFile(file, "utf8");
  const otherVersion = "code of another version";
  await writeFile(file, `throw new Error("${otherVersion}");`);
  try {
    // Until the server has seen the change, the page would get the old code from it either way.
    await expect.poll(async () => (await page.request.get(`/${path}`)).text()).toContain(otherVersion);
    await chooseMission(page);
    await setOut(page).click();
    await expect(page.getByTestId("hex-battle")).toBeVisible(DRAWN);
  } finally {
    await writeFile(file, before);
  }
});
