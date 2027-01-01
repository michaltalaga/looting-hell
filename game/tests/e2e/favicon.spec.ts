import { ADMIN_URL } from "./admin/adminContent.ts";
import { expect, test } from "./fixtures.ts";

const GAME_PAGES = ["/", "/games", "/camp", "/trial", "/account", "/privacy"];
const EDITOR_PAGES = [`${ADMIN_URL}/`, `${ADMIN_URL}/gallery.html`, `${ADMIN_URL}/balance.html`, `${ADMIN_URL}/simulate.html`];
/** Where a browser looks for the icon of a page that names none: for its tab, and for a phone's home screen. */
const ICONS = ["/favicon.ico", "/apple-touch-icon.png"];

test("every page leaves its icon to the site's own", async ({ request }) => {
  for (const address of [...GAME_PAGES, ...EDITOR_PAGES]) {
    const page = await request.get(address);
    expect(page.ok(), address).toBe(true);
    expect(await page.text(), address).not.toMatch(/<link[^>]*rel="[^"]*icon/);
  }
});

test("the site's icons are pictures a browser can draw, in the game and in the editor", async ({ page }) => {
  for (const site of ["", ADMIN_URL]) {
    for (const icon of ICONS) {
      await page.goto(`${site}${icon}`);
      expect(await page.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth), `${site}${icon}`).toBeGreaterThan(0);
    }
  }
});
