import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures.ts";
import { LOOSE_EDGES } from "../screenshots.ts";
import { ADMIN_URL } from "./adminContent.ts";

test.use({ baseURL: ADMIN_URL });

const tiles = (page: Page) => page.getByTestId("pictures").getByRole("button");
const viewer = (page: Page) => page.getByRole("dialog");
const viewerImage = (page: Page) => viewer(page).getByRole("img");
/**
 * Screenshots check the page's layout, not the pictures in it: each browser build scales a painting a little
 * differently, and does the same to text edges, so the pictures are masked and colours may differ as on the
 * editor's pages.
 */
const LAYOUT_ONLY = (page: Page) => ({ ...LOOSE_EDGES, mask: [page.locator("img")] });

/** Waits until every picture on the page has been read and drawn, so a screenshot shows them all. */
async function picturesDrawn(page: Page): Promise<void> {
  await expect.poll(() => page.locator("img").evaluateAll((images) => images.every((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0))).toBe(true);
}

test("the editor links to the concept art, which shows every picture and narrows them to one kind", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Concept art" }).click();
  await expect(page).toHaveURL(/\/gallery\.html$/);
  await expect(tiles(page)).toHaveCount(4);
  await picturesDrawn(page);
  await expect(page).toHaveScreenshot("gallery.png", LAYOUT_ONLY(page));
  await page.getByRole("button", { name: /^Characters/ }).click();
  await expect(tiles(page)).toHaveCount(2);
  await expect(page.getByRole("button", { name: /^Characters/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^All/ }).click();
  await expect(tiles(page)).toHaveCount(4);
  await page.getByRole("link", { name: "Content editor" }).click();
  await expect(page.getByTestId("unsaved")).toBeVisible();
});

test("a picture opens large with where it came from, steps through the others by button and key, shows its own size, and closes", async ({ page }) => {
  await page.goto("/gallery.html");
  await tiles(page).first().click();
  await expect(viewer(page)).toBeVisible();
  const first = await viewerImage(page).getAttribute("src");
  await expect(viewer(page).getByRole("link", { name: "Source" })).toHaveAttribute("href", /^https:\/\/commons\.wikimedia\.org\//);
  await picturesDrawn(page);
  await expect(page).toHaveScreenshot("gallery-viewer.png", LAYOUT_ONLY(page));

  await viewer(page).getByRole("button", { name: "Next" }).click();
  await expect(viewerImage(page)).not.toHaveAttribute("src", first ?? "");
  await page.keyboard.press("ArrowLeft");
  await expect(viewerImage(page)).toHaveAttribute("src", first ?? "");
  await page.keyboard.press("ArrowLeft");
  await expect(viewer(page).getByText("4 of 4")).toBeVisible();

  await viewer(page).getByRole("button", { name: "Actual size" }).click();
  await expect(viewer(page).getByRole("button", { name: "Fit to window" })).toBeVisible();
  const frame = viewer(page).getByTestId("viewer-frame");
  expect(await frame.evaluate((element) => element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight)).toBe(true);
  await viewerImage(page).click();
  await expect(viewer(page).getByRole("button", { name: "Actual size" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(viewer(page)).toBeHidden();
});
