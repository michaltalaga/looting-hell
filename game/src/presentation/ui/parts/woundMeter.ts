import type { PieceOf } from "../piece";
import { line, mark } from "../pieces";
import "./woundMeter.css";

/** Up to this many wounds are drawn one dot each; more would wrap into rows, so they are drawn as a bar. */
const MOST_WOUND_DOTS = 6;

/**
 * A fighter's wounds: a few as dots, full for those left and hollow for those lost; many (Warcry's 8 to 30)
 * as the number left beside a bar filled as far as they go. Both are drawn shapes, so no font can change them.
 */
export function woundMeter(left: number, total: number, name = "wound-dots"): PieceOf<"part"> {
  const about = { name, label: `${left} of ${total} HP` };
  if (total <= MOST_WOUND_DOTS) return mark(about, ...Array.from({ length: total }, (_, index) => line({ name: index < left ? "wound-dot" : "wound-dot lost" })));
  return mark(about, line({ name: "wound-count" }, String(left)), leftBar(Math.max(0, left) / total));
}

/** A bar filled as far as what is left of something goes: a share from 0 to 1. */
export const leftBar = (share: number): PieceOf<"part"> => line({ name: "wound-bar" }, line({ name: "wound-fill", amounts: { left: share } }));
