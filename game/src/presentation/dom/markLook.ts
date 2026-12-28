import type { GameLook } from "../../application/view/offeredOptions";

/** Marks the page with the game's look, now and whenever another is chosen, so that its styles can draw everything in it: `:root[data-game-look="pixel-2"]`. */
export function markLook(page: HTMLElement, look: GameLook): void {
  const mark = (id: string) => page.setAttribute("data-game-look", id);
  mark(look.chosen.id);
  look.listen(({ id }) => mark(id));
}
