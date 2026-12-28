import { asArray } from "../../json.ts";
import type { Json } from "../../json.ts";
import type { RefsField } from "../../schema.ts";
import { h } from "../dom.ts";
import type { EditTarget } from "../editTarget.ts";
import { recordChoices } from "../references.ts";
import { referencedId, refsEditor } from "../refsEditor.ts";
import type { FieldKind } from "./fieldKind.ts";
import { titled } from "./labelled.ts";

/** Several records of a collection, all under one title or part by part. */
export const REFS: FieldKind<RefsField> = {
  blank: () => [],
  editor: (field, { target, path }) => {
    if (!field.parts) return titled(field.label, refsEditor(field, target, path), "chips-field");
    return h("div", { className: "ref-parts" }, ...field.parts.map((part) => titled(part.label, refsEditor(field, target, path, part), "chips-field")));
  },
  inWords: namesOf,
};

/** References by the names of what they refer to. */
function namesOf(field: RefsField, value: Json | undefined, target: EditTarget): string {
  const choices = recordChoices(target, field.collection);
  return asArray(value)
    .map((entry) => referencedId(field, entry))
    .map((id) => choices.find((choice) => choice.id === id)?.label ?? id)
    .join(", ");
}
