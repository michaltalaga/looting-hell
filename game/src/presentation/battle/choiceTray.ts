import { el } from "../dom/elements";
import "./choiceTray.css";

/** What a tray's button says: what is chosen here, and what a click does. */
export interface TrayWords {
  readonly label: string;
  readonly title: string;
  /** The tray's name for screen readers. */
  readonly trayLabel: string;
}

/**
 * A choice among many that takes one button's room in the bar: the button names what is chosen now and
 * opens a tray of the choices, which closes at a click outside it.
 */
export class ChoiceTray {
  readonly element: HTMLElement;
  private readonly words: TrayWords;
  private chosenName = "";
  private choices: readonly HTMLElement[] = [];
  private open = false;
  private readonly clickOutside = (event: Event): void => {
    if (!this.element.contains(event.target as Node)) this.close();
  };

  constructor(words: TrayWords, className: string) {
    this.words = words;
    this.element = el("div", { className: `choice-tray ${className}`, attrs: { "data-testid": className } });
  }

  show(chosenName: string, choices: readonly HTMLElement[]): void {
    this.chosenName = chosenName;
    this.choices = choices;
    this.draw();
  }

  close(): void {
    this.setOpen(false);
  }

  private setOpen(open: boolean): void {
    this.open = open;
    if (open) document.addEventListener("pointerdown", this.clickOutside);
    else document.removeEventListener("pointerdown", this.clickOutside);
    this.draw();
  }

  private draw(): void {
    const { label, title, trayLabel } = this.words;
    const toggle = el(
      "button",
      { className: `tray-button${this.open ? " open" : ""}`, attrs: { type: "button", "aria-expanded": String(this.open), title }, onClick: () => this.setOpen(!this.open) },
      el("span", { className: "tray-label" }, label),
      el("span", { className: "tray-name" }, this.chosenName),
    );
    const tray = this.open ? [el("div", { className: "tray", attrs: { role: "group", "aria-label": trayLabel } }, ...this.choices)] : [];
    this.element.replaceChildren(...tray, toggle);
  }
}
