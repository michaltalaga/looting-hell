import type { PastMomentModel } from "../../application/view/viewModel";
import { actionButton, el } from "./elements";
import { withGold } from "./goldText";
import "./debugTools.css";
import "./pastMoments.css";

/** When a moment was, in the player's own time. */
const HAPPENED_AT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Earlier moments of the campaign or of a battle, each with what may be done with it, such as going back there. */
export function pastMoments<I>(models: readonly PastMomentModel<I>[], emit: (intent: I) => void, className: string): HTMLElement {
  return el("ul", { className: `history-moments ${className}` }, ...models.map((model) => pastMoment(model, emit)));
}

/** The same, folded away under this label. */
export function foldedMoments<I>(label: string, models: readonly PastMomentModel<I>[], emit: (intent: I) => void, className: string): HTMLElement {
  return el("details", { className: "history-folded" }, el("summary", {}, label), pastMoments(models, emit, className));
}

function pastMoment<I>({ label, at, outcome, actions }: PastMomentModel<I>, emit: (intent: I) => void): HTMLElement {
  const buttons = actions.map((action) => {
    const button = actionButton(action, emit, "button button-small button-quiet");
    button.setAttribute("aria-label", `${action.label}: ${label}`);
    return button;
  });
  const when = at !== undefined && el("span", { className: "muted small" }, el("span", { className: "history-time" }, HAPPENED_AT.format(at)), ...(outcome ? withGold(` · ${outcome}`) : []));
  return el("li", { className: "spread" }, el("span", { className: "history-moment" }, el("span", {}, ...withGold(label)), when), el("span", { className: "history-actions" }, ...buttons));
}
