import type { Locator } from "@playwright/test";
import { expect } from "./fixtures.ts";

/** How long what moves over a screen, such as the title that closes a battle, may take to be out of the way: late frames have it come later. */
const COMES_TO_REST = { timeout: 30_000 };

/**
 * Checks what an admin is given on a screen, once all of it is where it stays: every tool has the admin's mark, stands with the others of its
 * place over the screen, covers no words and no button, and moves nothing, as everything else stands to the pixel where it does with all of them gone.
 * Returns how many there are.
 */
export async function expectOverLayout(screen: Locator): Promise<number> {
  let tools = 0;
  await expect(async () => {
    const found = await lookOver(screen);
    expect(found.astray).toEqual([]);
    expect(found.covered).toEqual([]);
    expect(found.moved).toEqual([]);
    tools = found.tools;
  }).toPass(COMES_TO_REST);
  return tools;
}

/** What is wrong with the admin's tools on a screen as it stands now, and how many there are. */
const lookOver = (screen: Locator) =>
  screen.evaluate((root) => {
    const places = [...root.querySelectorAll<HTMLElement>(".admin-tools")];
    const tools = [...root.querySelectorAll(".admin-tool")];
    const others = [...root.querySelectorAll("*")].filter((element) => !element.closest(".admin-tools"));
    const whereTheyStand = () => others.map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return [x, y, width, height].map(Math.round).join(" ");
    });
    const given = whereTheyStand();
    // What is in the world itself (the camp, the tags over a battle's fighters) lies under the whole HUD, whoever plays.
    const says = (element: Element) => [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
    const uncovered = others.filter((element) => (element.matches("button") || says(element)) && element.checkVisibility({ visibilityProperty: true }) && !element.closest('[data-testid="camp-scene"], .view-overlay'));
    const meet = (one: DOMRect, other: DOMRect) => one.left < other.right && other.left < one.right && one.top < other.bottom && other.top < one.bottom;
    const covered = uncovered.filter((element) => tools.some((tool) => meet(tool.getBoundingClientRect(), element.getBoundingClientRect())));
    for (const place of places) place.style.display = "none";
    const without = whereTheyStand();
    for (const place of places) place.style.display = "";
    return {
      tools: tools.length,
      astray: tools.filter((tool) => !tool.closest(".admin-tools") || !tool.querySelector("svg")).map((tool) => tool.outerHTML),
      covered: covered.map((element) => element.outerHTML),
      moved: others.flatMap((element, index) => (given[index] === without[index] ? [] : [`${element.tagName} ${element.getAttribute("class")}: ${without[index]} became ${given[index]}`])),
    };
  });
