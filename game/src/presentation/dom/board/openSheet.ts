import type { Point } from "../../board/missionBoardView";

/** A mission's place on the board: what opens it, and what then slides out from under its sheet. */
export interface SheetPlace {
  readonly place: HTMLElement;
  readonly button: HTMLElement;
  readonly details: HTMLElement;
}

/** Which mission's details lie open: one at a time, until the player clicks beside them, or its sheet again, or presses Escape. */
export class OpenSheet {
  private readonly places: SheetPlace[] = [];
  private opened: SheetPlace | null = null;

  add(place: SheetPlace): void {
    this.places.push(place);
    this.show(place, false);
    place.button.addEventListener("click", () => (this.opened === place ? this.close() : this.open(place)));
  }

  /** Has a click beside the open one, anywhere in `board`, close it, and Escape close it before that does anything else. With none open, `beside` is told where in the window it was, unless a button there takes it. */
  closeFrom(board: HTMLElement, beside: (at: Point) => void): void {
    board.addEventListener("click", ({ target, clientX, clientY }) => {
      if (!(target instanceof Element) || this.places.some(({ place }) => place !== target && place.contains(target))) return;
      if (this.opened) this.close();
      else if (!target.closest("button")) beside({ x: clientX, y: clientY });
    });
    board.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !this.opened) return;
      event.stopPropagation();
      const { button } = this.opened;
      this.close();
      button.focus();
    });
  }

  close(): void {
    if (this.opened) this.show(this.opened, false);
    this.opened = null;
  }

  private open(place: SheetPlace): void {
    this.close();
    this.opened = place;
    this.show(place, true);
  }

  private show({ place, button, details }: SheetPlace, open: boolean): void {
    place.classList.toggle("open", open);
    button.setAttribute("aria-expanded", String(open));
    // What lies under the sheet can't be reached by the keyboard either.
    details.inert = !open;
  }
}
