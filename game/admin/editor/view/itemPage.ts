import { textOf } from "../json.ts";
import type { JsonObject } from "../json.ts";
import type { Path } from "../paths.ts";
import { headingField } from "../schema.ts";
import type { ListField } from "../schema.ts";
import { h } from "./dom.ts";
import type { EditTarget } from "./editTarget.ts";
import { fieldsEditor } from "./fieldEditors.ts";
import { heading } from "./rename.ts";

/** An item of one of a record's lists on a page of its own, such as one fighter type of a warband: its name, then the same fields as on its card. */
export function itemPage({ item: schema, itemLabel }: ListField, target: EditTarget, path: Path, item: JsonObject): HTMLElement {
  const title = heading(textOf(item[schema.titleKey], itemLabel), headingField(schema), target, path);
  return h("div", { className: "view", attrs: { "data-record": `${target.collectionId}/${target.recordId}` } }, title, h("div", { className: "record-fields" }, ...fieldsEditor(schema, target, path)));
}
