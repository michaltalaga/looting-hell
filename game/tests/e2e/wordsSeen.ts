import type { Page } from "@playwright/test";

/** What somebody said, as the page showed it: by whom, whether the whole of it was in the window, and whether it stood over them and clear of their name. */
export interface WordsSeen {
  readonly by: string;
  readonly words: string;
  readonly isWhole: boolean;
  readonly isOverThem: boolean;
}

/** Writes down whatever is said from now on, each line as it looked once it was there, as it is gone in some seconds. */
export async function noteWords(page: Page): Promise<() => Promise<readonly WordsSeen[]>> {
  const noted = await page.evaluateHandle(() => {
    const seen = new Map<Element, WordsSeen>();
    const look = () => {
      for (const said of document.querySelectorAll<HTMLElement>("[data-testid=spoken]")) {
        const [by, words, line] = [said.dataset["by"] ?? "", said.textContent, said.querySelector(".spoken-words")?.getBoundingClientRect()];
        const [them, plate] = [document.querySelector(`[data-covers="villager ${by}"], [data-covers="${by}"]`)?.getBoundingClientRect(), document.querySelector(`[data-villager="${by}"] .plate`)];
        if (!line || !them || line.width === 0) continue;
        // Their name is seen only while they are pointed at or picked, and then the words stand clear of it.
        const lowest = plate?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? plate.getBoundingClientRect().top : innerHeight;
        const isWhole = line.left >= 0 && line.top >= 0 && line.right <= innerWidth && line.bottom <= innerHeight;
        seen.set(said, { by, words, isWhole, isOverThem: line.left < them.right && line.right > them.left && line.bottom <= Math.min(them.top + them.height / 4, lowest) });
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    return seen;
  });
  return () => noted.evaluate((seen) => [...seen.values()]);
}
