import type { Path } from "../../paths.ts";
import type { BooleanField } from "../../schema.ts";
import { h } from "../dom.ts";
import { followValue, setValue, valueAt } from "../editTarget.ts";
import type { EditTarget } from "../editTarget.ts";
import type { FieldKind } from "./fieldKind.ts";
import { labelled } from "./labelled.ts";

/** Yes or no, as a box to tick. */
export const BOOLEAN: FieldKind<BooleanField> = {
  blank: () => false,
  editor: (field, { target, path }) => labelled(field.label, checkbox(field, target, path), "checkbox-field"),
  input: checkbox,
};

function checkbox(_field: BooleanField, target: EditTarget, path: Path): HTMLInputElement {
  const input = h("input", { attrs: { type: "checkbox" } });
  input.checked = valueAt(target, path) === true;
  input.addEventListener("change", () => setValue(target, path, input.checked));
  followValue(input, target, path, (value) => (input.checked = value === true));
  return input;
}
