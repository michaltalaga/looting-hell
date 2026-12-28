import type { FileField } from "../../schema.ts";
import { h } from "../dom.ts";
import { fileEditor } from "../fileInputs.ts";
import type { FieldKind } from "./fieldKind.ts";

/** A file kept with the content's sources. */
export const FILE: FieldKind<FileField> = {
  blank: () => null,
  editor: (field, { target, path }) => h("div", { className: "field file-field" }, h("span", { className: "label" }, field.label), fileEditor(field, target, path)),
};
