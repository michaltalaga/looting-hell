import { MemoryOpenSections } from "../openSections.ts";
import type { OpenSections } from "../openSections.ts";
import type { Path } from "../paths.ts";
import type { EditTarget } from "./editTarget.ts";

/**
 * A folding section's key: its collection and the field keys that lead to it, without items' places,
 * so a section left open on one record is open on the others too.
 */
export function sectionKey(target: EditTarget, path: Path, section: string): string {
  return [target.collectionId, ...path.filter((step) => typeof step === "string"), section].join("/");
}

export function sectionsOf(target: EditTarget): OpenSections {
  return target.sections ?? new MemoryOpenSections();
}
