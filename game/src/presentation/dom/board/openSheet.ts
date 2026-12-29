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

  /** Has a click beside the open one, anywhere in `board`, close it, and Escape close it before that does anything else. */
  closeFrom(board: HTMLElement): void {
    board.addEventListener("click", ({ target }) => {
      if (target instanceof Element && !this.places.some(({ place }) => place !== target && place.contains(target))) this.close();
    });
    board.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !this.opened) return;
      event.stopPropagation();
      const { button } = this.opened;
      this.close();
      button.focus();
    });
  }

  /** Closes the open one; says whether any was. */
  close(): boolean {
    const { opened } = this;
    if (opened) this.show(opened, false);
    this.opened = null;
    return opened !== null;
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
