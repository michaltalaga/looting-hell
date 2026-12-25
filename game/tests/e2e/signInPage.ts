import type { Page } from "@playwright/test";
import { TEST_PLAYER } from "./fakeSignInProvider.ts";
import { expect } from "./fixtures.ts";

/** Signs a player in from the account page, the way a user does, which leads to the title screen: the test player, the first to sign in and so the admin, unless another is named. */
export async function signInAs(page: Page, player: { readonly name: string } = TEST_PLAYER): Promise<void> {
  await page.goto("/account");
  await page.getByRole("link", { name: "Sign in with Test" }).click();
  await page.getByRole("link", { name: `Sign in as ${player.name}` }).click();
  await expect(page).toHaveURL("/");
}
