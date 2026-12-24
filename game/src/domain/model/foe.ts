import type { FighterKind } from "./fighterKind";
import type { Stats } from "./stats";

/** A kind of fighter met on missions and never hired, such as an imp: its numbers and its gear. Content, as data. */
export interface FoeType extends FighterKind {
  readonly stats: Stats;
  /** What each of them carries, by id; those without a weapon strike with bare hands. */
  readonly equipment: readonly string[];
}
