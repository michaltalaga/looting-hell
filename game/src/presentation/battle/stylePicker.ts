import { el } from "../dom/elements";

/** A look the picker offers: its name, and a picture in it if there is one. */
export interface StyleChoice {
  readonly id: string;
  readonly name: string;
  readonly picture: string | null;
}

/** The look to start in: the one the address asks for, else the one last chosen, else the first. */
export function startingStyle<Style extends StyleChoice>(styles: readonly Style[], requested: string | null, remembered: string | null): Style {
  const first = styles[0];
  if (!first) throw new Error("There are no looks to choose from");
  return styles.find((style) => style.id === requested) ?? styles.find((style) => style.id === remembered) ?? first;
}

/**
 * The battlefield's look, chosen from a tray of cards, each with a picture painted in its style:
 * a button says the look now, and opens the tray.
 */
export class StylePicker {
  readonly element: HTMLElement;
  private readonly styles: readonly StyleChoice[];
  private readonly choose: (id: string) => void;
  private chosen: string;
  private open = false;

  constructor(styles: readonly StyleChoice[], chosen: string, choose: (id: string) => void) {
    this.styles = styles;
    this.chosen = chosen;
    this.choose = choose;
    this.element = el("div", { className: "style-picker", attrs: { "data-testid": "style-picker" } });
    this.draw();
  }

  private draw(): void {
    const current = this.styles.find((style) => style.id === this.chosen);
    const toggle = el(
      "button",
      { className: `look-button${this.open ? " open" : ""}`, attrs: { type: "button", "aria-expanded": String(this.open), title: "Change how the battlefield is drawn" }, onClick: () => this.toggle() },
      el("span", { className: "look-label" }, "Look"),
      el("span", { className: "look-name" }, current?.name ?? ""),
    );
    if (!this.open) {
      this.element.replaceChildren(toggle);
      return;
    }
    this.element.replaceChildren(el("div", { className: "look-tray", attrs: { role: "group", "aria-label": "Looks" } }, ...this.styles.map((style) => this.card(style))), toggle);
  }

  private card(style: StyleChoice): HTMLElement {
    const chosen = style.id === this.chosen;
    return el(
      "button",
      { className: `look-card${chosen ? " chosen" : ""}`, attrs: { type: "button", "aria-pressed": String(chosen), "data-look": style.id }, onClick: () => this.pick(style.id) },
      style.picture ? el("img", { className: "look-picture", attrs: { src: style.picture, alt: "" } }) : el("span", { className: "look-picture plain", attrs: { "aria-hidden": "true" } }),
      el("span", { className: "look-card-name" }, style.name),
    );
  }

  private toggle(): void {
    this.open = !this.open;
    this.draw();
  }

  private pick(id: string): void {
    this.open = false;
    if (id !== this.chosen) {
      this.chosen = id;
      this.choose(id);
    }
    this.draw();
  }
}
