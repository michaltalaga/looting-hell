import { isJsonObject } from "../json.ts";
import type { Json, JsonObject } from "../json.ts";
import type { OpenSections } from "../openSections.ts";
import { getAt, setInRecord } from "../paths.ts";
import type { Path } from "../paths.ts";
import type { Field, KeptBeside } from "../schema.ts";
import type { SourceFiles } from "../sourceFiles.ts";
import type { Workspace } from "../workspace.ts";

/** One record being edited, and how to draw the view again after a change that adds or removes inputs. */
export interface EditTarget {
  readonly workspace: Workspace;
  readonly collectionId: string;
  readonly recordId: string;
  readonly redraw: () => void;
  /** The part of the record that the fields being drawn are in, where it stands apart from the rest: what their conditions look at in place of the record. */
  readonly within?: { readonly path: Path; readonly fields: readonly Field[]; readonly keptBeside?: KeptBeside | undefined };
  /** Where files for file fields are kept; without it they can't be changed. */
  readonly files?: SourceFiles | null;
  /** Which folding sections (lists, Advanced) are open, so they stay as they were left when the view is drawn again. */
  readonly sections?: OpenSections;
  /** Called when a file was put in a file field, so what is taken from it follows, such as the colours of a picture. */
  readonly onFileSet?: (path: Path, file: string) => void;
  /** What else an item of a list shows besides its fields, such as the state of what a factory made for it, with its picture unless the item's line shows it. */
  readonly itemPanels?: (path: Path, item: JsonObject, pictured: boolean) => readonly HTMLElement[];
  /** What stands for an item on its line in a list whose items fold, such as a small picture of what was made for it. */
  readonly itemThumbs?: (path: Path, item: JsonObject) => readonly HTMLElement[];
  /** Which item of such a list the page shows elsewhere too, as in 3D. */
  readonly preview?: ItemPreview;
  /** Takes a picture of an item of a list, one that isn't in it yet too; null where it can't be taken. */
  readonly pictureOf?: (path: Path, item: JsonObject) => Promise<string | null>;
}

/** The one item of a list that a page shows beside its record. */
export interface ItemPreview {
  /** The id of the list's item shown; null where the list is empty. */
  shown(list: Path): string | null;
  show(list: Path, item: JsonObject): void;
}

export function recordOf(target: EditTarget): JsonObject | undefined {
  return target.workspace.record(target.collectionId, target.recordId);
}

/** The value now, read from the workspace, never from an older copy of the record. */
export function valueAt(target: EditTarget, path: Path): Json | undefined {
  const group = groupKeptBeside(target, path);
  return group ? getAt(group.now(), group.inside) : getAt(recordOf(target), path);
}

export function setValue(target: EditTarget, path: Path, value: Json): void {
  const group = groupKeptBeside(target, path);
  if (group) group.change(setInRecord(group.now(), group.inside, value));
  else target.workspace.edit(target.collectionId, target.recordId, path, value);
}

/** What stands beside the group being edited, in the object that holds it, where some of the group's choices are kept there; nothing for any other. */
export function besideGroup(target: EditTarget): Json {
  const { path = [], keptBeside } = target.within ?? {};
  return keptBeside ? Object.entries(holderAt(target, path)).filter(([key]) => key !== path.at(-1)).map(([, value]) => value) : null;
}

/** The group a path leads into, where some of it is kept beside it: how it stands now, the way on from it, and what changes it. */
function groupKeptBeside(target: EditTarget, path: Path): { readonly inside: Path; now(): JsonObject; change(group: JsonObject): void } | null {
  const { path: own, keptBeside } = target.within ?? {};
  if (!own || !keptBeside || !own.every((step, place) => step === path[place])) return null;
  return {
    inside: path.slice(own.length),
    now: () => keptBeside.read(holderAt(target, own), target.workspace.snapshot()),
    change: (group) => target.workspace.edit(target.collectionId, target.recordId, own.slice(0, -1), keptBeside.write(holderAt(target, own), group, target.workspace.snapshot())),
  };
}

/** The object that holds the value at the path. */
function holderAt(target: EditTarget, path: Path): JsonObject {
  const holder = getAt(recordOf(target), path.slice(0, -1));
  return isJsonObject(holder) ? holder : {};
}

/** Calls back after every edit for as long as an element drawn for the view is on the page, and lets go once a redraw has replaced it. */
export function followWhileShown(element: HTMLElement, target: EditTarget, follow: () => void): void {
  // What is drawn is put on the page in the same go: after that, an element that isn't there was replaced.
  let isDrawn = false;
  queueMicrotask(() => (isDrawn = true));
  const stop = target.workspace.onChange(() => {
    if (element.isConnected) isDrawn = true;
    else if (isDrawn) return stop();
    follow();
  });
}

/** Has an input show the value at the path whenever something else on the page changed it, such as the same choice offered over the 3D view. What is being typed in is left alone. */
export function followValue(input: HTMLElement, target: EditTarget, path: Path, show: (value: Json | undefined) => void): void {
  followWhileShown(input, target, () => {
    if (input !== input.ownerDocument.activeElement) show(valueAt(target, path));
  });
}
