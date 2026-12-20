import type { DebugModel } from "../../application/view/viewModel";
import type { Emit } from "./elements";
import { actionButton, el, icon } from "./elements";

const WRENCH_ICON = ["M14.7 6.3a4 4 0 0 0-5.3 5.3L3.5 17.5a2.1 2.1 0 0 0 3 3l5.9-5.9a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"];

/**
 * Debug mode's tools beside the funds: a small wrench that opens a tray of actions, such as adding gold. The
 * element is kept between redraws, so the tray stays open while the tester clicks through it; the wrench, Escape
 * or a click anywhere else closes it.
 */
export class DebugPanel {
  readonly element: HTMLElement;
  private readonly toggle: HTMLButtonElement;
  private readonly tray: HTMLElement;
  private open = false;

  constructor() {
    this.toggle = el("button", { className: "debug-toggle", attrs: { type: "button", "aria-expanded": "false", "data-focus": "debug-toggle" }, onClick: () => this.show(!this.open) }, icon(WRENCH_ICON, 18));
    this.tray = el("div", { className: "card debug-tray", attrs: { role: "group" } });
    this.tray.hidden = true;
    this.element = el("div", { className: "debug-menu", attrs: { "data-testid": "debug" } }, this.toggle, this.tray);
    this.element.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.open) this.show(false);
    });
    this.element.ownerDocument.addEventListener("pointerdown", (event) => {
      if (this.open && !(event.target instanceof Node && this.element.contains(event.target))) this.show(false);
    });
  }

  render(model: DebugModel, emit: Emit): HTMLElement {
    for (const name of ["aria-label", "title"]) this.toggle.setAttribute(name, model.heading);
    this.tray.setAttribute("aria-label", model.heading);
    this.tray.replaceChildren(...model.actions.map((action) => actionButton(action, emit, "button button-small")));
    return this.element;
  }

  private show(open: boolean): void {
    this.open = open;
    this.tray.hidden = !open;
    this.toggle.setAttribute("aria-expanded", String(open));
  }
}
