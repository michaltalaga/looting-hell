/** A sheet that lies open over a screen, and the key by which its cross gets the keyboard's focus. */
export interface OpenSheet {
  readonly element: HTMLElement;
  readonly closeKey: string;
}

/**
 * The sheets that lie open over a screen, each over the one before: nothing under the last one can be reached, and
 * the keyboard's focus goes to a sheet as it opens, and back to what had it before as it closes.
 */
export class SheetsOver {
  /** For each open sheet, the key of what had the focus before it. */
  private readonly before: (string | null)[] = [];

  /** Puts what is under the last sheet out of reach, or back in it where none is open. */
  cover(screen: readonly HTMLElement[], sheets: readonly OpenSheet[]): void {
    for (const part of screen) part.toggleAttribute("inert", sheets.length > 0);
    for (const { element } of sheets.slice(0, -1)) element.toggleAttribute("inert", true);
  }

  /** The key of what is to have the focus now that these are open, going by what had it. */
  focusFor(sheets: readonly OpenSheet[], focused: string | null): string | null {
    const last = sheets.at(-1);
    if (last && sheets.length > this.before.length) {
      this.before.push(focused);
      return last.closeKey;
    }
    const [closed] = this.before.splice(sheets.length);
    return closed === undefined ? focused : closed;
  }
}
