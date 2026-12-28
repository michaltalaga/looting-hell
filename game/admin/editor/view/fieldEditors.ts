import { isSameJson } from "../json.ts";
import type { Json } from "../json.ts";
import type { Path } from "../paths.ts";
import { headingField, isCover, isShown, lookedAt } from "../schema.ts";
import type { Field, RecordSchema } from "../schema.ts";
import { h } from "./dom.ts";
import { besideGroup } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";
import { placeAt } from "./fieldPlace.ts";
import { foldable } from "./foldable.ts";
import { sectionKey, sectionsOf } from "./folds.ts";
import type { FieldSpot, InnerFields, ValueInput } from "./kinds/fieldKind.ts";
import { kindOf } from "./kinds/fieldKinds.ts";

/** What fields that hold others ask of them, asked of each by its kind. */
const INNER: InnerFields = { blank: blankValue, input: inputOf, editor: fieldEditor, editors: shownEditors, ofItem: fieldsEditor };

/** An editor for any field, as its kind draws it, with its hint under it where it has one. */
export function fieldEditor(field: Field, spot: FieldSpot): HTMLElement {
  const editor = kindOf(field).editor(field, spot, INNER);
  if (field.hint) editor.append(h("span", { className: "hint" }, field.hint));
  return editor;
}

/** What sets a field's value where one input does, as in a table's cell; null for any other. */
export function inputOf(field: Field): ValueInput | null {
  const { input } = kindOf(field);
  return input ? (target, path) => input(field, target, path) : null;
}

/** A field's plainest value, for a record that has none there yet: numbers at nothing, or as near to it as they may be, the first of a choice, empty words and lists. */
export function blankValue(field: Field): Json {
  return kindOf(field).blank(field, INNER);
}

/** A record's fields, or an item's, as its page lays them out: those in plain sight, and those folded away after them. */
export interface LaidOutFields {
  readonly plain: readonly HTMLElement[];
  /** Advanced, then the lists that fold under their titles. */
  readonly folded: readonly HTMLElement[];
}

/**
 * The fields of a record, or of an item inside one: the plain ones first, then the advanced ones folded
 * away under Advanced, then the lists that fold under their titles, so the short fields stay together.
 * Left out are those hidden, the one its heading renames, and those kept beside its picture or made file.
 */
export function fieldsEditor(schema: RecordSchema, target: EditTarget, path: Path): HTMLElement[] {
  const { plain, folded } = layOutFields(schema, target, path);
  return [...plain, ...folded];
}

/** The same fields, only those asked for, in the two parts a page may put something between. */
export function layOutFields(schema: RecordSchema, target: EditTarget, path: Path, isAsked: (field: Field) => boolean = () => true): LaidOutFields {
  const shown = schema.fields.filter((field) => !field.beside && !isCover(field) && field !== headingField(schema) && isAsked(field));
  const editors = (fields: readonly Field[]) => shownEditors(fields, target, path, schema.fields);
  const folds = (field: Field) => (field.kind === "list" || field.kind === "texts") && field.folded === true;
  const advanced = editors(shown.filter((field) => field.advanced));
  return {
    plain: editors(shown.filter((field) => !field.advanced && !folds(field))),
    folded: [...(advanced.length > 0 ? [advancedSection(advanced, target, path)] : []), ...editors(shown.filter((field) => !field.advanced && folds(field)))],
  };
}

/** The fields kept beside a record's main picture or its made file. */
export function fieldsBeside(schema: RecordSchema, target: EditTarget, what: "cover" | "made"): HTMLElement[] {
  return shownEditors(schema.fields.filter((field) => field.beside === what), target, [], schema.fields);
}

function advancedSection(editors: readonly HTMLElement[], target: EditTarget, path: Path): HTMLElement {
  const section = foldable(sectionKey(target, path, "advanced"), sectionsOf(target), false, "advanced", ["Advanced"], h("div", { className: "advanced-fields" }, ...editors));
  section.setAttribute("data-testid", "advanced");
  return section;
}

/**
 * Editors for the fields shown in the object at the path, as the fields they depend on stand now; none for those hidden.
 * Changing a field others depend on, or whose choices do, draws the view again, so they come or go; so does one that
 * changed what stands beside its group, as that is shown elsewhere on the page.
 */
export function shownEditors(fields: readonly Field[], target: EditTarget, path: Path, siblings: readonly Field[] = fields): HTMLElement[] {
  const place = placeAt(target, path, siblings);
  const beside = besideGroup(target);
  return fields
    .filter((field) => !field.hidden && isShown(field, place))
    .map((field) => {
      const editor = fieldEditor(field, { target, path: [...path, field.key], place });
      const isLookedAt = decides(field, target, path, siblings);
      // A group's own fields tell of this themselves.
      const hasChangedBeside = () => field.kind !== "group" && !isSameJson(besideGroup(target), beside);
      editor.addEventListener("change", () => {
        if (isLookedAt || hasChangedBeside()) target.redraw();
      });
      return editor;
    });
}

/** Whether what else is on the page depends on a field: a field beside it, or another of the groups of the record, or of the part of it that stands apart, or a field in one. */
function decides(field: Field, target: EditTarget, path: Path, siblings: readonly Field[]): boolean {
  if (lookedAt(siblings).some((looked) => looked.in === "" && looked.key === field.key)) return true;
  const whole = target.within ?? { path: [], fields: target.workspace.collection(target.collectionId)?.schema.fields ?? [] };
  const all = whole.fields.flatMap((candidate) => (candidate.kind === "group" ? [candidate, ...candidate.fields] : [candidate]));
  return path.length === whole.path.length + 1 && lookedAt(all).some((looked) => looked.in === path.at(-1) && looked.key === field.key);
}
