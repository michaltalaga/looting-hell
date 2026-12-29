import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures.ts";
import { layoutOnly } from "../screenshots.ts";
import { ADMIN_URL } from "./adminContent.ts";

/** Fights by the game's own rules are played in this test, few enough for a slow machine. */
const FEW = "/balance.html?fights=16&campaigns=2&missions=2";
const PLAYED = { timeout: 90_000 };
/** A laptop's window, and a low one. */
const WINDOWS = [{ width: 1366, height: 633 }, { width: 1536, height: 730 }];

test.use({ baseURL: ADMIN_URL });
test.setTimeout(240_000);

const status = (page: Page) => page.locator(".run-status");
const overflow = (page: Page) => page.evaluate(() => Math.max(document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth, 0));

test("the editor leads to the balance page, which plays campaigns by the game's rules, then again with a price changed", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Balance" })).toHaveAttribute("href", "balance.html");
  await page.goto(FEW);
  await page.getByRole("button", { name: "Play campaigns" }).click();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await expect(status(page)).toHaveText("2 campaigns of 2 missions each", PLAYED);
  await expect(page.getByRole("region", { name: "Bands that go broke" })).toContainText("%");
  await page.getByRole("img", { name: /^Gold on coming home/ }).hover();
  await expect(page.getByText(/^After \d missions?:/)).toBeVisible();
  for (const size of WINDOWS) {
    await page.setViewportSize(size);
    for (const tab of ["Missions", "Where the gold goes", "In numbers", "Gold"]) {
      await page.getByRole("tab", { name: tab, exact: true }).click();
      expect(await overflow(page), `${tab} at ${size.width} by ${size.height}`).toBe(0);
    }
  }

  await page.getByRole("spinbutton", { name: "Brute, to hire" }).fill("300");
  await page.getByRole("spinbutton", { name: "Brute, to hire" }).press("Enter");
  await page.getByRole("button", { name: "Try these prices" }).click();
  await expect(status(page)).toHaveText("2 campaigns of 2 missions each", PLAYED);
  await expect(page.getByText("as it is", { exact: true })).toBeVisible();
  // What fights and prices come to changes with the game, so only where things stand is compared.
  await expect(page).toHaveScreenshot("balance.png", { ...layoutOnly("textHidden.css"), mask: [page.getByRole("img", { name: /^Gold on coming home/ }), page.locator(".fighter-row .track")] });
  await page.getByRole("button", { name: "Back to the real prices" }).click();
  await expect(page.getByRole("spinbutton", { name: "Brute, to hire" })).not.toHaveValue("300");
});

test("a computer with many threads loads what plays the campaigns once, not once for each", async ({ page }) => {
  // Half of its cores play. With 31 threads that each loaded the game's 800 files, the browser gave up.
  await page.addInitScript(() => Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 62 }));
  await page.goto(FEW);
  const threads: string[] = [];
  const asked: string[] = [];
  page.on("worker", (worker) => threads.push(worker.url()));
  page.context().on("request", (request) => {
    if (request.url().startsWith("http")) asked.push(request.url());
  });
  await page.getByRole("button", { name: "Play campaigns" }).click();
  await expect(status(page)).toHaveText("2 campaigns of 2 missions each", PLAYED);
  expect(threads).toHaveLength(31);
  expect(asked).toHaveLength(1);
});

test("battles are remembered: the same campaigns are fought but once, also when the page is opened again", async ({ page }) => {
  /** How many battles the browser remembers. */
  const remembered = () =>
    page.evaluate(async () => {
      const [database] = (await indexedDB.databases()).filter(({ name }) => name?.startsWith("balance-battles-"));
      if (!database?.name) return 0;
      const answerOf = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => ([request.onsuccess, request.onerror] = [() => resolve(request.result), () => reject(request.error)]));
      const opened = await answerOf(indexedDB.open(database.name));
      const count = await answerOf(opened.transaction("battles").objectStore("battles").count());
      opened.close();
      return count;
    });
  const play = async (label: string) => {
    await page.getByRole("button", { name: label }).click();
    await expect(status(page)).toHaveText("2 campaigns of 2 missions each", PLAYED);
  };
  await page.goto(FEW);
  expect(await remembered()).toBe(0);
  await play("Play campaigns");
  const [atFirst, broke] = [await remembered(), await page.getByRole("region", { name: "Bands that go broke" }).textContent()];
  expect(atFirst).toBeGreaterThan(16);
  await page.reload();
  await play("Play campaigns");
  expect(await remembered()).toBe(atFirst);
  expect(await page.getByRole("region", { name: "Bands that go broke" }).textContent()).toBe(broke);
  // With another price the fights that teach the player are the same, whatever the campaigns come to.
  await page.getByRole("spinbutton", { name: "Brute, to hire" }).fill("300");
  await page.getByRole("spinbutton", { name: "Brute, to hire" }).press("Enter");
  await play("Try these prices");
  expect((await remembered()) - atFirst).toBeLessThanOrEqual(atFirst - 16);
});

test("campaigns under way can be stopped, and another warband played", async ({ page }) => {
  await page.goto("/balance.html");
  await page.getByRole("button", { name: "Play campaigns" }).click();
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(status(page)).toHaveText("Stopped");
  await page.getByRole("button", { name: "Landsknecht company" }).click();
  await expect(page.getByRole("spinbutton", { name: "Brute, to hire" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Play campaigns" })).toBeEnabled();
});
