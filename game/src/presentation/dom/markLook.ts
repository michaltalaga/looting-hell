import type { GameLook } from "../../application/view/offeredOptions";

/** Marks the page with the look of this id, so that its styles can draw everything in it: `:root[data-game-look="pixel-2"]`. */
export function markPage(page: HTMLElement, lookId: string): void {
  page.setAttribute("data-game-look", lookId);
}

/** Marks the page with the game's look, now and whenever another is chosen. */
export function markLook(page: HTMLElement, look: GameLook): void {
  markPage(page, look.chosen.id);
  look.listen(({ id }) => markPage(page, id));
}
