import type { EditTarget } from "./editTarget.ts";
import { h } from "./dom.ts";
import { foldable } from "./foldable.ts";
import { sectionKey, sectionsOf } from "./folds.ts";

/** What the box about a record's made file shows. */
export interface MadeParts {
  /** The state of the file and the button that makes it, where a tool can. */
  readonly bar: HTMLElement | null;
  readonly isMade: boolean;
  /** The fields that say what the file is made from, and drafts to pick a source from. */
  readonly how: readonly HTMLElement[];
}

/** The file made from a record, such as its 3D model: how it stands, and folded under that, what it is made from. Null where there is neither. */
export function madeBox(target: EditTarget, { bar, isMade, how }: MadeParts): HTMLElement | null {
  if (!bar && how.length === 0) return null;
  // Open by itself until the file is made, since choosing what to make it from is then the next thing to do.
  const fold = how.length > 0 ? foldable(sectionKey(target, [], isMade ? "made-from" : "make-from"), sectionsOf(target), !isMade, "made-from", ["How it is made"], h("div", { className: "record-fields" }, ...how)) : null;
  return h("section", { className: "made-box" }, bar, fold);
}
