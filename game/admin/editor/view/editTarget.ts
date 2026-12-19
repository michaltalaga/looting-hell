import type { Json, JsonObject } from "../json.ts";
import type { OpenSections } from "../openSections.ts";
import { getAt } from "../paths.ts";
import type { Path } from "../paths.ts";
import type { SourceFiles } from "../sourceFiles.ts";
import type { Workspace } from "../workspace.ts";

/** One record being edited, and how to draw the view again after a change that adds or removes inputs. */
export interface EditTarget {
  readonly workspace: Workspace;
  readonly collectionId: string;
  readonly recordId: string;
  readonly redraw: () => void;
  /** Where files for file fields are kept; without it they can't be changed. */
  readonly files?: SourceFiles | null;
  /** Which folding sections (lists, Advanced) are open, so they stay as they were left when the view is drawn again. */
  readonly sections?: OpenSections;
  /** Called when a file was put in a file field, so what is taken from it follows, such as the colours of a picture. */
  readonly onFileSet?: (path: Path, file: string) => void;
  /** What else an item of a list shows besides its fields, such as the state of what a factory made for it. */
  readonly itemPanels?: (path: Path, item: JsonObject) => readonly HTMLElement[];
}

export function recordOf(target: EditTarget): JsonObject | undefined {
  return target.workspace.record(target.collectionId, target.recordId);
}

/** The value now, read from the workspace, never from an older copy of the record. */
export function valueAt(target: EditTarget, path: Path): Json | undefined {
  return getAt(recordOf(target), path);
}

export function setValue(target: EditTarget, path: Path, value: Json): void {
  target.workspace.edit(target.collectionId, target.recordId, path, value);
}
