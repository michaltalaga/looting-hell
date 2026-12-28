import type { GameLook } from "../../application/view/offeredOptions";
import type { Unsubscribe } from "../../domain/ports/eventBus";

/** What the page is sent once it has been marked with another look. */
const MARKED = "game-look-marked";

/** Marks the page with the look of this id, so that its styles can draw everything in it: `:root[data-game-look="pixel-2"]`. */
export function markPage(page: HTMLElement, lookId: string): void {
  page.setAttribute("data-game-look", lookId);
  page.dispatchEvent(new Event(MARKED));
}

/** Marks the page with the game's look, now and whenever another is chosen. */
export function markLook(page: HTMLElement, look: GameLook): void {
  markPage(page, look.chosen.id);
  look.listen(({ id }) => markPage(page, id));
}

/** Tells each time the page is marked with a look, for what is drawn by code and not by a style, until told to stop. */
export function listenForMark(page: HTMLElement, marked: () => void): Unsubscribe {
  page.addEventListener(MARKED, marked);
  return () => page.removeEventListener(MARKED, marked);
}
