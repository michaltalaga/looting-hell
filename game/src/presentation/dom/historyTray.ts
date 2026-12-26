import type { HistoryModel } from "../../application/view/viewModel";
import type { Emit } from "./elements";
import { adminMark, adminTray } from "./adminTools";
import { el, HOURGLASS_ICON, icon } from "./elements";
import { foldedMoments, pastMoments } from "./pastMoments";
import "./historyTray.css";

/** The longest name a moment is saved under: what its line in the list holds. */
const LONGEST_NAME = 60;

/**
 * The way back to earlier moments of the campaign: this moment saved under a name, those saved before, how things
 * stood before each battle, and every step so far, folded away. Going anywhere closes it.
 */
export class HistoryTray {
  private readonly tray = adminTray("history");

  render(model: HistoryModel, emit: Emit): HTMLElement {
    const go: Emit = (intent) => {
      this.tray.close();
      emit(intent);
    };
    return this.tray.render(model.heading, [adminMark(), icon(HOURGLASS_ICON, 18)], [saveForm(model.keep, emit), ...(model.kept.length > 0 ? [pastMoments(model.kept, go, "history-kept")] : []), ...(model.battles.length > 0 ? [pastMoments(model.battles, go, "history-battles")] : []), ...(model.earlier.length > 0 ? [foldedMoments(model.earlierLabel, model.earlier, go, "history-steps")] : [])]);
  }
}

function saveForm({ label, name }: HistoryModel["keep"], emit: Emit): HTMLElement {
  const input = el("input", { className: "history-name", attrs: { type: "text", maxlength: String(LONGEST_NAME), "aria-label": "Name of this moment", "data-focus": "history-name" } });
  input.value = name;
  const form = el("form", { className: "history-save" }, input, el("button", { className: "button button-small", attrs: { type: "submit", "data-focus": "history-keep" } }, label));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    emit({ type: "keepMoment", name: input.value });
  });
  return form;
}
