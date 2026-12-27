import type { Page } from "@playwright/test";
import { expect } from "./fixtures.ts";

// The buttons at the foot of a screen stand in the window's corners, the same on every screen (docs/design/ui-kits.md, "Where buttons stand").

/** How far from the window's edges such a button may be, in pixels, with the edge of its strip. */
const ASIDE = 30;
const BELOW = 26;

/** What a yellow button may stand in instead of the foot: the thing it belongs to, or a box that asks for nothing else. The way to the missions is only for a camp that isn't drawn, and the screen after a battle hasn't joined yet. */
const OF_ONE_THING = ".troop, .card, .quest-sheet, .tactics-banner, .camp-hud, .after-battle";

/** Checks where the buttons at the foot of the screen in sight stand, and that no yellow one that belongs to the whole screen stands anywhere else. */
export async function expectButtonsInCorners(page: Page, screen: string): Promise<void> {
  const misplaced = () =>
    page.evaluate(({ aside, below, ofOneThing }) => {
      const inSight = (part: Element) => part.checkVisibility({ visibilityProperty: true, opacityProperty: true });
      const buttonsOf = (corner: string) => [...document.querySelectorAll<HTMLElement>(`.ways > ${corner}`)].map((side) => [...side.querySelectorAll<HTMLElement>(".button")].filter(inSight)).filter(({ length }) => length > 0);
      const told = (button: HTMLElement, where: string) => `${button.textContent} ${where}`;
      const cornerOf = (button: HTMLElement, isOff: (box: DOMRect) => boolean, where: string) => (isOff(button.getBoundingClientRect()) ? [told(button, where)] : []);
      return [
        ...buttonsOf(".ways-left").flatMap(([first]) => cornerOf(first!, ({ left, bottom }) => left > aside || innerHeight - bottom > below, "isn't in the left corner")),
        ...buttonsOf(".ways-right").flatMap((all) => cornerOf(all.at(-1)!, ({ right, bottom }) => innerWidth - right > aside || innerHeight - bottom > below, "isn't in the right corner")),
        ...[...document.querySelectorAll<HTMLElement>(".button-onward")].filter((button) => inSight(button) && !button.closest(`.ways, ${ofOneThing}`)).map((button) => told(button, "stands on its own")),
      ];
    }, { aside: ASIDE, below: BELOW, ofOneThing: OF_ONE_THING });
  await expect.poll(misplaced, `the buttons of ${screen}`).toEqual([]);
}
