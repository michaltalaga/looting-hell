import type { Field, FieldKinds } from "../../schema.ts";
import { BOOLEAN } from "./boolean.ts";
import { CHOICE, REF, SIBLING_REF } from "./choosing.ts";
import { COLOR, COLORS } from "./colour.ts";
import type { FieldKind } from "./fieldKind.ts";
import { FILE } from "./file.ts";
import { GROUP } from "./group.ts";
import { LIST } from "./list.ts";
import { NUMBER } from "./number.ts";
import { REFS } from "./refs.ts";
import { TEXT, TEXTS } from "./text.ts";

/** What the editor does with each kind of field that a schema may have: the one list of them, which misses none of the schema's. */
const FIELD_KINDS: { readonly [Kind in keyof FieldKinds]: FieldKind<FieldKinds[Kind]> } = {
  text: TEXT,
  number: NUMBER,
  boolean: BOOLEAN,
  choice: CHOICE,
  color: COLOR,
  ref: REF,
  refs: REFS,
  siblingRef: SIBLING_REF,
  texts: TEXTS,
  colors: COLORS,
  file: FILE,
  group: GROUP,
  list: LIST,
};

/** What the editor does with a field, by its kind. */
export function kindOf<Kind extends Field>(field: Kind): FieldKind<Kind> {
  return FIELD_KINDS[field.kind] as unknown as FieldKind<Kind>;
}
