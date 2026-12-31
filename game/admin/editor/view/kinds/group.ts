import { isJsonObject } from "../../json.ts";
import type { Path } from "../../paths.ts";
import type { GroupField } from "../../schema.ts";
import { h } from "../dom.ts";
import { setValue, valueAt } from "../editTarget.ts";
import type { EditTarget } from "../editTarget.ts";
import { apart, placeAt } from "../fieldPlace.ts";
import { foldable } from "../foldable.ts";
import { sectionKey, sectionsOf } from "../folds.ts";
import type { FieldKind, FieldSpot, InnerFields } from "./fieldKind.ts";
import { labelled } from "./labelled.ts";

/** An object with fields of its own. */
export const GROUP: FieldKind<GroupField> = {
  blank: ({ fields, startsAs }, inner) => startsAs ?? Object.fromEntries(fields.map((field) => [field.key, inner.blank(field)])),
  editor: groupEditor,
};

/**
 * A group's fields under its title: its numbers as tiles where it asks for them, or all of them folded away. An
 * optional group has a box in its title that puts it in the record, as it starts, or takes it out.
 */
function groupEditor(field: GroupField, { target, path }: FieldSpot, inner: InnerFields): HTMLElement {
  if (field.folded) return foldedGroup(field, target, path, inner);
  const present = isJsonObject(valueAt(target, path));
  const numbersOnly = field.fields.every((each) => each.kind === "number");
  const look = field.tiles ? " stat-tiles" : numbersOnly ? " numbers" : "";
  const title = field.optional ? h("legend", {}, groupSwitch(field, target, path, present, inner)) : h("legend", {}, field.label);
  const editors = present || !field.optional ? groupFieldEditors(field, target, path, inner) : [];
  return h("fieldset", { className: `group${look}`, attrs: { "data-group": field.key } }, title, ...editors);
}

function foldedGroup(field: GroupField, target: EditTarget, path: Path, inner: InnerFields): HTMLElement {
  const section = foldable(sectionKey(target, path, "group"), sectionsOf(target), false, "list group-fold", [h("span", { className: "list-title" }, field.label)], h("div", { className: "group-fields" }, ...groupFieldEditors(field, target, path, inner)));
  section.setAttribute("data-group", field.key);
  return section;
}

function groupFieldEditors(field: GroupField, target: EditTarget, path: Path, inner: InnerFields): readonly HTMLElement[] {
  if (field.apart) return inner.editors(field.fields, apart(field, target, path), path);
  if (!field.tiles) return inner.editors(field.fields, target, path);
  const place = placeAt(target, path, field.fields);
  return field.fields.map((each) => {
    const input = each.kind === "number" ? inner.input(each) : null;
    const own = [...path, each.key];
    return input ? labelled(each.label, input(target, own), "stat-tile") : inner.editor(each, { target, path: own, place });
  });
}

/** The box that puts an optional group in its record, or takes it out of it, and draws the view again. */
function groupSwitch(field: GroupField, target: EditTarget, path: Path, present: boolean, inner: InnerFields): HTMLElement {
  const box = h("input", { attrs: { type: "checkbox" } });
  box.checked = present;
  box.addEventListener("change", () => {
    if (box.checked) setValue(target, path, inner.blank(field));
    else removeValue(target, path);
    target.redraw();
  });
  return h("label", { className: "group-switch" }, box, field.label);
}

/** Takes the value at the path out of the object that holds it. */
function removeValue(target: EditTarget, path: Path): void {
  const key = path.at(-1);
  const holderPath = path.slice(0, -1);
  const holder = valueAt(target, holderPath);
  if (typeof key !== "string" || !isJsonObject(holder)) return;
  setValue(target, holderPath, Object.fromEntries(Object.entries(holder).filter(([name]) => name !== key)));
}
