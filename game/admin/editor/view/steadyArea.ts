/** An element of the page that is drawn again only when what it shows changes: one drawn again under the pointer loses its click. */
export class SteadyArea {
  readonly element: HTMLElement;
  private shown: string | null = null;

  constructor(element: HTMLElement) {
    this.element = element;
  }

  /** Has it show these, where the `words`, which change whenever what it shows does, aren't those of the last time. Says whether it was drawn again. */
  draw(words: string, nodes: () => readonly HTMLElement[]): boolean {
    if (words === this.shown) return false;
    this.shown = words;
    this.element.replaceChildren(...nodes());
    return true;
  }
}
