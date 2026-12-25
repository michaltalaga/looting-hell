import type { HistoryModel, PastMomentModel } from "../../application/view/viewModel";
import type { Emit } from "./elements";
import { actionButton, el, icon } from "./elements";
import { Tray } from "./tray";
import "./historyTray.css";

const HOURGLASS_ICON = ["M6 3h12", "M6 21h12", "M7 3c0 5 5 6 5 9s-5 4-5 9", "M17 3c0 5-5 6-5 9s5 4 5 9"];
/** The longest name a moment is saved under: what its line in the list holds. */
const LONGEST_NAME = 60;
/** When a moment was, in the player's own time. */
const HAPPENED_AT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * The way back to earlier moments of the campaign: this moment saved under a name, those saved before, how things
 * stood before each battle, and every step so far, folded away. Going anywhere closes it.
 */
export class HistoryTray {
  private readonly tray = new Tray("history");

  render(model: HistoryModel, emit: Emit): HTMLElement {
    const go: Emit = (intent) => {
      this.tray.close();
      emit(intent);
    };
    return this.tray.render(model.heading, [icon(HOURGLASS_ICON, 18)], [saveForm(model.keep, emit), ...(model.kept.length > 0 ? [moments(model.kept, go, "history-kept")] : []), ...(model.battles.length > 0 ? [moments(model.battles, go, "history-battles")] : []), ...(model.earlier.length > 0 ? [el("details", { className: "history-earlier" }, el("summary", {}, model.earlierLabel), moments(model.earlier, go, "history-steps"))] : [])]);
  }
}

function saveForm({ label, name }: HistoryModel["keep"], emit: Emit): HTMLElement {
  const input = el("input", { className: "history-name", attrs: { type: "text", maxlength: String(LONGEST_NAME), "aria-label": "Name of this moment", "data-focus": "history-name" } });
  input.value = name;
  const form = el("form", { className: "history-save" }, input, el("button", { className: "button button-small", attrs: { type: "submit" } }, label));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    emit({ type: "keepMoment", name: input.value });
  });
  return form;
}

function moments(models: readonly PastMomentModel[], emit: Emit, className: string): HTMLElement {
  return el(
    "ul",
    { className: `history-moments ${className}` },
    ...models.map(({ label, at, outcome, actions }) => {
      const buttons = actions.map((action) => {
        const button = actionButton(action, emit, "button button-small button-quiet");
        button.setAttribute("aria-label", `${action.label}: ${label}`);
        return button;
      });
      const when = el("span", { className: "muted small" }, el("span", { className: "history-time" }, HAPPENED_AT.format(at)), outcome ? ` · ${outcome}` : null);
      return el("li", { className: "spread" }, el("span", { className: "history-moment" }, el("span", {}, label), when), el("span", { className: "history-actions" }, ...buttons));
    }),
  );
}
