import type { GameLook } from "../../application/view/offeredOptions";
import type { Unsubscribe } from "../../domain/ports/eventBus";

/** What the page is sent once it has been marked with another look. */
const MARKED = "game-look-marked";

/** Marks the page with the game's look, now and whenever another is chosen, so that its styles can draw everything in it: `:root[data-game-look="pixel-2"]`. */
export function markLook(page: HTMLElement, look: GameLook): void {
  const mark = (id: string) => {
    page.setAttribute("data-game-look", id);
    page.dispatchEvent(new Event(MARKED));
  };
  mark(look.chosen.id);
  look.listen(({ id }) => mark(id));
}

/** Tells each time the page is marked with a look, for what is drawn by code and not by a style, until told to stop. */
export function listenForMark(page: HTMLElement, marked: () => void): Unsubscribe {
  page.addEventListener(MARKED, marked);
  return () => page.removeEventListener(MARKED, marked);
}
