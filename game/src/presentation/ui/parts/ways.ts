import type { Child, PieceOf } from "../piece";
import { box, foot } from "../pieces";
import type { Place } from "../place";
import "./ways.css";

/** What stands in each corner. */
export interface Ways {
  /** The way back first, then whatever else there is. */
  readonly left: readonly Child[];
  /** The way on last, right in its corner, and before it whatever else leads on. */
  readonly right: readonly Child[];
  /** Has whoever holds this know where the right corner's are. */
  readonly rightPlace?: Place;
}

/**
 * The buttons at the foot of a screen, alike on every one (Michal, 2026-12-27; `docs/design/ui-kits.md`, "Where buttons
 * stand"): the way back in the left corner of the window, the way on in the right one. They lie over the screen; one that has
 * something of its own down there leaves them `--ways-room`.
 */
export const ways = ({ left, right, rightPlace }: Ways, name = ""): PieceOf<"part"> => foot({ name: `ways ${name}` }, box({ name: "ways-left" }, ...left), { ...box({ name: "ways-right" }, ...right), place: rightPlace });
