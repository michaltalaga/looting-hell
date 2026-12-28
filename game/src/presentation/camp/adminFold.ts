import type { Child } from "../dom/elements";
import { el } from "../dom/elements";
import { scrap } from "../dom/scrap";
import "./adminFold.css";

/** What a fold on a card is opened by, which stands with the admin's other tools, and what is opened. */
export interface FoldParts {
  readonly toggle: HTMLButtonElement;
  readonly panel: HTMLElement;
}

/** What an admin finds on a card besides, folded away until asked for. A card is drawn anew after every change and for everybody, so this remembers whether it was left open. */
export class AdminFold {
  private readonly name: string;
  private readonly testId: string;
  private open = false;

  constructor(name: string, testId: string) {
    this.name = name;
    this.testId = testId;
  }

  render(...inside: readonly Child[]): FoldParts {
    const panel = scrap("div", { className: "admin-fold", attrs: { "data-testid": this.testId } }, ...inside);
    const turn = (open: boolean) => {
      this.open = open;
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
    };
    const toggle = el("button", { attrs: { type: "button", "data-focus": this.testId }, onClick: () => turn(!this.open) }, this.name);
    turn(this.open);
    return { toggle, panel };
  }
}
