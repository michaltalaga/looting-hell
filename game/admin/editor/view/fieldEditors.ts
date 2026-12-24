import { blankGroup } from "../blank.ts";
import { asArray, isJsonObject, textOf } from "../json.ts";
import type { Path } from "../paths.ts";
import { placeToHash } from "../places.ts";
import { headingField, isCover, isShown, lookedAt, offeredBy, standsAt } from "../schema.ts";
import type { Choice, ChoiceField, ColorsField, Field, GroupField, NumberField, Option, Place, RecordSchema, RefField, TextsField } from "../schema.ts";
import { button, h } from "./dom.ts";
import { followWhileShown, recordOf, setValue, valueAt } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";
import { fileEditor } from "./fileInputs.ts";
import { foldable } from "./foldable.ts";
import { sectionKey, sectionsOf } from "./folds.ts";
import { listEditor } from "./listEditor.ts";
import { chip, refsEditor } from "./refsEditor.ts";
import { DEFAULT_COLOR, clamp, numberInput, refChoices, select, valueInput } from "./valueInputs.ts";

/** An editor for any field: a labelled input of the field's kind, bound to the value at the path, with its hint under it where it has one. `place` is where the field is. */
export function fieldEditor(field: Field, target: EditTarget, path: Path, place: Place): HTMLElement {
  const editor = kindEditor(field, target, path, place);
  if (field.hint) editor.append(h("span", { className: "hint" }, field.hint));
  return editor;
}

function kindEditor(field: Field, target: EditTarget, path: Path, place: Place): HTMLElement {
  switch (field.kind) {
    case "boolean":
      return labelled(field.label, valueInput(field, target, path), "checkbox-field");
    case "color":
      return labelled(field.label, valueInput(field, target, path), "color-field");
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
      return listEditor(field, target, path, fieldsEditor);
    case "ref":
      return field.buttons ? choiceButtons(field.label, refButtons(field, target, textOf(valueAt(target, path))), textOf(valueAt(target, path)), target, path) : field.opens ? openedRef(field, target, path) : labelled(field.label, valueInput(field, target, path));
    case "choice":
      return choiceEditor(field, target, path, place);
    case "number":
      if (field.slider) return slider(field, field.slider, target, path);
      return field.suggest ? suggestedNumber(field, field.suggest, target, path) : labelled(field.label, numberInput(field, target, path));
    default:
      return labelled(field.label, valueInput(field, target, path));
  }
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
  const advanced = editors(shown.filter((field) => field.advanced && !folds(field)));
  return {
    plain: editors(shown.filter((field) => !field.advanced && !folds(field))),
    folded: [...(advanced.length > 0 ? [advancedSection(advanced, target, path)] : []), ...editors(shown.filter(folds))],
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
 * Changing a field others depend on, or whose choices do, draws the view again, so they come or go.
 */
function shownEditors(fields: readonly Field[], target: EditTarget, path: Path, siblings: readonly Field[] = fields): HTMLElement[] {
  const place = placeAt(target, path, siblings);
  return fields
    .filter((field) => !field.hidden && isShown(field, place))
    .map((field) => {
      const editor = fieldEditor(field, target, [...path, field.key], place);
      if (decides(field, target, path, siblings)) editor.addEventListener("change", () => target.redraw());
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

function placeAt(target: EditTarget, path: Path, fields: readonly Field[]): Place {
  const holder = valueAt(target, path);
  const whole = target.within ? valueAt(target, target.within.path) : recordOf(target);
  return { holder: isJsonObject(holder) ? holder : undefined, fields, record: isJsonObject(whole) ? whole : undefined };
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
 * A group's fields under its title: its numbers as tiles where it asks for them, or all of them folded away. An
 * optional group has a box in its title that puts it in the record, each value at its lowest, or takes it out.
 */
function groupEditor(field: GroupField, target: EditTarget, path: Path): HTMLElement {
  if (field.folded) return foldedGroup(field, target, path);
  const present = isJsonObject(valueAt(target, path));
  const numbersOnly = field.fields.every((inner) => inner.kind === "number");
  const look = field.tiles ? " stat-tiles" : numbersOnly ? " numbers" : "";
  const title = field.optional ? h("legend", {}, groupSwitch(field, target, path, present)) : h("legend", {}, field.label);
  const editors = present || !field.optional ? groupFieldEditors(field, target, path) : [];
  return h("fieldset", { className: `group${look}`, attrs: { "data-group": field.key } }, title, ...editors);
}

function foldedGroup(field: GroupField, target: EditTarget, path: Path): HTMLElement {
  const section = foldable(sectionKey(target, path, "group"), sectionsOf(target), false, "list group-fold", [h("span", { className: "list-title" }, field.label)], h("div", { className: "group-fields" }, ...groupFieldEditors(field, target, path)));
  section.setAttribute("data-group", field.key);
  return section;
}

function groupFieldEditors(field: GroupField, target: EditTarget, path: Path): HTMLElement[] {
  if (field.apart) return shownEditors(field.fields, { ...target, within: { path, fields: field.fields } }, path);
  if (!field.tiles) return shownEditors(field.fields, target, path);
  const place = placeAt(target, path, field.fields);
  return field.fields.map((inner) => (inner.kind === "number" ? labelled(inner.label, numberInput(inner, target, [...path, inner.key]), "stat-tile") : fieldEditor(inner, target, [...path, inner.key], place)));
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

/**
 * A number with a suggested value beside it where it holds another, worked out again after every edit, and a
 * button that puts the suggestion in. The suggestion line sits outside the label, so a click on the label never presses it.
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
    words.textContent = `Suggested ${value}`;
    line.hidden = valueAt(target, path) === value;
  };
  show();
  followWhileShown(line, target, show);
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

/** A reference with a link beside it that opens the record it names, outside its label so that a click on that doesn't follow it. */
function openedRef(field: RefField, target: EditTarget, path: Path): HTMLElement {
  const link = h("a", { className: "open-ref" }, "Open");
  const follow = () => {
    const id = textOf(valueAt(target, path));
    link.hidden = id === "";
    link.href = placeToHash({ kind: "record", collection: field.collection, id });
    link.title = `Opens ${refChoices(field, target, id).find((choice) => choice.id === id)?.label ?? id}`;
  };
  follow();
  const input = valueInput(field, target, path);
  input.addEventListener("change", follow);
  return h("div", { className: "opened-ref" }, labelled(field.label, input), link);
}

/** What a reference shown as buttons offers: none first, where it may name no record, as the empty id. */
function refButtons(field: RefField, target: EditTarget, current: string): Option[] {
  return [...(field.none === undefined ? [] : [{ id: "", label: field.none }]), ...refChoices(field, target, current)];
}

/** The choices a field offers now, as buttons or a list, the one it stands at marked. */
function choiceEditor(field: ChoiceField, target: EditTarget, path: Path, place: Place): HTMLElement {
  const offered = offeredBy(field, place);
  const current = textOf(standsAt(field, place));
  if (field.buttons) return choiceButtons(field.label, offered, current, target, path);
  return labelled(field.label, select(offered, current, (id) => setValue(target, path, id), "Choose…"));
}

/** Every choice as a button in a row under the field's label, the one in use pressed, those of one kind together after its name; the empty id is stored as null. */
function choiceButtons(label: string, choices: readonly Choice[], current: string, target: EditTarget, path: Path): HTMLElement {
  const buttons = choices.map((choice) => ({
    id: choice.id,
    element: button(choice.label, () => {
      if (textOf(valueAt(target, path)) === choice.id) return;
      setValue(target, path, choice.id === "" ? null : choice.id);
      mark(choice.id);
      host.dispatchEvent(new Event("change", { bubbles: true }));
    }, { className: "choice" }),
  }));
  const mark = (used: string) => {
    for (const { id, element } of buttons) element.setAttribute("aria-pressed", String(id === used));
  };
  const kinds = [...new Set(choices.map((choice) => choice.under))];
  const rows = kinds.map((kind) => {
    const alike = buttons.filter((_button, place) => choices[place]?.under === kind).map(({ element }) => element);
    return kind === undefined ? alike : [h("span", { className: "choices-kind" }, h("span", {}, kind), ...alike)];
  });
  const host = h("div", { className: "choices", attrs: { role: "group", "aria-label": label } }, ...rows.flat());
  mark(current);
  return titled(label, host, "choices-field");
}

/** A number slid between two named ends. */
function slider(field: NumberField, ends: NonNullable<NumberField["slider"]>, target: EditTarget, path: Path): HTMLElement {
  const input = h("input", { attrs: { type: "range", min: String(field.min), max: String(field.max), step: String(field.step ?? 1), "aria-label": field.label } });
  input.value = textOf(valueAt(target, path), String(field.min));
  input.addEventListener("input", () => setValue(target, path, clamp(Number(input.value), field)));
  return labelled(field.label, h("span", { className: "slider" }, h("span", {}, ends.low), input, h("span", {}, ends.high)), "field slider-field");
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
