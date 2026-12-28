import { getAt } from "../paths.ts";
import type { Path } from "../paths.ts";
import { asArray, idOf, isJsonObject, textOf } from "../json.ts";
import { fieldAt, isShown, titleOf } from "../schema.ts";
import type { ChoiceField, ChosenThings, Field, GroupField, PanelView, RecordPanel, RefField } from "../schema.ts";
import { choicesNow, chosenId, isInButtons } from "./choices.ts";
import { button, h } from "./dom.ts";
import { recordOf, valueAt } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";
import { shownEditors } from "./fieldEditors.ts";
import { apart, placeAt } from "./fieldPlace.ts";

/** One thing there may be, such as a hat: the field that chooses it, and those that go with it, such as its colour. */
interface Thing {
  /** The keys that lead to it in the group, with dots. */
  readonly place: string;
  readonly label: string;
  /** What is chosen, in words, and its colour, where it has one. */
  readonly chosen: string;
  readonly colour: string | null;
  /** Whether nothing is chosen. */
  readonly isEmpty: boolean;
  readonly fields: readonly Field[];
  /** The object that holds those fields, and all the fields it holds. */
  readonly path: Path;
  readonly siblings: readonly Field[];
  /** What it offers now: the choices are drawn again when that changes. */
  readonly offers: readonly string[];
}

/** A line of the list, and what it says of its thing. */
interface Line {
  readonly element: HTMLElement;
  say(thing: Thing): void;
}

/**
 * What is chosen of the item a panel shows, laid over the panel: a line for each thing there is, which opens into the
 * same choices as on the item's card, and one that lists what may be added. Both places edit the one record, and each
 * shows at once what was changed in the other.
 */
export class ChosenList implements ChosenThings {
  readonly element = h("div", { className: "chosen", attrs: { role: "group", "data-testid": "chosen" } });
  private readonly target: EditTarget;
  private readonly edits: NonNullable<RecordPanel["edits"]>;
  private readonly view: PanelView;
  private readonly stop: () => void;
  /** The place whose choices are open, and whether the list of what may be added is. */
  private opened: string | null = null;
  private isAdding = false;
  private readonly lines = new Map<string, Line>();
  /** Which lines there are and what the open one offers, as last drawn. */
  private shape = "";

  constructor(target: EditTarget, edits: NonNullable<RecordPanel["edits"]>, view: PanelView) {
    this.target = target;
    this.edits = edits;
    this.view = view;
    this.stop = view.onChange(() => this.draw());
    this.draw();
  }

  open(place: string): void {
    this.turnTo(place);
    this.lines.get(place)?.element.scrollIntoView?.({ block: "nearest" });
  }

  point(place: string | null): void {
    for (const [own, { element }] of this.lines) element.classList.toggle("pointed-at", own === place);
  }

  dispose(): void {
    this.stop();
    this.element.remove();
  }

  private turnTo(place: string | null): void {
    this.opened = place;
    this.isAdding = false;
    this.draw();
  }

  /** Only what changed: a line drawn again under the pointer would lose its click, and an open colour picker would close. */
  private draw(): void {
    const item = this.item();
    const things = item ? thingsOf(item.group, this.target, item.path) : [];
    const listed = things.filter((thing) => !thing.isEmpty || thing.place === this.opened);
    const opened = listed.find((thing) => thing.place === this.opened);
    const shape = JSON.stringify([item?.path, item?.id, listed.map((thing) => thing.place), opened?.offers, this.isAdding]);
    if (shape !== this.shape) this.drawLines(listed, things.filter((thing) => thing.isEmpty && thing !== opened), item?.name ?? "");
    this.shape = shape;
    for (const thing of listed) this.lines.get(thing.place)?.say(thing);
  }

  private drawLines(listed: readonly Thing[], empty: readonly Thing[], name: string): void {
    this.lines.clear();
    for (const thing of listed) this.lines.set(thing.place, this.line(thing));
    this.element.setAttribute("aria-label", `What ${name} has`);
    this.element.replaceChildren(...[...this.lines.values()].map(({ element }) => element), ...(empty.length > 0 ? [this.adder(empty)] : []));
  }

  private line(thing: Thing): Line {
    const isOpen = thing.place === this.opened;
    const [chosen, swatch] = [h("span", { className: "chosen-value" }), h("span", { className: "chosen-colour" })];
    const head = h("button", { className: "chosen-head", attrs: { type: "button", "aria-expanded": String(isOpen) }, on: { click: () => this.turnTo(isOpen ? null : thing.place) } }, h("span", { className: "chosen-label" }, thing.label), chosen, swatch);
    const choices = isOpen ? h("div", { className: "chosen-choices" }, ...shownEditors(thing.fields, this.targetIn(), thing.path, thing.siblings)) : null;
    return {
      element: h("div", { className: "chosen-line", attrs: { "data-place": thing.place } }, head, choices),
      say: (now) => {
        chosen.textContent = now.chosen;
        swatch.hidden = now.colour === null;
        swatch.style.background = now.colour ?? "";
      },
    };
  }

  /** What isn't there yet, behind one button: each opens into its choices. */
  private adder(empty: readonly Thing[]): HTMLElement {
    const toggle = h("button", { className: "chosen-head", attrs: { type: "button", "aria-expanded": String(this.isAdding) }, on: { click: () => this.showAdding(!this.isAdding) } }, "+ Add");
    const places = this.isAdding ? h("div", { className: "chosen-choices choices" }, ...empty.map((thing) => button(thing.label, () => this.turnTo(thing.place), { className: "choice" }))) : null;
    return h("div", { className: "chosen-line chosen-add" }, toggle, places);
  }

  private showAdding(isAdding: boolean): void {
    this.isAdding = isAdding;
    this.opened = null;
    this.draw();
  }

  private targetIn(): EditTarget {
    const item = this.item();
    return item ? apart(item.group, this.target, item.path) : this.target;
  }

  /** The item shown, as it is in its list now, or the record itself, and the group of it that is edited. */
  private item(): { readonly id: string; readonly name: string; readonly path: Path; readonly group: GroupField } | null {
    const { list, group: key } = this.edits;
    const schema = this.target.workspace.collection(this.target.collectionId)?.schema;
    if (list === undefined) {
      const [group, record] = [schema ? fieldAt(schema, key) : undefined, recordOf(this.target)];
      return schema && record && group?.kind === "group" ? { id: idOf(record), name: titleOf(schema, record), path: [key], group } : null;
    }
    const [listField, group] = schema ? [fieldAt(schema, list), fieldAt(schema, `${list}.${key}`)] : [];
    const id = this.view.previewedItem(list);
    const items = asArray(getAt(recordOf(this.target), [list]));
    const index = items.findIndex((item) => idOf(item) === id);
    const item = items[index];
    if (listField?.kind !== "list" || group?.kind !== "group" || id === null || !isJsonObject(item)) return null;
    return { id, name: titleOf(listField.item, item, id), path: [list, index, key], group };
  }
}

/** The things of a group's own groups, as its record stands now, in their order. */
function thingsOf(group: GroupField, target: EditTarget, path: Path): Thing[] {
  const within = apart(group, target, path);
  const sections = group.fields.filter((field): field is GroupField => field.kind === "group" && !field.hidden && isShown(field, placeAt(within, path, group.fields)));
  return sections.flatMap((section) => thingsIn(section, within, [...path, section.key]));
}

/** Each field that offers its choices as buttons is a thing; the others go with the one before them. */
function thingsIn({ key, fields }: GroupField, target: EditTarget, path: Path): Thing[] {
  const place = placeAt(target, path, fields);
  const shown = fields.filter((field) => !field.hidden && isShown(field, place));
  const starts = shown.flatMap((field, index) => (isInButtons(field) ? [{ field, index }] : []));
  return starts.map(({ field, index }, order) => thingOf(field, shown.slice(index, starts[order + 1]?.index), key));

  function thingOf(field: ChoiceField | RefField, own: readonly Field[], section: string): Thing {
    const fieldPath = [...path, field.key];
    const choices = choicesNow(field, target, fieldPath, place);
    const id = chosenId(field, target, fieldPath, place);
    const choice = choices.find((candidate) => candidate.id === id);
    const dye = own.find((candidate) => candidate.kind === "color");
    return {
      place: `${section}.${field.key}`,
      label: field.label,
      chosen: choice?.label ?? id,
      colour: dye ? textOf(valueAt(target, [...path, dye.key]), textOf(dye.unset)) || null : null,
      isEmpty: choice ? choice.empty === true : id === "",
      fields: own,
      path,
      siblings: fields,
      offers: [...own.map((candidate) => candidate.key), ...choices.map((candidate) => candidate.id)],
    };
  }
}
