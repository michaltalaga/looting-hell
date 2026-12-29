import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures.ts";

/** Opens the options from their button, which floats over the camp and stands in a battle's bar; the camp's is still there behind a battle, so say which there. */
export async function openOptions(within: Page | Locator): Promise<Locator> {
  await within.getByRole("button", { name: "Options" }).click();
  const options = within.getByRole("group", { name: "Options" });
  await expect(options).toBeVisible();
  return options;
}

/** The choice of how fast fighters move in battle, wherever the options are open. */
export const paces = (options: Page | Locator): Locator => options.getByRole("group", { name: "Movement speed in battle" });

/** The choice of how large the cursor is, wherever the options are open. */
export const cursorSizes = (options: Page | Locator): Locator => options.getByRole("group", { name: "Cursor size" });

/** The choice of how the whole game is drawn, wherever the options are open. */
export const looks = (options: Page | Locator): Locator => options.getByRole("group", { name: "Look of the game" });

/** Chooses how the whole game is drawn, from the options behind their button. */
export const chooseLook = (within: Page | Locator, id: string): Promise<void> => choose(within, (options) => options.locator(`[data-look="${id}"]`));

/** Has the game open in a look, as for a player who chose it before: nothing of another one is loaded and drawn first. */
export const openInLook = (page: Page, id: string): Promise<unknown> => page.addInitScript((look) => window.localStorage.setItem("looting-hell.look", look), id);

/** The ids of all the looks that the options offer. */
export async function everyLook(within: Page | Locator): Promise<readonly string[]> {
  const options = await openOptions(within);
  const ids = await looks(options).locator("[data-look]").evaluateAll((cards) => cards.map((card) => card.getAttribute("data-look") ?? ""));
  await options.locator("[data-look]").first().press("Escape");
  await expect(options).toBeHidden();
  return ids;
}

/** Has fighters move as fast as they can in battle, chosen from the options behind their button: for tests that have a long way to go, as each second of it takes several where the CPU draws. */
export const moveVeryFast = (within: Page | Locator): Promise<void> => choose(within, (options) => paces(options).getByRole("button", { name: "Very fast" }));

async function choose(within: Page | Locator, cardIn: (options: Locator) => Locator): Promise<void> {
  const options = await openOptions(within);
  const card = cardIn(options);
  await card.click();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await card.press("Escape");
  await expect(options).toBeHidden();
}
