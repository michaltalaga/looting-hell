import { asArray, textOf } from "../../json.ts";
import type { Path } from "../../paths.ts";
import type { TextField, TextsField } from "../../schema.ts";
import { button, h } from "../dom.ts";
import { followValue, setValue, valueAt } from "../editTarget.ts";
import type { EditTarget } from "../editTarget.ts";
import { foldable } from "../foldable.ts";
import { sectionKey, sectionsOf } from "../folds.ts";
import { chip } from "../refsEditor.ts";
import type { FieldKind } from "./fieldKind.ts";
import { labelled, titled } from "./labelled.ts";

/** A line or a paragraph. */
export const TEXT: FieldKind<TextField> = {
  blank: () => "",
  editor: (field, { target, path }) => labelled(field.label, textInput(field, target, path)),
  input: textInput,
};

/** A list of words, each with a button that takes it out. */
export const TEXTS: FieldKind<TextsField> = {
  blank: () => [],
  editor: (field, { target, path }) => (field.folded ? foldedTexts(field, target, path) : titled(field.label, textsEditor(field, target, path), "chips-field")),
};

function textInput(field: TextField, target: EditTarget, path: Path): HTMLElement {
  const value = textOf(valueAt(target, path));
  const input = field.long ? h("textarea", { attrs: { rows: "2" } }) : h("input", { attrs: { type: "text" } });
  input.value = value;
  input.disabled = field.readOnly ?? false;
  input.addEventListener("input", () => setValue(target, path, input.value));
  followValue(input, target, path, (now) => (input.value = textOf(now)));
  return input;
}

/** Words folded under their title and how many there are, such as names for new hires. */
function foldedTexts(field: TextsField, target: EditTarget, path: Path): HTMLElement {
  const summary = [h("span", { className: "list-title" }, field.label), h("span", { className: "list-count" }, String(asArray(valueAt(target, path)).length))];
  return foldable(sectionKey(target, path, "texts"), sectionsOf(target), false, "list", summary, textsEditor(field, target, path));
}

function textsEditor(field: TextsField, target: EditTarget, path: Path): HTMLElement {
  const entries = asArray(valueAt(target, path)).map(String);
  const update = (next: readonly string[]) => {
    setValue(target, path, next);
    target.redraw();
  };
  const input = h("input", { attrs: { type: "text", placeholder: "New…", "aria-label": `New entry in ${field.label}` } });
  const add = () => {
    const text = input.value.trim();
    if (text) update([...entries, text]);
  };
  input.addEventListener("keydown", (event) => {
    if ((event as KeyboardEvent).key === "Enter") add();
  });
  return h(
    "div",
    { className: "chips" },
    ...entries.map((entry, index) => chip(entry, () => update(entries.filter((_, i) => i !== index)))),
    input,
    button("Add", add, { className: "small" }),
  );
}
