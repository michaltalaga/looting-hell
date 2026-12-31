import type { Page } from "@playwright/test";
import { chooseNext, endButton, ENEMY_TURN, meetTheEnemy, skipOpening, strikeInReach, toldOfActing } from "./battlePage.ts";
import { expectToFit } from "./fit.ts";
import { expect, test } from "./fixtures.ts";
import { moveVeryFast } from "./optionsTray.ts";
import { DRAWN, TEST_IN_3D_MS } from "./patience.ts";
import { expectTold } from "./tooltips.ts";

// What fighters can be told to do in a fight besides walking and striking plain blows.

/** A battlefield on which the two meet in the open, one with a pan on each side. */
const ONE_AGAINST_ONE = "/trial?seed=35&fighters=1&look=pixel-2";
const SMALL_WINDOW = { width: 960, height: 540 };
/** Turns the player takes at most until a Boing hits: seven of ten do, once the enemy is within reach. */
const MOST_TURNS = 12;
/** How many turns of the player a stun lasts for at most, after the one of the blow. */
const MOST_ROUNDS_STUNNED = 2;

test.describe.configure({ timeout: TEST_IN_3D_MS });
test.use({ viewport: SMALL_WINDOW });

/** The small buttons over the head of whoever acts. */
const asked = (page: Page, name: string) => page.getByTestId("asks").getByRole("button", { name });
/** What is wrong with the enemy, as their portrait says it. */
const enemyDoes = (page: Page) => page.locator(".enemies .tactics-chip .chip-doing");

const isStunned = async (page: Page) => (await enemyDoes(page).allTextContents()).includes("Stunned");

const endActivation = async (page: Page) => {
  if (await toldOfActing(page)) await endButton(page).click();
};

/** Has the page count, at every frame, how often it is the enemy's turn though they are stunned. */
async function noteTurnsOfTheStunned(page: Page): Promise<void> {
  await page.evaluate(() => {
    const look = () => {
      const isTheirs = document.querySelector('[data-testid="turn"]')?.textContent === "The enemy's turn";
      const stunned = [...document.querySelectorAll(".enemies .chip-doing")].some(({ textContent }) => textContent === "Stunned");
      if (isTheirs && stunned) document.body.dataset["turnsOfTheStunned"] = String(Number(document.body.dataset["turnsOfTheStunned"] ?? 0) + 1);
      requestAnimationFrame(look);
    };
    look();
  });
}

const turnsOfTheStunned = (page: Page) => page.evaluate(() => Number(document.body.dataset["turnsOfTheStunned"] ?? 0));

test("a blow that does something of its own is asked for over the fighter's head, once a turn: a Boing costs whom it hits their next turn", async ({ page }) => {
  await page.goto(ONE_AGAINST_ONE);
  await skipOpening(page);
  await moveVeryFast(page);
  await meetTheEnemy(page);

  const name = await chooseNext(page);
  const boing = asked(page, "Boing");
  await expect(boing).toHaveAttribute("aria-pressed", "false");
  await expectTold(page, boing, /half the damage/);
  await expectToFit(page, "a fight with something to ask for");
  // Asked for again, the next blow is a plain one after all.
  for (const isAsked of ["true", "false"]) {
    await boing.click();
    await expect(boing).toHaveAttribute("aria-pressed", isAsked);
  }

  for (let turn = 0; turn < MOST_TURNS; turn += 1) {
    if (turn > 0) await chooseNext(page);
    await boing.click();
    await expect(boing).toHaveAttribute("aria-pressed", "true");
    if (await strikeInReach(page, name, "Frying pan, Boing")) {
      // Those who have the action points for another blow have no second Boing for it.
      if (await toldOfActing(page)) await expect(boing).toBeDisabled();
      if (await isStunned(page)) break;
    }
    await endActivation(page);
  }
  await expect(enemyDoes(page)).toHaveText("Stunned", DRAWN);
  await expect(page.getByTestId("ail")).toHaveText("Stunned", DRAWN);

  // Until they come to, in this round or, where they had acted in it already, in the next, it is never their turn.
  await noteTurnsOfTheStunned(page);
  await endActivation(page);
  for (let turn = 0; turn < MOST_ROUNDS_STUNNED && (await isStunned(page)); turn += 1) {
    await chooseNext(page);
    await endActivation(page);
  }
  await expect(enemyDoes(page)).not.toHaveText("Stunned", ENEMY_TURN);
  expect(await turnsOfTheStunned(page)).toBe(0);
});
