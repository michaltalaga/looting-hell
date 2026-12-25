import type { Page } from "@playwright/test";
import { expect } from "./fixtures.ts";

/** Drags the mouse over the whole page, from one of its corners or a point on it to the opposite corner, and checks that nothing on it is selected or picked up, as it would be on a web page. */
export async function expectDragToTakeNothing(page: Page, screen: string, from = { x: 4, y: 4 }) {
  const { width, height } = page.viewportSize()!;
  // Heard after the page's own listeners, which are on the document.
  const pickedUp = page.evaluate(() => new Promise<boolean>((tell) => {
    window.addEventListener("dragstart", (event) => tell(!event.defaultPrevented), { once: true });
    window.addEventListener("mouseup", () => setTimeout(() => tell(false)), { once: true, capture: true });
  }));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(width / 2, height / 2, { steps: 5 });
  await page.mouse.move(width - 4, height - 4, { steps: 5 });
  const selected = await page.evaluate(() => getSelection()?.isCollapsed === false);
  await page.mouse.up();
  expect({ selected, pickedUp: await pickedUp }, screen).toEqual({ selected: false, pickedUp: false });
}
