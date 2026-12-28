import type { About, Child, PieceOf } from "../piece";
import { line } from "../pieces";

/** How far something has come of all its levels, as a row of pips, those reached lit; `words` may stand after them. */
export function levelPips(level: number, maxLevel: number, about: About = { unread: true }, ...words: readonly Child[]): PieceOf<"part"> {
  const pips = Array.from({ length: maxLevel }, (_, index) => line({ name: index < level ? "pip pip-on" : "pip" }));
  return line({ ...about, name: "pips" }, ...pips, ...words);
}
