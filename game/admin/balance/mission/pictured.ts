import type { FighterKind } from "../../../src/domain/model/fighterKind.ts";
import { h } from "../../editor/view/dom.ts";

/** The address of a fighter's portrait; null for one who has none yet. */
export type PortraitOf = (kind: FighterKind) => string | null;

/** A fighter's portrait, or where there is none yet, the first letter of what they are called. */
export function pictured(kind: FighterKind, portraitOf: PortraitOf): HTMLElement {
  const url = portraitOf(kind);
  return url ? h("img", { className: "portrait", attrs: { src: url, alt: "" } }) : h("span", { className: "portrait", attrs: { "aria-hidden": "true" } }, kind.name.slice(0, 1));
}
