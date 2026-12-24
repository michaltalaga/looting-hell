import { textOf } from "../json.ts";
import type { Path } from "../paths.ts";
import { offeredBy, standsAt } from "../schema.ts";
import type { Choice, ChoiceField, Field, Place, RefField } from "../schema.ts";
import { button, h } from "./dom.ts";
import { followValue, setValue, valueAt } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";
import { refChoices } from "./valueInputs.ts";

/** A field that offers one of several things. */
type ChoosingField = ChoiceField | RefField;

/** Whether a field shows all it offers, as buttons. */
export function isInButtons(field: Field): field is ChoosingField {
  return (field.kind === "choice" || field.kind === "ref") && field.buttons === true;
}

/** The id of what a field stands at; empty where that is nothing. */
export function chosenId(field: ChoosingField, target: EditTarget, path: Path, place: Place): string {
  return textOf(field.kind === "choice" ? standsAt(field, place) : valueAt(target, path));
}

/** What a field offers now: a reference none first, where it may name no record, as the empty id. */
export function choicesNow(field: ChoosingField, target: EditTarget, path: Path, place: Place): readonly Choice[] {
  if (field.kind === "choice") return offeredBy(field, place);
  return [...(field.none === undefined ? [] : [{ id: "", label: field.none, empty: true }]), ...refChoices(field, target, chosenId(field, target, path, place))];
}

/** Every choice as a button in a row, the one in use pressed, those of one kind together after its name; the empty id is stored as null. `chosen` says which is in use. */
export function choiceButtons(label: string, choices: readonly Choice[], chosen: () => string, target: EditTarget, path: Path): HTMLElement {
  const buttons = choices.map((choice) => ({
    id: choice.id,
    element: button(choice.label, () => {
      if (textOf(valueAt(target, path)) === choice.id) return;
      setValue(target, path, choice.id === "" ? null : choice.id);
      mark();
      host.dispatchEvent(new Event("change", { bubbles: true }));
    }, { className: "choice" }),
  }));
  const mark = () => {
    const used = chosen();
    for (const { id, element } of buttons) element.setAttribute("aria-pressed", String(id === used));
  };
  const kinds = [...new Set(choices.map((choice) => choice.under))];
  const rows = kinds.map((kind) => {
    const alike = buttons.filter((_button, place) => choices[place]?.under === kind).map(({ element }) => element);
    return kind === undefined ? alike : [h("span", { className: "choices-kind" }, h("span", {}, kind), ...alike)];
  });
  const host = h("div", { className: "choices", attrs: { role: "group", "aria-label": label } }, ...rows.flat());
  mark();
  followValue(host, target, path, mark);
  return host;
}
