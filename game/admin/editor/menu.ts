import type { FactoryGrid } from "./grids.ts";
import { idOf, textOf } from "./json.ts";
import type { JsonObject } from "./json.ts";
import type { Place } from "./places.ts";
import { isPutAway, titleOf } from "./schema.ts";
import type { Collection, ContentSnapshot, EditorContent, RecordsWith } from "./schema.ts";

/**
 * A line of the editor's menu, as a game's provider arranges it: a group that folds, a collection's
 * records, a comparison or a grid. What the provider's menu leaves out still gets a line, at its end,
 * unless it was put away.
 */
export type MenuEntry = MenuGroup | MenuRecords | MenuPage;

export interface MenuGroup {
  readonly kind: "group";
  readonly label: string;
  readonly entries: readonly MenuEntry[];
  /** Unfolded until the user folds it, for what the editor is mostly opened for. */
  readonly openAtFirst?: boolean;
}

/** A collection's records, by name, folded under the collection's label. */
export interface MenuRecords {
  readonly kind: "records";
  readonly collection: string;
  /** Shown in place of the collection's label and of what one record is called, where only some records are listed. */
  readonly label?: string;
  readonly itemLabel?: string;
  /** Only the records with a value at a key, or without one, such as weapons among equipment. A record added here gets one. */
  readonly only?: RecordsWith;
  /** Folded further by what the records hold at a key, such as props by kind; those that hold none of these stand after the groups. */
  readonly by?: { readonly key: string; readonly groups: readonly { readonly value: string; readonly label: string }[] };
  /** Records that come after the others, folded under a label of their own, such as models still to be made better. */
  readonly later?: { readonly label: string; readonly holds: (record: JsonObject, records: readonly JsonObject[]) => boolean };
  /** The key of a text that stands after each record's name, and finds it too, where the name alone doesn't say who or what it is, such as a person's trade. */
  readonly detail?: string;
  /** The records stand right in the group this entry is in, which already says what they are. */
  readonly inline?: boolean;
}

export interface MenuPage {
  readonly kind: "comparison" | "grid";
  readonly id: string;
}

/** What the menu shows: a branch that folds, or a leaf that opens a place. */
export type MenuNode = MenuBranch | MenuLeaf;

export interface MenuBranch {
  readonly kind: "branch";
  /** Tells it from every other branch, to keep whether it is open. */
  readonly key: string;
  readonly label: string;
  readonly nodes: readonly MenuNode[];
  readonly openAtFirst: boolean;
  /** How many records it holds, where it holds a collection's. */
  readonly count: number | null;
  /** The entry whose records can be added to here. */
  readonly adds: MenuRecords | null;
}

export interface MenuLeaf {
  readonly kind: "leaf";
  readonly label: string;
  /** What stands after the name, where the name alone doesn't say enough. */
  readonly detail?: string;
  readonly place: Place;
  readonly unsaved: boolean;
}

/** What the menu is built from: the content's descriptions, its records as edited now, and which of them are unsaved. */
export interface MenuSource {
  readonly content: EditorContent;
  readonly records: ContentSnapshot;
  /** The grids that can be shown: none where nothing makes their cells. */
  readonly grids: readonly FactoryGrid[];
  isUnsaved(collectionId: string, record: JsonObject): boolean;
}

/** The menu as the content's provider arranged it, then a line for everything it left out, but for what was put away. */
export function menuTree(source: MenuSource): MenuNode[] {
  const { content, grids } = source;
  const arranged = content.menu ?? [];
  const named = new Set(arranged.flatMap(namesIn));
  const leftOut = (entry: MenuEntry) => namesIn(entry).every((name) => !named.has(name));
  const rest: MenuEntry[] = [
    ...content.comparisons.map(({ id }): MenuEntry => ({ kind: "comparison", id })),
    ...grids.filter((grid) => !grid.putAway).map(({ id }): MenuEntry => ({ kind: "grid", id })),
    ...content.collections.filter((collection) => collection.putAway !== true).map(({ id }): MenuEntry => ({ kind: "records", collection: id })),
  ];
  return nodesOf([...arranged, ...rest.filter(leftOut)], source, "menu");
}

/** What an entry gives a line to, so what no entry names can be told. */
function namesIn(entry: MenuEntry): string[] {
  if (entry.kind === "group") return entry.entries.flatMap(namesIn);
  return [entry.kind === "records" ? `records/${entry.collection}` : `${entry.kind}/${entry.id}`];
}

function nodesOf(entries: readonly MenuEntry[], source: MenuSource, path: string): MenuNode[] {
  return entries.flatMap((entry): MenuNode[] => {
    switch (entry.kind) {
      case "group": {
        const key = `${path}/${entry.label}`;
        return [{ kind: "branch", key, label: entry.label, nodes: nodesOf(entry.entries, source, key), openAtFirst: entry.openAtFirst === true, count: null, adds: null }];
      }
      case "records":
        return recordNodes(entry, source, path);
      default:
        return pageNodes(entry, source);
    }
  });
}

function pageNodes(entry: MenuPage, source: MenuSource): MenuLeaf[] {
  const pages: readonly { readonly id: string; readonly label: string }[] = entry.kind === "grid" ? source.grids : source.content.comparisons;
  return pages.filter((page) => page.id === entry.id).map((page) => ({ kind: "leaf", label: page.label, place: { kind: entry.kind, id: page.id }, unsaved: false }));
}

function recordNodes(entry: MenuRecords, source: MenuSource, path: string): MenuNode[] {
  const collection = source.content.collections.find((candidate) => candidate.id === entry.collection);
  if (!collection) return [];
  const all = source.records.get(collection.id) ?? [];
  const records = all.filter((record) => !isPutAway(collection, record) && (!entry.only || isWith(record, entry.only)));
  const leaves = (some: readonly JsonObject[]) => byName(some.map((record) => ({ ...leafOf(collection, record, source), ...(entry.detail !== undefined && { detail: textOf(record[entry.detail], "") }) })));
  if (entry.inline) return leaves(records);
  const label = entry.label ?? collection.label;
  const key = `${path}/${label}`;
  const { by, later } = entry;
  const laterLast = (some: readonly JsonObject[], branch: string): MenuNode[] => {
    const last = later ? some.filter((record) => later.holds(record, all)) : [];
    if (!later || last.length === 0) return leaves(some);
    return [...leaves(some.filter((record) => !last.includes(record))), { kind: "branch", key: `${branch}/${later.label}`, label: later.label, nodes: leaves(last), openAtFirst: false, count: last.length, adds: null }];
  };
  const groups = (by?.groups ?? []).map((group) => ({ ...group, records: records.filter((record) => record[by?.key ?? ""] === group.value) })).filter((group) => group.records.length > 0);
  const grouped = new Set(groups.flatMap((group) => group.records));
  const nodes = [
    ...groups.map((group): MenuBranch => ({ kind: "branch", key: `${key}/${group.label}`, label: group.label, nodes: laterLast(group.records, `${key}/${group.label}`), openAtFirst: false, count: group.records.length, adds: null })),
    ...laterLast(records.filter((record) => !grouped.has(record)), key),
  ];
  return [{ kind: "branch", key, label, nodes, openAtFirst: false, count: records.length, adds: collection.canAdd ? entry : null }];
}

function leafOf(collection: Collection, record: JsonObject, source: MenuSource): MenuLeaf {
  const id = idOf(record);
  return { kind: "leaf", label: titleOf(collection.schema, record, id), place: { kind: "record", collection: collection.id, id }, unsaved: source.isUnsaved(collection.id, record) };
}

function byName(leaves: readonly MenuLeaf[]): MenuLeaf[] {
  return leaves.toSorted((a, b) => a.label.localeCompare(b.label, "en"));
}

/** Whether a record has a value at a key, or lacks one, as asked. A missing record lacks every value. */
export function isWith(record: JsonObject | undefined, { key, has }: RecordsWith): boolean {
  const value = record?.[key];
  return (value !== undefined && value !== null) === has;
}

/** The menu cut down to what a search asks for: the leaves whose names, or what stands after them, hold its words, and whole branches whose names do. */
export function searched(nodes: readonly MenuNode[], words: string): MenuNode[] {
  const sought = words.trim().toLowerCase();
  if (sought === "") return [...nodes];
  const matches = (label: string) => label.toLowerCase().includes(sought);
  return nodes.flatMap((node): MenuNode[] => {
    if (node.kind === "leaf") return matches(node.label) || matches(node.detail ?? "") ? [node] : [];
    const inside = searched(node.nodes, words);
    if (inside.length > 0) return [{ ...node, nodes: inside, count: null, adds: null, openAtFirst: true }];
    return matches(node.label) ? [{ ...node, openAtFirst: false }] : [];
  });
}

/** The branches that lead to a place, outermost first; none where the menu doesn't hold it. */
export function branchesTo(nodes: readonly MenuNode[], isPlace: (place: Place) => boolean): MenuBranch[] {
  for (const node of nodes) {
    if (node.kind === "leaf") continue;
    if (node.nodes.some((inner) => inner.kind === "leaf" && isPlace(inner.place))) return [node];
    const deeper = branchesTo(node.nodes, isPlace);
    if (deeper.length > 0) return [node, ...deeper];
  }
  return [];
}

/** Whether a branch holds a record with unsaved changes, however deep. */
export function hasUnsaved(node: MenuNode): boolean {
  return node.kind === "leaf" ? node.unsaved : node.nodes.some(hasUnsaved);
}
