import { el } from "./elements";

/**
 * A button that opens a tray of things laid over the screen, such as the ledger behind the gold. Its element is
 * kept between redraws, so the tray stays open while the player clicks through it; the button, Escape or a click
 * anywhere else closes it. Where it opens is up to the page: it hangs from the nearest positioned element.
 */
export class Tray {
  readonly element: HTMLElement;
  private readonly toggle: HTMLButtonElement;
  private readonly tray: HTMLElement;
  private open = false;

  constructor(name: string) {
    this.toggle = el("button", { className: `${name}-toggle`, attrs: { type: "button", "aria-expanded": "false", "data-focus": `${name}-toggle` }, onClick: () => this.show(!this.open) });
    this.tray = el("div", { className: `card tray ${name}-tray`, attrs: { role: "group" } });
    this.tray.hidden = true;
    this.element = el("div", { className: "tray-menu", attrs: { "data-testid": name } }, this.toggle, this.tray);
    this.element.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.open) this.show(false);
    });
    this.element.ownerDocument.addEventListener("pointerdown", (event) => {
      if (this.open && !(event.target instanceof Node && this.element.contains(event.target))) this.show(false);
    });
  }

  /** Puts `face` on the button and `contents` in the tray; with nothing in it, there is nothing to open. */
  render(heading: string, face: readonly Node[], contents: readonly Node[]): HTMLElement {
    this.toggle.title = heading;
    this.toggle.replaceChildren(...face);
    this.toggle.disabled = contents.length === 0;
    this.tray.setAttribute("aria-label", heading);
    this.tray.replaceChildren(...contents);
    if (this.toggle.disabled) this.show(false);
    return this.element;
  }

  close(): void {
    this.show(false);
  }

  private show(open: boolean): void {
    this.open = open;
    this.tray.hidden = !open;
    this.toggle.setAttribute("aria-expanded", String(open));
  }
}
