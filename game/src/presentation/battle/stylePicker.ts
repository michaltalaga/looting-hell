import type { LookChoice } from "../../application/view/offeredOptions";
import { lookCard } from "../dom/lookCard";
import { ChoiceTray } from "./choiceTray";

/**
 * The look of what is shown, chosen from a tray of cards, each with a picture painted in its style:
 * a button says the look now, and opens the tray.
 */
export class StylePicker {
  private readonly tray: ChoiceTray;
  private readonly styles: readonly LookChoice[];
  private readonly choose: (id: string) => void;
  private chosen: string;

  constructor(styles: readonly LookChoice[], chosen: string, choose: (id: string) => void) {
    this.tray = new ChoiceTray({ label: "Look", tip: "Change how the battlefield is drawn", trayLabel: "Looks" }, "style-picker");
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
    this.tray.show(current?.name ?? "", this.styles.map((style) => lookCard(style, style.id === this.chosen, (id) => this.pick(id))));
  }

  private pick(id: string): void {
    this.tray.close();
    if (id === this.chosen) return;
    this.chosen = id;
    this.choose(id);
    this.draw();
  }
}
