import type { Child, ElementOptions } from "./el";
import { el } from "./el";

/** How far something has come of all its levels, as a row of pips, those reached lit; `words` may stand after them. */
export function levelPips(level: number, maxLevel: number, attrs: ElementOptions["attrs"] = { "aria-hidden": "true" }, ...words: readonly Child[]): HTMLElement {
  const pips = Array.from({ length: maxLevel }, (_, index) => el("span", { className: index < level ? "pip pip-on" : "pip" }));
  return el("span", { className: "pips", attrs }, ...pips, ...words);
}
