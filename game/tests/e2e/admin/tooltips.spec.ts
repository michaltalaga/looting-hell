import { expect, test } from "../fixtures.ts";
import { expectOwnTips, expectTold, tooltip } from "../tooltips.ts";
import { ADMIN_URL } from "./adminContent.ts";

test.use({ baseURL: ADMIN_URL });

/** Pages with a hover text each: a warband, a grid, the balance of prices, a mission simulated and the concept art. */
const PAGES = ["/#record/warbands/mad-megs-mob", "/#grid/ui-kits", "/balance.html", "/simulate.html", "/gallery.html"];

for (const address of PAGES) {
  test(`${address} has no hover text of the browser's`, async ({ page }) => {
    await page.goto(address);
    await expect(page.getByRole("heading").first()).toBeVisible();
    await expectOwnTips(page, address);
  });
}

test("the editor tells of what the mouse is on by a sheet of its own, until it is pressed", async ({ page }) => {
  await page.goto("/#record/warbands/mad-megs-mob");
  await expectTold(page, page.locator(".item-preview").first(), "Show in the preview");
  await page.mouse.down();
  await expect(tooltip(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator(".item-preview").first()).toHaveAttribute("aria-pressed", "true");
});
