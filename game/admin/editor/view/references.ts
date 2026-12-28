import { idOf } from "../json.ts";
import { isPutAway, titleOf } from "../schema.ts";
import type { Option, RefField } from "../schema.ts";
import { h } from "./dom.ts";
import type { EditTarget } from "./editTarget.ts";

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
