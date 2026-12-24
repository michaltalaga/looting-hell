import { el } from "../dom/elements";
import { ChoiceTray } from "./choiceTray";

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

/** What the picker says of itself unless told otherwise: it stands over a battlefield. */
const BATTLEFIELD = "Change how the battlefield is drawn";

/**
 * The look of what is shown, chosen from a tray of cards, each with a picture painted in its style:
 * a button says the look now, and opens the tray.
 */
export class StylePicker {
  private readonly tray: ChoiceTray;
  private readonly styles: readonly StyleChoice[];
  private readonly choose: (id: string) => void;
  private chosen: string;

  constructor(styles: readonly StyleChoice[], chosen: string, choose: (id: string) => void, title = BATTLEFIELD) {
    this.tray = new ChoiceTray({ label: "Look", title, trayLabel: "Looks" }, "style-picker");
    this.styles = styles;
    this.chosen = chosen;
    this.choose = choose;
    this.draw();
  }

  get element(): HTMLElement {
    return this.tray.element;
  }

  private draw(): void {
    const current = this.styles.find((style) => style.id === this.chosen);
    this.tray.show(current?.name ?? "", this.styles.map((style) => this.card(style)));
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

  private pick(id: string): void {
    this.tray.close();
    if (id === this.chosen) return;
    this.chosen = id;
    this.choose(id);
    this.draw();
  }
}
