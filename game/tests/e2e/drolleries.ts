import type { Page } from "@playwright/test";
import { expect } from "./fixtures.ts";

/** Has something funny there, or gone again, by its name, as an admin does: under the wrench, which is shut again after. Wherever that stands. */
export async function switchDrollery(page: Page, name: string): Promise<void> {
  const debug = page.getByTestId("debug");
  const wrench = debug.getByRole("button", { name: "Debug" });
  const tray = debug.getByRole("group", { name: "Debug" });
  await wrench.click();
  const drollery = tray.getByRole("button", { name, exact: true });
  const isThere = (await drollery.getAttribute("aria-pressed")) === "true";
  await drollery.click();
  await tray.getByRole("button", { name: "Save" }).click();
  await expect(drollery).toHaveAttribute("aria-pressed", String(!isThere));
  await expect(tray.getByRole("button", { name: "Save" })).toBeDisabled();
  await wrench.click();
  await expect(tray).toBeHidden();
}
