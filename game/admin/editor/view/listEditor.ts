import { uniqueName } from "../ids.ts";
import { asArray, idOf, isJsonObject, textOf } from "../json.ts";
import type { JsonObject } from "../json.ts";
import type { Path } from "../paths.ts";
import { headingField } from "../schema.ts";
import type { ListField, RecordSchema } from "../schema.ts";
import { adder } from "./adder.ts";
import { copyButton } from "./copyButton.ts";
import { button, h } from "./dom.ts";
import { followWhileShown, setValue, valueAt } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";
import { foldable } from "./foldable.ts";
import { previewButton } from "./previewButton.ts";
import { sectionKey, sectionsOf } from "./folds.ts";
import { renameButton } from "./rename.ts";
import { itemRows } from "./rowList.ts";
import { startPicker } from "./startPicker.ts";
import { offeredChoices, recordChoices, select } from "./valueInputs.ts";

/** Says which item an element of a list is. */
const ITEM = "data-item";
const PREVIEW_BUTTON = ".item-preview";

/** Draws the fields of an item at the path. */
export type ItemFields = (schema: RecordSchema, target: EditTarget, path: Path) => readonly HTMLElement[];

/** An item of a list as its editors need it: where it is, what it is called, what takes it out, and what copies it, where it may be copied. */
export interface ListedItem {
  readonly item: JsonObject;
  readonly path: Path;
  readonly title: string;
  readonly remove: () => void;
  readonly copying: Copying | null;
}

/** Copies an item to right after it, as it is by then, and gives a name that no item of the list has yet. */
interface Copying {
  readonly freeName: () => string;
  readonly copyAs: (name: string) => void;
}

/** A list of objects under its title and how many there are: open cards, lines that open into cards, or rows of a table, as the field asks. */
export function listEditor(field: ListField, target: EditTarget, path: Path, fieldsOf: ItemFields): HTMLElement {
  const { label, copy, item: { titleKey } } = field;
  // Items are edited in place without drawing again, so adding and removing read the list as it is now.
  const current = () => asArray(valueAt(target, path)).filter(isJsonObject);
  const insert = (item: JsonObject, place: number) => {
    const listed = current();
    setValue(target, path, [...listed.slice(0, place), item, ...listed.slice(place)]);
    showAdded(field, target, path, item);
    target.redraw();
  };
  const remove = (index: number) => {
    setValue(target, path, current().filter((_, i) => i !== index));
    target.redraw();
  };
  const copying = (index: number): Copying | null => {
    if (!copy) return null;
    const names = () => current().map((listed) => textOf(listed[titleKey]));
    return {
      freeName: () => uniqueName(names()[index] ?? "", names()),
      copyAs: (name) => {
        const original = current()[index];
        if (original) insert(copy(original, name, current(), target.workspace.snapshot()), index + 1);
      },
    };
  };
  const items = current().map((item, index): ListedItem => ({
    item,
    path: [...path, index],
    title: itemTitle(field, target, item, index),
    remove: () => remove(index),
    copying: copying(index),
  }));
  const add = (item: JsonObject) => insert(item, current().length);
  const summary = [h("span", { className: "list-title" }, label), h("span", { className: "list-count" }, String(items.length))];
  return foldable(sectionKey(target, path, "list"), sectionsOf(target), field.folded !== true, "list", summary, itemAdder(field, target, path, current, add), drawnItems(field, target, path, items, fieldsOf));
}

/** An item just added is what the user works on next: its line opens, and the page's preview turns to it. */
function showAdded(field: ListField, target: EditTarget, path: Path, item: JsonObject): void {
  if (field.layout === "folded") sectionsOf(target).setOpen(cardKey(target, path, idOf(item)), true);
  if (field.previewed) target.preview?.show(path, item);
}

/** The key of an item's card among the folding sections. */
const cardKey = (target: EditTarget, path: Path, itemId: string): string => sectionKey(target, path, `item/${target.recordId}/${itemId}`);

function drawnItems(field: ListField, target: EditTarget, path: Path, items: readonly ListedItem[], fieldsOf: ItemFields): HTMLElement | null {
  if (items.length === 0) return null;
  if (field.layout === "rows") return itemRows(field, target, items);
  if (field.layout !== "folded") return h("div", { className: "items" }, ...items.map((item) => openItem(field, target, path, item, fieldsOf)));
  const { preview } = target;
  const lines = items.map((item) => foldedItem(field, target, path, item, fieldsOf, () => turnTo(item.item)));
  const markShown = () => {
    const shown = preview?.shown(path);
    for (const line of lines) line.querySelector(PREVIEW_BUTTON)?.setAttribute("aria-pressed", String(line.getAttribute(ITEM) === shown));
  };
  const turnTo = (item: JsonObject) => {
    preview?.show(path, item);
    markShown();
  };
  markShown();
  return h("div", { className: "items" }, ...lines);
}

/** What an item is called: its name, the record it refers to, or where only a number tells it apart, its place in the list. */
function itemTitle(field: ListField, target: EditTarget, item: JsonObject, index: number): string {
  const { itemLabel, item: schema } = field;
  const named = schema.fields.find((candidate) => candidate.key === schema.titleKey);
  const value = item[schema.titleKey];
  if (named?.kind === "number") return `${itemLabel} ${index + 1}`;
  if (named?.kind === "ref") return recordChoices(target, named.collection).find((choice) => choice.id === value)?.label ?? textOf(value, itemLabel);
  return textOf(value, itemLabel);
}

/** What adds an item: what it starts as to pick from, a record where a reference names it, a plain button where nothing does, else a box for its name. */
function itemAdder(field: ListField, target: EditTarget, path: Path, existing: () => readonly JsonObject[], addItem: (item: JsonObject) => void): HTMLElement {
  const { itemLabel, item: schema, starts } = field;
  if (starts) return startPicker(itemLabel, starts, existing, target, path, addItem);
  const add = (name: string) => addItem(schema.blank(existing(), name, target.workspace.snapshot()));
  const named = schema.fields.find((candidate) => candidate.key === schema.titleKey);
  if (named?.kind === "text") return adder(itemLabel, add);
  const label = `Add ${itemLabel}`;
  if (named?.kind !== "ref") return h("div", { className: "adder" }, button(label, () => add(""), { className: "small" }));
  const picker = select(offeredChoices(target, named.collection, named.where), "", add, `+ ${label}`);
  picker.setAttribute("aria-label", label);
  return h("div", { className: "adder" }, picker);
}

function openItem(field: ListField, target: EditTarget, path: Path, listed: ListedItem, fieldsOf: ItemFields): HTMLElement {
  const { item, path: itemPath } = listed;
  const title = h("h4", {}, listed.title);
  return h(
    "article",
    { className: "item", attrs: { [ITEM]: idOf(item) || String(itemPath.at(-1)) } },
    h("header", {}, title, itemButtons(field, target, listed, (name) => (title.textContent = name))),
    ...(target.itemPanels?.(path, item, true) ?? []),
    h("div", { className: "item-fields" }, ...fieldsOf(field.item, target, itemPath)),
  );
}

/** An item as one line: what was made for it, its name and a few words on it, which opens into its card. `turnTo` shows it in the page's preview. */
function foldedItem(field: ListField, target: EditTarget, path: Path, listed: ListedItem, fieldsOf: ItemFields, turnTo: () => void): HTMLElement {
  const { item, path: itemPath } = listed;
  const id = idOf(item) || String(itemPath.at(-1));
  const title = h("h4", {}, listed.title);
  const brief = h("span", { className: "item-brief" }, field.brief?.(item) ?? "");
  const card = foldable(
    cardKey(target, path, id),
    sectionsOf(target),
    false,
    "item folded",
    [...(target.itemThumbs?.(path, item) ?? []), title, brief, ...(field.previewed && target.preview ? [previewButton(listed.title, turnTo)] : [])],
    h("header", {}, ...(target.itemPanels?.(path, item, false) ?? []), itemButtons(field, target, listed, (name) => (title.textContent = name))),
    h("div", { className: "item-fields" }, ...fieldsOf(field.item, target, itemPath)),
  );
  card.setAttribute(ITEM, id);
  card.querySelector("summary")?.addEventListener("click", () => {
    if (!card.open) turnTo();
  });
  followBrief(field, target, itemPath, brief);
  return card;
}

/** Keeps the few words on an item as it is edited, for as long as its line is on the page. */
function followBrief(field: ListField, target: EditTarget, path: Path, brief: HTMLElement): void {
  const say = field.brief;
  if (!say) return;
  followWhileShown(brief, target, () => {
    const item = valueAt(target, path);
    if (isJsonObject(item)) brief.textContent = say(item);
  });
}

function itemButtons(field: ListField, target: EditTarget, { path, title, remove, copying }: ListedItem, onName: (name: string) => void): HTMLElement {
  const named = headingField(field.item);
  const removeButton = button("Remove", remove, { className: "quiet danger", attrs: { "aria-label": `Remove ${title}` } });
  const copy = copying && copyButton(title, copying.freeName, copying.copyAs);
  const rename = named && renameButton(named, target, [...path, named.key], (name) => {
    onName(name);
    copy?.renamed(name);
    removeButton.setAttribute("aria-label", `Remove ${name}`);
  });
  return h("div", { className: "item-buttons" }, copy?.element, rename, removeButton);
}
