import { expectDragToTakeNothing } from "./dragging.ts";
import { expect, test } from "./fixtures.ts";
import { OWN_COMPUTER, startGame } from "./newGame.ts";

// The battle's own board is dragged with the others of it (trial.spec.ts).
test.use({ draws3d: false, ...OWN_COMPUTER });

test("dragging the mouse over the title, the player's games and the camp selects nothing", async ({ page }) => {
  // Without its opening, which on a busy machine could outlast the wait for the menu.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("menuitem", { name: /Campaign/ })).toBeVisible();
  await expectDragToTakeNothing(page, "the title");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await startGame(page);
  await expectDragToTakeNothing(page, "the camp");
  await page.goto("/games");
  const fighter = await page.getByRole("article").getByRole("img").first().boundingBox();
  await expectDragToTakeNothing(page, "the games");
  await expectDragToTakeNothing(page, "a band", { x: fighter!.x + fighter!.width / 2, y: fighter!.y + fighter!.height * 0.6 });
});

test("words in a field the player types in are still selected", async ({ page }) => {
  await startGame(page);
  await page.getByTestId("history").getByRole("button", { name: "Go back", exact: true }).click();
  const field = page.getByLabel("Name of this moment");
  await field.fill("Unhurt");
  await field.dblclick();
  expect(await field.evaluate((input: HTMLInputElement) => input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0))).toBe("Unhurt");
});
