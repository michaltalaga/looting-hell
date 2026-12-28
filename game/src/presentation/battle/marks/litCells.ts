import type { TacticalHighlights } from "../../../application/battle/tactics/tacticalHighlights";
import type { Point } from "../../../domain/battle/point";

/** One kind of light on a grid's cells: what it is called, and which cells of what the battle lights up have it. */
interface LitCells {
  readonly kind: string;
  readonly of: (highlights: TacticalHighlights) => readonly Point[];
}

const pointedTo = (does: "walk" | "strike"): LitCells["of"] => ({ pointed }) => (pointed?.does === does ? [pointed.at] : []);

/**
 * Every kind there is, whatever draws it, the ground first: a cell of several shows the last of them. Each look says of each kind how it is
 * lit there, by its name, so a new one is a line here and one in each look.
 */
export const LIT_CELLS = [
  // Looking the ground over: what is free to walk on, and what is closed.
  { kind: "open", of: ({ open }) => open },
  { kind: "closed", of: ({ closed }) => closed },
  // Where the one acting may walk, and where to carry out what they came for.
  { kind: "walk", of: ({ walks }) => walks },
  { kind: "wayOut", of: ({ wayOut }) => wayOut },
  { kind: "acting", of: ({ acting }) => (acting ? [acting] : []) },
  // Whom they may strike.
  { kind: "target", of: ({ targets }) => targets },
  // What the player points at, to go there or to strike.
  { kind: "pointedWalk", of: pointedTo("walk") },
  { kind: "pointedStrike", of: pointedTo("strike") },
] as const satisfies readonly LitCells[];

export type LitKind = (typeof LIT_CELLS)[number]["kind"];
