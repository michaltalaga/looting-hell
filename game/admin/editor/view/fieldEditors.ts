import { asArray, idOf, isJsonObject, textOf } from "../json.ts";
import type { Json, JsonObject } from "../json.ts";
import type { Path } from "../paths.ts";
import { MemoryOpenSections } from "../openSections.ts";
import type { OpenSections } from "../openSections.ts";
import { isShown } from "../schema.ts";
import type { BooleanField, ChoiceField, ColorField, ColorsField, Field, FileField, GroupField, ListField, NumberField, Option, RecordSchema, RefField, RefsField, RefsPart, SiblingRefField, TextField, TextsField } from "../schema.ts";
import { fileName } from "../sourceFiles.ts";
import { button, h } from "./dom.ts";
import { recordOf, setValue, valueAt } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";
import { foldable } from "./foldable.ts";
import { placeToHash } from "./places.ts";

/** Called as the text naming an item changes, so its heading follows. */
export type TitleChanged = (title: string) => void;

/** An editor for any field: a labelled input of the field's kind, bound to the value at the path, with its hint under it where it has one. */
export function fieldEditor(field: Field, target: EditTarget, path: Path, onTitle?: TitleChanged): HTMLElement {
  const editor = kindEditor(field, target, path, onTitle);
  if (field.hint) editor.append(h("span", { className: "hint" }, field.hint));
  return editor;
}

function kindEditor(field: Field, target: EditTarget, path: Path, onTitle?: TitleChanged): HTMLElement {
  switch (field.kind) {
    case "text":
      return labelled(field.label, textInput(field, target, path, onTitle));
    case "boolean":
      return labelled(field.label, checkbox(field, target, path), "checkbox-field");
    case "color":
      return labelled(field.label, colorInput(field, target, path), "color-field");
    case "refs":
      return field.parts ? h("div", { className: "ref-parts" }, ...field.parts.map((part) => titled(part.label, refsEditor(field, target, path, part), "chips-field"))) : titled(field.label, refsEditor(field, target, path), "chips-field");
    case "texts":
      return field.folded ? foldedTexts(field, target, path) : titled(field.label, textsEditor(field, target, path), "chips-field");
    case "colors":
      return titled(field.label, colorsEditor(field, target, path), "chips-field");
    case "file":
      return h("div", { className: "field file-field" }, h("span", { className: "label" }, field.label), fileEditor(field, target, path));
    case "group":
      return groupEditor(field, target, path);
    case "list":
      return listEditor(field, target, path);
    case "ref":
      return field.buttons ? choiceButtons(field.label, refButtons(field, target), target, path) : labelled(field.label, refSelect(field, target, path));
    case "choice":
      return field.buttons ? choiceButtons(field.label, field.options, target, path) : labelled(field.label, choiceSelect(field, target, path));
    case "number":
      if (field.slider) return slider(field, field.slider, target, path);
      return field.suggest ? suggestedNumber(field, field.suggest, target, path) : labelled(field.label, numberInput(field, target, path));
    default:
      return labelled(field.label, valueInput(field, target, path));
  }
}

/** An input for a field that holds one value, as a table's cell shows it too. */
export function valueInput(field: TextField | NumberField | BooleanField | ChoiceField | ColorField | RefField | SiblingRefField, target: EditTarget, path: Path): HTMLElement {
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

/**
 * The fields of a record, or of an item inside one, but those hidden: the plain ones first, then the
 * advanced ones folded away under Advanced, then the lists that fold under their titles, so the short
 * fields stay together.
 */
export function fieldsEditor(schema: RecordSchema, target: EditTarget, path: Path, onTitle?: TitleChanged): HTMLElement[] {
  const editors = (fields: readonly Field[]) => shownEditors(fields.filter((field) => !field.hidden && !isCover(field)), target, path, schema.titleKey, onTitle, schema.fields);
  const folds = (field: Field) => (field.kind === "list" || field.kind === "texts") && field.folded === true;
  const plain = editors(schema.fields.filter((field) => !field.advanced && !folds(field)));
  const advanced = editors(schema.fields.filter((field) => field.advanced && !folds(field)));
  const folded = editors(schema.fields.filter(folds));
  return [...plain, ...(advanced.length > 0 ? [advancedSection(advanced, target, path)] : []), ...folded];
}

/** Whether a field is its record's main picture, drawn at the top of its page by `coverEditors` rather than among its fields. */
export function isCover(field: Field): field is FileField {
  return field.kind === "file" && field.cover === true;
}

/**
 * A record's main pictures, such as a warband's concept art: each big, with the colours taken from it
 * under it and a button that puts another picture there.
 */
export function coverEditors(schema: RecordSchema, target: EditTarget): HTMLElement[] {
  return schema.fields.filter(isCover).map((field) => {
    const colours = schema.fields.find((candidate): candidate is ColorsField => candidate.kind === "colors" && candidate.fromPicture?.key === field.key);
    return coverEditor(field, colours, target);
  });
}

function coverEditor(field: FileField, colours: ColorsField | undefined, target: EditTarget): HTMLElement {
  const value = valueAt(target, [field.key]);
  const current = typeof value === "string" && value ? value : null;
  const files = target.files ?? null;
  const picture = current && files
    ? h("a", { className: "cover-picture", attrs: { href: files.url(current), target: "_blank", title: "Opens it full size" } }, h("img", { attrs: { src: files.url(current), alt: field.label } }))
    : h("div", { className: "cover-picture none" }, `No ${field.label.toLowerCase()} yet`);
  const swatches = colours ? asArray(valueAt(target, [colours.key])).map((colour) => h("span", { className: "swatch", attrs: { style: `background:${textOf(colour)}`, title: textOf(colour) } })) : [];
  const status = h("span", { className: "file-status", attrs: { role: "status" } });
  return h(
    "section",
    { className: "cover", attrs: { "data-cover": field.key } },
    picture,
    h(
      "div",
      { className: "cover-bar" },
      swatches.length > 0 && h("span", { className: "swatches", attrs: { "data-testid": `colours-${colours?.key ?? ""}` } }, ...swatches),
      swatches.length > 0 && h("span", { className: "hint" }, "Colours taken from the picture"),
      status,
      h("label", { className: "button-like" }, "Upload a picture", filePicker(field, target, [field.key], status)),
    ),
  );
}

function advancedSection(editors: readonly HTMLElement[], target: EditTarget, path: Path): HTMLElement {
  const section = foldable(sectionKey(target, path, "advanced"), sectionsOf(target), false, "advanced", ["Advanced"], ...editors);
  section.setAttribute("data-testid", "advanced");
  return section;
}

/**
 * A folding section's key: its collection and the field keys that lead to it, without items' places,
 * so a section left open on one record is open on the others too.
 */
function sectionKey(target: EditTarget, path: Path, section: string): string {
  return [target.collectionId, ...path.filter((step) => typeof step === "string"), section].join("/");
}

function sectionsOf(target: EditTarget): OpenSections {
  return target.sections ?? new MemoryOpenSections();
}

/**
 * Editors for the fields shown in the object at the path, as the fields they depend on stand now.
 * Changing a field others depend on draws the view again, so they come or go.
 */
function shownEditors(fields: readonly Field[], target: EditTarget, path: Path, titleKey?: string, onTitle?: TitleChanged, siblings: readonly Field[] = fields): HTMLElement[] {
  const holder = valueAt(target, path);
  const object = isJsonObject(holder) ? holder : undefined;
  const depended = new Set(siblings.flatMap((field) => (field.shownWhen ? [field.shownWhen.key] : [])));
  return fields
    .filter((field) => isShown(field, object, siblings))
    .map((field) => {
      const editor = fieldEditor(field, target, [...path, field.key], field.key === titleKey ? onTitle : undefined);
      if (depended.has(field.key)) editor.addEventListener("change", () => target.redraw());
      return editor;
    });
}

function labelled(label: string, input: HTMLElement, className = "field"): HTMLElement {
  return h("label", { className }, h("span", { className: "label" }, label), input);
}

/**
 * Several controls under one title, such as chips each with its button. Not a label: a click on a label
 * presses the first control in it, which would take out the first chip.
 */
function titled(title: string, controls: HTMLElement, className: string): HTMLElement {
  return h("div", { className }, h("span", { className: "label" }, title), controls);
}

/**
 * A group's fields under its title: its numbers as tiles where it asks for them. An optional group has a
 * box in its title that puts it in the record, each value at its lowest, or takes it out.
 */
function groupEditor(field: GroupField, target: EditTarget, path: Path): HTMLElement {
  const present = isJsonObject(valueAt(target, path));
  const numbersOnly = field.fields.every((inner) => inner.kind === "number");
  const look = field.tiles ? " stat-tiles" : numbersOnly ? " numbers" : "";
  const title = field.optional ? h("legend", {}, groupSwitch(field, target, path, present)) : h("legend", {}, field.label);
  const editors = present || !field.optional ? groupFieldEditors(field, target, path) : [];
  return h("fieldset", { className: `group${look}`, attrs: { "data-group": field.key } }, title, ...editors);
}

function groupFieldEditors(field: GroupField, target: EditTarget, path: Path): HTMLElement[] {
  if (!field.tiles) return shownEditors(field.fields, target, path);
  return field.fields.map((inner) => (inner.kind === "number" ? labelled(inner.label, numberInput(inner, target, [...path, inner.key]), "stat-tile") : fieldEditor(inner, target, [...path, inner.key])));
}

/** The box that puts an optional group in its record, or takes it out of it, and draws the view again. */
function groupSwitch(field: GroupField, target: EditTarget, path: Path, present: boolean): HTMLElement {
  const box = h("input", { attrs: { type: "checkbox" } });
  box.checked = present;
  box.addEventListener("change", () => {
    if (box.checked) setValue(target, path, blankGroup(field));
    else removeValue(target, path);
    target.redraw();
  });
  return h("label", { className: "group-switch" }, box, field.label);
}

/** A group with every value at its plainest: numbers at their lowest, the first of a choice, empty words and lists. */
function blankGroup(field: GroupField): JsonObject {
  return Object.fromEntries(field.fields.map((inner) => [inner.key, blankValue(inner)]));
}

function blankValue(field: Field): Json {
  switch (field.kind) {
    case "number":
      return field.min;
    case "boolean":
      return false;
    case "text":
      return "";
    case "choice":
      return field.options[0]?.id ?? "";
    case "group":
      return blankGroup(field);
    case "refs":
    case "texts":
    case "colors":
    case "list":
      return [];
    default:
      return null;
  }
}

/**
 * A number with a suggested value beside it, worked out again after every edit, and a button that puts the
 * suggestion in. The suggestion line sits outside the label, so a click on the label never presses it.
 */
function suggestedNumber(field: NumberField, suggest: NonNullable<NumberField["suggest"]>, target: EditTarget, path: Path): HTMLElement {
  const input = numberInput(field, target, path);
  const words = h("span", { className: "suggestion-words" });
  const use = button("Use", () => {
    setValue(target, path, clamp(suggested(), field));
    input.value = textOf(valueAt(target, path));
    show();
  }, { className: "small", attrs: { "aria-label": `Use the suggested ${field.label.toLowerCase()}` } });
  const line = h("span", { className: "suggestion", attrs: { "data-testid": `suggested-${field.key}` } }, words, use);
  const suggested = () => {
    const holder = valueAt(target, path.slice(0, -1));
    return suggest(isJsonObject(holder) ? holder : {}, target.workspace.snapshot());
  };
  const show = () => {
    const value = suggested();
    const taken = valueAt(target, path) === value;
    words.textContent = taken ? "As suggested" : `Suggested ${value}`;
    use.hidden = taken;
  };
  show();
  // Follows every edit while the field is on the page, and lets go once a redraw has replaced it.
  let shown = false;
  const stop = target.workspace.onChange(() => {
    if (line.isConnected) shown = true;
    else if (shown) return stop();
    show();
  });
  return h("div", { className: "suggested-field" }, labelled(field.label, input), line);
}

/** Takes the value at the path out of the object that holds it. */
function removeValue(target: EditTarget, path: Path): void {
  const key = path.at(-1);
  const holderPath = path.slice(0, -1);
  const holder = valueAt(target, holderPath);
  if (typeof key !== "string" || !isJsonObject(holder)) return;
  setValue(target, holderPath, Object.fromEntries(Object.entries(holder).filter(([name]) => name !== key)));
}

export function textInput(field: TextField, target: EditTarget, path: Path, onTitle?: TitleChanged): HTMLElement {
  const value = textOf(valueAt(target, path));
  const input = field.long ? h("textarea", { attrs: { rows: "2" } }) : h("input", { attrs: { type: "text" } });
  input.value = value;
  input.disabled = field.readOnly ?? false;
  input.addEventListener("input", () => {
    setValue(target, path, input.value);
    onTitle?.(input.value);
  });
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
  return input;
}

/** The multiple of the step nearest the value, without the float noise of the division (0.30000000000000004). */
function roundedTo(value: number, step: number): number {
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Number((Math.round(value / step) * step).toFixed(decimals));
}

function clamp(value: number, field: NumberField): number {
  return Math.min(field.max, Math.max(field.min, value));
}

export function checkbox(_field: BooleanField, target: EditTarget, path: Path): HTMLInputElement {
  const input = h("input", { attrs: { type: "checkbox" } });
  input.checked = valueAt(target, path) === true;
  input.addEventListener("change", () => setValue(target, path, input.checked));
  return input;
}

/** A colour picker, and for an optional colour a box that turns it on and off. */
function colorInput(field: ColorField, target: EditTarget, path: Path): HTMLElement {
  const value = valueAt(target, path);
  const picker = h("input", { attrs: { type: "color", "aria-label": field.label, title: field.label } });
  picker.value = typeof value === "string" ? value : DEFAULT_COLOR;
  picker.addEventListener("input", () => setValue(target, path, picker.value));
  if (!field.optional) return picker;
  const on = h("input", { attrs: { type: "checkbox", "aria-label": `Has ${field.label}` } });
  on.checked = typeof value === "string";
  picker.disabled = !on.checked;
  on.addEventListener("change", () => {
    picker.disabled = !on.checked;
    setValue(target, path, on.checked ? picker.value : null);
  });
  return h("span", { className: "color-pair" }, on, picker);
}

/** What a colour picker starts at before a colour is chosen. */
const DEFAULT_COLOR = "#808080";

/** Colours side by side, each with its picker and a button that takes it out, and one that adds another. */
function colorsEditor(field: ColorsField, target: EditTarget, path: Path): HTMLElement {
  const colors = () => asArray(valueAt(target, path)).map((value) => textOf(value, DEFAULT_COLOR));
  const host = h("span", { className: "chips" });
  const draw = () => {
    const swatches = colors().map((color, index) => {
      const picker = h("input", { attrs: { type: "color", "aria-label": `${field.label} ${index + 1}` } });
      picker.value = color;
      picker.addEventListener("input", () => setValue(target, path, colors().map((old, at) => (at === index ? picker.value : old))));
      const remove = button("×", () => {
        setValue(target, path, colors().filter((_old, at) => at !== index));
        draw();
      }, { attrs: { "aria-label": `Take out ${field.label} ${index + 1}` } });
      return h("span", { className: "chip color-chip" }, picker, remove);
    });
    const add = button("+", () => {
      setValue(target, path, [...colors(), DEFAULT_COLOR]);
      draw();
    }, { attrs: { "aria-label": `Add to ${field.label}` } });
    host.replaceChildren(...swatches, add);
  };
  draw();
  return host;
}

/** The records of a collection as choices, named by their titles; only those a filter lets through, where one is given. */
export function recordChoices(target: EditTarget, collectionId: string, where?: RefField["where"]): Option[] {
  const schema = target.workspace.collection(collectionId)?.schema;
  return target.workspace
    .records(collectionId)
    .filter((record) => !where || record[where.key] === where.value)
    .map((record) => ({ id: idOf(record), label: textOf(schema ? record[schema.titleKey] : undefined, idOf(record)) }));
}

/** Every choice a reference offers: its fixed values first, then the records. */
export function refChoices(field: RefField, target: EditTarget): Option[] {
  return [...(field.extra ?? []), ...recordChoices(target, field.collection, field.where)];
}

function select(choices: readonly Option[], current: string, onPick: (id: string) => void, placeholder: string): HTMLSelectElement {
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
  return select(refChoices(field, target), textOf(valueAt(target, path)), store, field.none ?? "Choose…");
}

function choiceSelect(field: ChoiceField, target: EditTarget, path: Path): HTMLSelectElement {
  return select(field.options, textOf(valueAt(target, path)), (id) => setValue(target, path, id), "Choose…");
}

/** What a reference shown as buttons offers: none first, where it may name no record, as the empty id. */
function refButtons(field: RefField, target: EditTarget): Option[] {
  return [...(field.none === undefined ? [] : [{ id: "", label: field.none }]), ...refChoices(field, target)];
}

/** Every choice as a button in a row under the field's label, the one in use pressed; the empty id is stored as null. */
function choiceButtons(label: string, choices: readonly Option[], target: EditTarget, path: Path): HTMLElement {
  const buttons = choices.map((choice) => ({
    id: choice.id,
    element: button(choice.label, () => {
      setValue(target, path, choice.id === "" ? null : choice.id);
      mark();
      host.dispatchEvent(new Event("change", { bubbles: true }));
    }, { className: "choice" }),
  }));
  const mark = () => {
    const current = textOf(valueAt(target, path));
    for (const { id, element } of buttons) element.setAttribute("aria-pressed", String(id === current));
  };
  const host = h("div", { className: "choices", attrs: { role: "group", "aria-label": label } }, ...buttons.map(({ element }) => element));
  mark();
  return titled(label, host, "choices-field");
}

/** A number slid between two named ends. */
function slider(field: NumberField, ends: NonNullable<NumberField["slider"]>, target: EditTarget, path: Path): HTMLElement {
  const input = h("input", { attrs: { type: "range", min: String(field.min), max: String(field.max), step: String(field.step ?? 1), "aria-label": field.label } });
  input.value = textOf(valueAt(target, path), String(field.min));
  input.addEventListener("input", () => setValue(target, path, clamp(Number(input.value), field)));
  return labelled(field.label, h("span", { className: "slider" }, h("span", {}, ends.low), input, h("span", {}, ends.high)), "field slider-field");
}

function siblingSelect(field: SiblingRefField, target: EditTarget, path: Path): HTMLSelectElement {
  const items = asArray(recordOf(target)?.[field.list]).filter(isJsonObject);
  const choices = items.map((item) => ({ id: idOf(item), label: textOf(item["name"], idOf(item)) }));
  return select(choices, textOf(valueAt(target, path)), (id) => setValue(target, path, id), "Choose…");
}

/** The id a reference holds: the entry itself, or its object's key. */
export function referencedId(field: RefsField, entry: Json): string {
  if (!field.objectKey) return textOf(entry);
  return isJsonObject(entry) ? textOf(entry[field.objectKey]) : "";
}

/**
 * References shown as chips, or as cards where the part asks, each removable, with a list to add one
 * more. A part shows and offers only its own records, and keeps the rest of the list as it is.
 */
function refsEditor(field: RefsField, target: EditTarget, path: Path, part?: RefsPart): HTMLElement {
  const entries = asArray(valueAt(target, path));
  const idIn = (entry: Json) => referencedId(field, entry);
  const records = new Map(target.workspace.records(field.collection).map((record) => [idOf(record), record]));
  const taken = (id: string) => !part || takesRecord(part, records.get(id));
  const choices = recordChoices(target, field.collection).filter((choice) => taken(choice.id));
  const labelOf = (id: string) => recordChoices(target, field.collection).find((choice) => choice.id === id)?.label ?? `${id} (missing)`;
  const update = (next: readonly Json[]) => {
    setValue(target, path, next);
    target.redraw();
  };
  const shown = entries.map((entry, index) => ({ id: idIn(entry), index })).filter(({ id }) => taken(id));
  const removeAt = (index: number) => () => update(entries.filter((_, i) => i !== index));
  const unused = choices.filter((choice) => !entries.some((entry) => idIn(entry) === choice.id));
  const adder = select(unused, "", (id) => update([...entries, field.objectKey ? { [field.objectKey]: id } : id]), "Add…");
  adder.setAttribute("aria-label", `Add to ${part?.label ?? field.label}`);
  if (part?.cards) {
    const cards = shown.map(({ id, index }) => refCard(field.collection, part.cards ?? "", target, id, labelOf(id), records.get(id), removeAt(index)));
    return h("div", { className: "ref-cards" }, ...cards, unused.length > 0 && adder);
  }
  const chips = shown.map(({ id, index }) => {
    const record = records.get(id);
    return chip(labelOf(id), removeAt(index), record && field.note?.(record));
  });
  return h("div", { className: "chips" }, ...chips, unused.length > 0 && adder);
}

/** Whether a part of a field of references shows a record: one that has, or lacks, a value at its key. A missing record lacks every value. */
function takesRecord(part: RefsPart, record: JsonObject | undefined): boolean {
  const value = record?.[part.only.key];
  return (value !== undefined && value !== null) === part.only.has;
}

/**
 * A referenced record as a card: its name, which opens it, a button that takes it out, and the numbers
 * of its group field the reference names, each under its label, as a weapon's are shown on a fighter.
 */
function refCard(collectionId: string, key: string, target: EditTarget, id: string, label: string, record: JsonObject | undefined, onRemove: () => void): HTMLElement {
  const group = target.workspace.collection(collectionId)?.schema.fields.find((candidate): candidate is GroupField => candidate.kind === "group" && candidate.key === key);
  const values = record?.[key];
  const numbers = (group?.fields ?? []).filter((inner): inner is NumberField => inner.kind === "number");
  const tiles = numbers.map((inner) => h("span", { className: "stat-tile" }, h("span", { className: "label" }, inner.label), h("span", { className: "value" }, isJsonObject(values) ? textOf(values[inner.key], "–") : "–")));
  return h(
    "article",
    { className: "ref-card", attrs: { "data-ref": id } },
    h(
      "header",
      {},
      h("a", { attrs: { href: placeToHash({ kind: "record", collection: collectionId, id }), title: `Opens ${label}` } }, label),
      button("×", onRemove, { className: "chip-remove", attrs: { "aria-label": `Remove ${label}` } }),
    ),
    h("div", { className: "stat-tiles" }, ...tiles),
  );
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

/**
 * A file: its name, as a picture where the field says so, a way to pick another from the computer,
 * which is kept with the sources at once, and a way to clear it.
 */
function fileEditor(field: FileField, target: EditTarget, path: Path): HTMLElement {
  const value = valueAt(target, path);
  const current = typeof value === "string" && value ? value : null;
  const files = target.files ?? null;
  const status = h("span", { className: "file-status", attrs: { role: "status" } });
  const picker = filePicker(field, target, path, status);
  const clear = button("Remove", () => {
    setValue(target, path, null);
    target.redraw();
  }, { className: "small", attrs: { "aria-label": `Remove the ${field.label.toLowerCase()} file` } });
  return h(
    "div",
    { className: "file" },
    field.picture && current && files ? h("img", { className: "file-picture", attrs: { src: files.url(current), alt: fileName(current) } }) : null,
    h("span", { className: current ? "file-name" : "file-name none", attrs: { "data-testid": `file-${field.key}` } }, current ? fileName(current) : "None"),
    picker,
    current && clear,
    status,
  );
}

/** Picks a file from the computer, which is kept with the sources at once and goes into the field. */
function filePicker(field: FileField, target: EditTarget, path: Path, status: HTMLElement): HTMLInputElement {
  const files = target.files ?? null;
  const picker = h("input", { attrs: { type: "file", accept: field.accept.join(","), "aria-label": `Choose the ${field.label.toLowerCase()} file` } });
  picker.disabled = !files;
  picker.addEventListener("change", () => {
    const file = picker.files?.[0];
    if (!file || !files) return;
    status.textContent = "Adding…";
    files.add(target.collectionId, target.recordId, file, file.name).then(
      (kept) => {
        setValue(target, path, kept);
        target.onFileSet?.(path, kept);
        target.redraw();
      },
      (error: unknown) => (status.textContent = `Not added: ${error instanceof Error ? error.message : String(error)}`),
    );
  });
  return picker;
}

function chip(label: string, onRemove: () => void, note?: string): HTMLElement {
  return h("span", { className: "chip" }, label, note && h("span", { className: "chip-note" }, note), button("×", onRemove, { className: "chip-remove", attrs: { "aria-label": `Remove ${label}` } }));
}

/** A list of items, each a card with its fields and a Remove button, and a way to add a named one. */
function listEditor(field: ListField, target: EditTarget, path: Path): HTMLElement {
  const { label, itemLabel, item: schema } = field;
  // Items are edited in place without drawing again, so adding and removing read the list as it is now.
  const current = () => asArray(valueAt(target, path)).filter(isJsonObject);
  const update = (change: (items: readonly JsonObject[]) => readonly JsonObject[]) => {
    setValue(target, path, change(current()));
    target.redraw();
  };
  const cards = current().map((item, index) => {
    const title = h("h4", {}, textOf(item[schema.titleKey]));
    const remove = button("Remove", () => update((items) => items.filter((_, i) => i !== index)), { className: "small danger", attrs: { "aria-label": `Remove ${textOf(item[schema.titleKey], itemLabel)}` } });
    const rename = (text: string) => {
      title.textContent = text;
      remove.setAttribute("aria-label", `Remove ${text}`);
    };
    return h(
      "article",
      { className: "item", attrs: { "data-item": idOf(item) || String(index) } },
      h("header", {}, title, remove),
      ...(target.itemPanels?.(path, item) ?? []),
      h("div", { className: "item-fields" }, ...fieldsEditor(schema, target, [...path, index], rename)),
    );
  });
  const summary = [h("span", { className: "list-title" }, label), h("span", { className: "list-count" }, String(cards.length))];
  return foldable(sectionKey(target, path, "list"), sectionsOf(target), field.folded !== true, "list", summary, h("div", { className: "items" }, ...cards), adder(itemLabel, (name) => update((items) => [...items, schema.blank(items, name)])));
}

/** A name box and a button that adds an item of that name. */
export function adder(itemLabel: string, onAdd: (name: string) => void): HTMLElement {
  const input = h("input", { attrs: { type: "text", placeholder: `New ${itemLabel}`, "aria-label": `Name of the new ${itemLabel}` } });
  const add = () => {
    const name = input.value.trim();
    if (name) onAdd(name);
  };
  input.addEventListener("keydown", (event) => {
    if ((event as KeyboardEvent).key === "Enter") add();
  });
  return h("div", { className: "adder" }, input, button("Add", add, { className: "small", attrs: { "aria-label": `Add the new ${itemLabel}` } }));
}
