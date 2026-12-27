import { asArray, idOf, isJsonObject, textOf } from "../json.ts";
import type { Json, JsonObject } from "../json.ts";
import { isWith } from "../menu.ts";
import type { Path } from "../paths.ts";
import { placeToHash } from "../places.ts";
import type { GroupField, NumberField, RefsField, RefsPart } from "../schema.ts";
import { button, h } from "./dom.ts";
import { setValue, valueAt } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";
import { offeredChoices, recordChoices, select } from "./valueInputs.ts";

/** The id a reference holds: the entry itself, or its object's key. */
export function referencedId(field: RefsField, entry: Json): string {
  if (!field.objectKey) return textOf(entry);
  return isJsonObject(entry) ? textOf(entry[field.objectKey]) : "";
}

/**
 * References shown as chips, or as cards where the part asks, each removable, with a list to add one
 * more. A part shows and offers only its own records, and keeps the rest of the list as it is.
 */
export function refsEditor(field: RefsField, target: EditTarget, path: Path, part?: RefsPart): HTMLElement {
  const entries = asArray(valueAt(target, path));
  const idIn = (entry: Json) => referencedId(field, entry);
  const records = new Map(target.workspace.records(field.collection).map((record) => [idOf(record), record]));
  const taken = (id: string) => !part || isWith(records.get(id), part.only);
  const choices = offeredChoices(target, field.collection).filter((choice) => taken(choice.id));
  const labelOf = (id: string) => recordChoices(target, field.collection).find((choice) => choice.id === id)?.label ?? `${id} (missing)`;
  const update = (next: readonly Json[]) => {
    setValue(target, path, next);
    target.redraw();
  };
  const shown = entries.map((entry, index) => ({ id: idIn(entry), index })).filter(({ id }) => taken(id));
  const removeAt = (index: number) => () => update(entries.filter((_, i) => i !== index));
  const unused = choices.filter((choice) => !entries.some((entry) => idIn(entry) === choice.id));
  const adder = select(unused, "", (id) => update([...entries, field.objectKey ? { [field.objectKey]: id } : id]), "+ Add");
  adder.setAttribute("aria-label", `Add to ${part?.label ?? field.label}`);
  const holder = valueAt(target, path.slice(0, -1));
  const whereabouts = (index: number) => (isJsonObject(holder) ? part?.whereabouts?.(index, holder, target.workspace.snapshot()) : undefined);
  if (part?.cards) {
    const cards = shown.map(({ id, index }) => refCard(field.collection, part.cards ?? "", target, id, labelOf(id), whereabouts(index), records.get(id), removeAt(index)));
    return h("div", { className: "ref-cards" }, ...cards, unused.length > 0 && adder);
  }
  const chips = shown.map(({ id, index }) => {
    const record = records.get(id);
    return chip(labelOf(id), removeAt(index), (record && field.note?.(record)) ?? whereabouts(index));
  });
  return h("div", { className: "chips" }, ...chips, unused.length > 0 && adder);
}

/**
 * A referenced record as a card: its name, which opens it, where it is, a button that takes it out, and the numbers
 * of its group field the reference names, each under its label, as a weapon's are shown on a fighter.
 */
function refCard(collectionId: string, key: string, target: EditTarget, id: string, label: string, whereabouts: string | undefined, record: JsonObject | undefined, onRemove: () => void): HTMLElement {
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
      whereabouts && h("span", { className: "chip-note" }, whereabouts),
      button("×", onRemove, { className: "chip-remove", attrs: { "aria-label": `Remove ${label}` } }),
    ),
    h("div", { className: "stat-tiles" }, ...tiles),
  );
}

/** A word or a name with a button that takes it out. */
export function chip(label: string, onRemove: () => void, note?: string): HTMLElement {
  return h("span", { className: "chip" }, label, note && h("span", { className: "chip-note" }, note), button("×", onRemove, { className: "chip-remove", attrs: { "aria-label": `Remove ${label}` } }));
}
