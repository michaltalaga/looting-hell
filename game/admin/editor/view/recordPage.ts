import type { FactoryGrid } from "../grids.ts";
import { textOf } from "../json.ts";
import { placeToHash } from "../places.ts";
import { headingField, isCover } from "../schema.ts";
import type { Collection, Field, MadeElsewhere, PageTab } from "../schema.ts";
import { coverEditor } from "./coverEditor.ts";
import { h } from "./dom.ts";
import { recordOf } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";
import { fieldsBeside, layOutFields } from "./fieldEditors.ts";
import { foldable } from "./foldable.ts";
import { sectionsOf } from "./folds.ts";
import { madeBox } from "./madeBox.ts";
import { heading } from "./rename.ts";
import { tabbed } from "./tabs.ts";
import type { Tab, Tabs } from "./tabs.ts";

/** What stands on a record's page besides its fields, drawn by the page around it. */
export interface PageParts {
  /** The state of the file made from the record, where a tool makes one, and whether it was made. */
  readonly madeBar: HTMLElement | null;
  readonly isMade: boolean;
  /** Drafts to pick one from, shown with the field a kept one goes into. */
  readonly drafts: { readonly area: HTMLElement; readonly field: Field } | null;
  /** The record's rows of the grids that make things for it. */
  readonly rows: readonly PageRow[];
  /** The panels that stand on the page under a title of their own, not beside it. */
  readonly sections: readonly PageSection[];
  /** How many cells of these grids are still to be made for the record. */
  toMake(grids: readonly FactoryGrid[]): HTMLElement;
}

export interface PageRow {
  readonly grid: FactoryGrid;
  /** Draws the row: folded under its title, or open, with its title only where that says something new. */
  draw(look: RowLook): HTMLElement;
}

/** A panel under a title of its own, such as a whole band in 3D: drawn only while it is seen, so one out of sight costs nothing. */
export interface PageSection {
  readonly title: string;
  readonly element: HTMLElement;
  show(shown: boolean): void;
}

export type RowLook = "folded" | "titled" | "bare";

export interface RecordPage {
  readonly element: HTMLElement;
  /** Its tabs, where it has them. */
  readonly tabs: Tabs | null;
}

/**
 * A record's page: its name, its main picture, then the fields a person sets, what is made from it and,
 * folded away, how; in tabs where its collection asks for them.
 */
export function recordPage(collection: Collection, target: EditTarget, parts: PageParts): RecordPage {
  const { schema } = collection;
  const drafts = parts.drafts;
  const title = heading(textOf(recordOf(target)?.[schema.titleKey], target.recordId), headingField(schema), target);
  const covers = schema.fields.filter(isCover).map((field) => coverEditor(field, schema, target, h("div", { className: "record-fields" }, ...fieldsBeside(schema, target, "cover")), drafts?.field === field ? drafts.area : null));
  const how = [...fieldsBeside(schema, target, "made"), ...(drafts && !isCover(drafts.field) ? [drafts.area] : [])];
  const record = recordOf(target);
  const elsewhere = record ? collection.madeElsewhere?.(record, target.workspace.records(collection.id)) : null;
  const made = elsewhere ? madeElsewhere(collection, target, elsewhere) : madeBox(target, { bar: parts.madeBar, isMade: parts.isMade, how });
  const tabs = collection.tabs ? tabbed(collection.id, sectionsOf(target), collection.tabs.map((tab) => pageTab(collection, target, parts, tab))) : null;
  const body = tabs ? [made, tabs.element] : pageContent(target, collection, parts, made);
  return { element: h("div", { className: "view", attrs: { "data-record": `${target.collectionId}/${target.recordId}` } }, title, ...covers, ...body), tabs };
}

/** Where the record's file is made, for one that isn't made here: in words, and a link to the page that makes it. */
function madeElsewhere(collection: Collection, target: EditTarget, { words, on }: MadeElsewhere): HTMLElement {
  const name = on && textOf(target.workspace.record(collection.id, on)?.[collection.schema.titleKey], on);
  return h("p", { className: "made-elsewhere muted" }, words, on && h("a", { attrs: { href: placeToHash({ kind: "record", collection: collection.id, id: on }) } }, name));
}

/** A page without tabs: the fields a person sets, what is made from the record, then what folds away. */
function pageContent(target: EditTarget, collection: Collection, parts: PageParts, made: HTMLElement | null): (HTMLElement | null)[] {
  const { plain, folded } = layOutFields(collection.schema, target, []);
  return [fieldsBox(plain), made, ...parts.rows.map((row) => row.draw("folded")), ...parts.sections.map((section) => foldedSection(section, target)), fieldsBox(folded)];
}

/** A tab with what it names, in the same order; the last also takes what no tab names. */
function pageTab(collection: Collection, target: EditTarget, parts: PageParts, tab: PageTab): Tab {
  const tabs = collection.tabs ?? [];
  const isLast = tab === tabs.at(-1);
  const holds = (listOf: (tab: PageTab) => readonly string[] | undefined, name: string) => listOf(tab)?.includes(name) === true || (isLast && !tabs.some((other) => listOf(other)?.includes(name)));
  const { plain, folded } = layOutFields(collection.schema, target, [], (field) => holds((one) => one.fields, field.key));
  const rows = parts.rows.filter(({ grid }) => holds((one) => one.grids, grid.id));
  const sections = parts.sections.filter(({ title }) => holds((one) => one.sections, title));
  // A row whose cells its items show already is for a closer look, so it folds; another is what its tab is for.
  const look = ({ grid }: PageRow): RowLook => (grid.cellsOnItems ? "folded" : rows.length === 1 && plain.length === 0 ? "bare" : "titled");
  const besides = [fieldsBox(plain), ...rows.map((row) => row.draw(look(row))), fieldsBox(folded)].filter((element) => element !== null);
  const named = { label: tab.label, badge: parts.toMake(gridsOn(tab, parts)) };
  // A tab that is there only for its panels shows them at once, with no fold to open first.
  if (besides.length === 0) return { ...named, content: sections.map((section) => section.element), onShow: (shown) => sections.forEach((section) => section.show(shown)) };
  return { ...named, content: [...besides, ...sections.map((section) => foldedSection(section, target))] };
}

function foldedSection(section: PageSection, target: EditTarget): HTMLElement {
  const fold = foldable(`${target.collectionId}/panel/${section.title}`, sectionsOf(target), false, "panel-section", [h("span", { className: "list-title" }, section.title)], section.element);
  const follow = () => section.show(fold.open);
  fold.addEventListener("toggle", follow);
  follow();
  return fold;
}

function gridsOn(tab: PageTab, parts: PageParts): FactoryGrid[] {
  return parts.rows.map((row) => row.grid).filter((grid) => tab.grids?.includes(grid.id));
}

function fieldsBox(fields: readonly HTMLElement[]): HTMLElement | null {
  return fields.length > 0 ? h("div", { className: "record-fields" }, ...fields) : null;
}
