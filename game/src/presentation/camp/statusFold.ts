import type { StatusModel } from "../../application/view/viewModel";
import type { Emit } from "../dom/elements";
import { WRENCH_ICON, actionButton, el, icon } from "../dom/elements";
import "./statusFold.css";

/**
 * The statuses a fighter can be given by hand, on their card, folded away until asked for. A card is drawn anew after every change and
 * for every fighter, so this remembers whether it was left open.
 */
export class StatusFold {
  private open = false;

  /** The statuses to switch on and off, those the fighter has lit; null where none are offered. */
  render(statuses: readonly StatusModel[], emit: Emit): HTMLElement | null {
    if (statuses.length === 0) return null;
    const summary = el("summary", { attrs: { "data-focus": "statuses" } }, icon(WRENCH_ICON, 16), "Status");
    const fold = el("details", { className: "status-fold", attrs: { "data-testid": "statuses" } }, summary, el("div", { className: "status-choices" }, ...statuses.map((status) => statusButton(status, emit))));
    fold.open = this.open;
    // Heard on the click, not once the fold has opened: by then the card may have been drawn anew.
    summary.addEventListener("click", () => {
      this.open = !fold.open;
    });
    return fold;
  }
}

function statusButton(status: StatusModel, emit: Emit): HTMLButtonElement {
  const button = actionButton(status, emit, "status-choice");
  button.setAttribute("aria-pressed", String(status.isOn));
  return button;
}
