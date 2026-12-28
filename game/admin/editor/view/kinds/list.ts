import type { ListField } from "../../schema.ts";
import { listEditor } from "../listEditor.ts";
import type { FieldKind } from "./fieldKind.ts";

/** Objects, each edited like a record. */
export const LIST: FieldKind<ListField> = {
  blank: () => [],
  editor: (field, { target, path }, inner) => listEditor(field, target, path, inner),
};
