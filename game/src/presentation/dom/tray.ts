import { el } from "./elements";
import { setTip } from "./tooltip/tip";
import "./tray.css";

/** How a tray is made, where it isn't as its name says. */
export interface TrayMaking {
  /** For a button that looks like another tray's. */
  readonly toggleClass?: string | undefined;
  /** Told as it is opened and as it is closed. */
  readonly opened?: (isOpen: boolean) => void;
}

/**
 * A button that opens a tray of things laid over the screen, such as the ledger behind the gold. Its element is
 * kept between redraws, so the tray stays open while the player clicks through it; the button, Escape or a click
 * anywhere else closes it. Where it opens is up to the page: it hangs from the nearest positioned element.
 */
export class Tray {
  readonly element: HTMLElement;
  /** What opens it, and what then holds its contents. */
  readonly toggle: HTMLButtonElement;
  readonly tray: HTMLElement;
  private readonly opened: ((isOpen: boolean) => void) | undefined;
  private open = false;

  constructor(name: string, { toggleClass = `${name}-toggle`, opened }: TrayMaking = {}) {
    this.opened = opened;
    this.toggle = el("button", { className: toggleClass, attrs: { type: "button", "aria-expanded": "false", "data-focus": `${name}-toggle` }, onClick: () => this.show(!this.open) });
    this.tray = el("div", { className: `card tray ${name}-tray`, attrs: { role: "group" } });
    this.tray.hidden = true;
    this.element = el("div", { className: "tray-menu", attrs: { "data-testid": name } }, this.toggle, this.tray);
  }

  get isOpen(): boolean {
    return this.open;
  }

  /** Puts `face` on the button and `contents` in the tray; with nothing in it, there is nothing to open. */
  render(heading: string, face: readonly Node[], contents: readonly Node[]): HTMLElement {
    this.face(heading, face);
    this.fill(contents);
    return this.element;
  }

  /** Changes the button alone: what is in the tray stays as it is, such as a slider being dragged. */
  face(heading: string, face: readonly Node[]): void {
    this.toggle.replaceChildren(...face);
    this.call(heading);
  }

  /** What it is called, told of by the button, whose face is on it by then, and by the tray. A `tip` says more to whoever points at the button. */
  call(heading: string, tip = heading): void {
    const words = this.toggle.textContent?.trim() ?? "";
    // A face of icons alone goes by the heading; one that says it already needn't say it twice.
    if (words === "") this.toggle.setAttribute("aria-label", heading);
    setTip(this.toggle, words === tip ? null : tip);
    this.tray.setAttribute("aria-label", heading);
  }

  private fill(contents: readonly Node[]): void {
    this.tray.replaceChildren(...contents);
    this.offer(contents.length > 0);
  }

  /** Whether there is anything to open. */
  offer(isAnything: boolean): void {
    this.toggle.disabled = !isAnything;
    if (!isAnything) this.show(false);
  }

  close(): void {
    this.show(false);
  }

  private show(open: boolean): void {
    // What had the focus in the tray is about to be hidden.
    if (!open && this.tray.contains(this.tray.ownerDocument.activeElement)) this.toggle.focus();
    const isAnother = open !== this.open;
    this.open = open;
    this.tray.hidden = !open;
    this.hearElsewhere(open);
    this.toggle.setAttribute("aria-expanded", String(open));
    if (isAnother) this.opened?.(open);
  }

  /** Only an open tray listens to the whole page, so one that is thrown away leaves nothing behind there. */
  private hearElsewhere(open: boolean): void {
    const page = this.element.ownerDocument;
    if (open) {
      page.addEventListener("pointerdown", this.closeFromElsewhere);
      page.addEventListener("keydown", this.closeByEscape, { capture: true });
    } else {
      page.removeEventListener("pointerdown", this.closeFromElsewhere);
      page.removeEventListener("keydown", this.closeByEscape, { capture: true });
    }
  }

  private readonly closeFromElsewhere = (event: Event): void => {
    if (!(event.target instanceof Node && this.element.contains(event.target))) this.show(false);
  };

  /** Escape is the tray's while nothing else on the page has the keys: a button in it that was pressed and can't be any more, such as Save, has let go of them. */
  private readonly closeByEscape = (event: KeyboardEvent): void => {
    const { target } = event;
    if (event.key !== "Escape" || !(target instanceof Node) || !(this.element.contains(target) || target === this.element.ownerDocument.body)) return;
    // One press closes one thing: what lies open beside the tray stays.
    event.stopPropagation();
    this.show(false);
  };
}
