import { asArray, idOf, isJsonObject, textOf } from "../json.ts";
import type { Json } from "../json.ts";
import type { Path } from "../paths.ts";
import { fieldAt, isPutAway, titleOf } from "../schema.ts";
import type { BooleanField, ChoiceField, ColorField, Field, NumberField, Option, RefField, SiblingRefField, TextField } from "../schema.ts";
import { h } from "./dom.ts";
import { followValue, recordOf, setValue, valueAt } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";

/** A field that holds one value, which one input sets. */
export type ValueField = TextField | NumberField | BooleanField | ChoiceField | ColorField | RefField | SiblingRefField;

const VALUE_KINDS: readonly Field["kind"][] = ["text", "number", "boolean", "choice", "color", "ref", "siblingRef"];

export function isValueField(field: Field): field is ValueField {
  return VALUE_KINDS.includes(field.kind);
}

/** An input for a field that holds one value, as a table's cell shows it too. */
export function valueInput(field: ValueField, target: EditTarget, path: Path): HTMLElement {
  switch (field.kind) {
    case "text":
      return textInput(field, target, path);
    case "number":
      return numberInput(field, target, path);
    case "boolean":
      return checkbox(field, target, path);
    case "choice":
      return choiceSelect(field, target, path);
    case "color":
      return colorInput(field, target, path);
    case "ref":
      return refSelect(field, target, path);
    case "siblingRef":
      return siblingSelect(field, target, path);
  }
}

function textInput(field: TextField, target: EditTarget, path: Path): HTMLElement {
  const value = textOf(valueAt(target, path));
  const input = field.long ? h("textarea", { attrs: { rows: "2" } }) : h("input", { attrs: { type: "text" } });
  input.value = value;
  input.disabled = field.readOnly ?? false;
  input.addEventListener("input", () => setValue(target, path, input.value));
  followValue(input, target, path, (now) => (input.value = textOf(now)));
  return input;
}

export function numberInput(field: NumberField, target: EditTarget, path: Path): HTMLInputElement {
  const step = field.step ?? 1;
  const input = h("input", { className: "num", attrs: { type: "number", min: String(field.min), max: String(field.max), step: String(step) } });
  input.value = textOf(valueAt(target, path), String(field.min));
  input.addEventListener("input", () => {
    const typed = Number(input.value);
    if (input.value.trim() !== "" && Number.isFinite(typed)) setValue(target, path, clamp(roundedTo(typed, step), field));
  });
  input.addEventListener("change", () => {
    input.value = textOf(valueAt(target, path), String(field.min));
  });
  followValue(input, target, path, (value) => (input.value = textOf(value, String(field.min))));
  return input;
}

/** The multiple of the step nearest the value, without the float noise of the division (0.30000000000000004). */
function roundedTo(value: number, step: number): number {
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Number((Math.round(value / step) * step).toFixed(decimals));
}

/** The value kept between the field's ends. */
export function clamp(value: number, field: NumberField): number {
  return Math.min(field.max, Math.max(field.min, value));
}

function checkbox(_field: BooleanField, target: EditTarget, path: Path): HTMLInputElement {
  const input = h("input", { attrs: { type: "checkbox" } });
  input.checked = valueAt(target, path) === true;
  input.addEventListener("change", () => setValue(target, path, input.checked));
  followValue(input, target, path, (value) => (input.checked = value === true));
  return input;
}

/** A colour picker, and for an optional colour a box that turns it on and off. */
function colorInput(field: ColorField, target: EditTarget, path: Path): HTMLElement {
  const shown = (stored: Json | undefined) => (stored === undefined ? field.unset : stored);
  const value = shown(valueAt(target, path));
  const picker = h("input", { attrs: { type: "color", "aria-label": field.label, title: field.label } });
  picker.value = typeof value === "string" ? value : DEFAULT_COLOR;
  picker.addEventListener("input", () => setValue(target, path, picker.value));
  followValue(picker, target, path, (stored) => (picker.value = textOf(shown(stored), picker.value)));
  if (!field.optional) return picker;
  const on = h("input", { attrs: { type: "checkbox", "aria-label": `Has ${field.label}` } });
  on.checked = typeof value === "string";
  picker.disabled = !on.checked;
  on.addEventListener("change", () => {
    picker.disabled = !on.checked;
    setValue(target, path, on.checked ? picker.value : null);
  });
  followValue(on, target, path, (stored) => (picker.disabled = !(on.checked = typeof shown(stored) === "string")));
  return h("span", { className: "color-pair" }, on, picker);
}

/** What a colour picker starts at before a colour is chosen. */
export const DEFAULT_COLOR = "#808080";

/** The records of a collection as choices, named by their titles and in their order; only those a filter lets through, where one is given. */
export function recordChoices(target: EditTarget, collectionId: string, where?: RefField["where"]): Option[] {
  const schema = target.workspace.collection(collectionId)?.schema;
  return target.workspace
    .records(collectionId)
    .filter((record) => !where || record[where.key] === where.value)
    .map((record) => ({ id: idOf(record), label: schema ? titleOf(schema, record) : idOf(record) }))
    .toSorted((a, b) => a.label.localeCompare(b.label, "en"));
}

/** The same choices but for the records put away, which only where one is chosen already (`current`) is still named. */
export function offeredChoices(target: EditTarget, collectionId: string, where?: RefField["where"], current = ""): Option[] {
  const collection = target.workspace.collection(collectionId);
  const away = new Set(target.workspace.records(collectionId).filter((record) => isPutAway(collection, record)).map(idOf));
  return recordChoices(target, collectionId, where).filter(({ id }) => id === current || !away.has(id));
}

/** Every choice a reference offers: its fixed values first, then the records. */
export function refChoices(field: RefField, target: EditTarget, current: string): Option[] {
  const content = target.workspace.snapshot();
  const isOffered = (id: string) => !field.offers || target.workspace.records(field.collection).some((record) => idOf(record) === id && field.offers?.(record, content));
  return [...(field.extra ?? []), ...offeredChoices(target, field.collection, field.where, current).filter(({ id }) => id === current || isOffered(id))];
}

/** A list to pick one of the choices from, with words for none; a value no choice has stays, marked as missing. */
export function select(choices: readonly Option[], current: string, onPick: (id: string) => void, placeholder: string): HTMLSelectElement {
  const known = choices.some((choice) => choice.id === current);
  const element = h(
    "select",
    { on: { change: () => onPick(element.value) } },
    h("option", { attrs: { value: "" } }, placeholder),
    ...(current && !known ? [h("option", { attrs: { value: current } }, `${current} (missing)`)] : []),
    ...choices.map((choice) => h("option", { attrs: { value: choice.id } }, choice.label)),
  );
  element.value = current;
  return element;
}

function refSelect(field: RefField, target: EditTarget, path: Path): HTMLSelectElement {
  const store = (id: string) => setValue(target, path, id === "" && field.none !== undefined ? null : id);
  const current = textOf(valueAt(target, path));
  return followed(select(refChoices(field, target, current), current, store, field.none ?? "Choose…"), target, path);
}

function choiceSelect(field: ChoiceField, target: EditTarget, path: Path): HTMLSelectElement {
  return followed(select(field.options, textOf(valueAt(target, path)), (id) => setValue(target, path, id), "Choose…"), target, path);
}

function siblingSelect(field: SiblingRefField, target: EditTarget, path: Path): HTMLSelectElement {
  const schema = target.workspace.collection(target.collectionId)?.schema;
  const list = schema && fieldAt(schema, field.list);
  const items = asArray(recordOf(target)?.[field.list]).filter(isJsonObject);
  const choices = items.map((item) => ({ id: idOf(item), label: list?.kind === "list" ? titleOf(list.item, item) : idOf(item) }));
  return followed(select(choices, textOf(valueAt(target, path)), (id) => setValue(target, path, id), "Choose…"), target, path);
}

/** The same list, which shows the value at the path when it is changed elsewhere. */
function followed(list: HTMLSelectElement, target: EditTarget, path: Path): HTMLSelectElement {
  followValue(list, target, path, (value) => (list.value = textOf(value)));
  return list;
}
