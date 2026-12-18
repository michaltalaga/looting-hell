import type { OpenSections } from "../openSections.ts";
import { h } from "./dom.ts";

/** A section that folds away under its title, open or shut as it was left, kept by its key. */
export function foldable(key: string, sections: OpenSections, atFirst: boolean, className: string, summary: readonly (Node | string)[], ...children: (Node | null)[]): HTMLDetailsElement {
  const section = h("details", { className: `foldable ${className}`, attrs: { "data-fold": key } }, h("summary", {}, ...summary), ...children);
  section.open = sections.isOpen(key, atFirst);
  section.addEventListener("toggle", () => sections.setOpen(key, section.open));
  return section;
}
