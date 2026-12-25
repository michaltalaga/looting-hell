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

/** The choice of how the whole game is drawn, wherever the options are open. */
export const looks = (options: Page | Locator): Locator => options.getByRole("group", { name: "Look of the game" });

/** Chooses how the whole game is drawn, from the options behind their button. */
export async function chooseLook(within: Page | Locator, id: string): Promise<void> {
  const options = await openOptions(within);
  const card = options.locator(`[data-look="${id}"]`);
  await card.click();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await card.press("Escape");
  await expect(options).toBeHidden();
}
