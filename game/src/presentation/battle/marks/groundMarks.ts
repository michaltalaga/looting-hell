import type { Attack, BoardHighlights } from "../../../application/view/battle/boardHighlights";
import { isAttacked } from "../../../application/view/battle/boardHighlights";
import type { Point } from "../../../domain/battle/point";
import { isSameSpot } from "../../../domain/battle/point";
import { ENEMY_LIGHT, OWN_LIGHT, WAY_OUT_LIGHT } from "../footLight";
import type { StoreysInView } from "../storeysInView";
import type { MarkShape } from "./markShapes";
import { areaRound, discAt, lineOver, together } from "./markShapes";

/** What a mark on the ground looks like: its colour, and how much of it is laid over the ground inside it and along its edge, from none to 1. */
export interface MarkStyle {
  readonly colour: string;
  readonly inside: number;
  readonly edge: number;
}

/** How far from their middle the ring goes round somebody who can be struck, and round where the one acting would stop, in metres. */
const ROUND_ENEMY = 0.62;
const ROUND_STOP = 0.42;

/** One thing that is marked: how it looks, what of the highlights it shows, and the shape it makes of that. */
interface Mark {
  readonly name: string;
  readonly style: MarkStyle;
  readonly of: (highlights: BoardHighlights) => readonly Point[];
  readonly shape: (spots: readonly Point[], storeys: StoreysInView, highlights: BoardHighlights) => MarkShape;
}

const area: Mark["shape"] = (spots, storeys) => areaRound(storeys.among(spots));
const rings = (radius: number): Mark["shape"] => (spots, storeys) => together(storeys.among(spots).map((at) => discAt(at, storeys.riseAt(at), radius)));

/** How far the player's own weapons reach: a line in the colour of the light that their fighters stand in. */
const REACH: MarkStyle = { colour: OWN_LIGHT, inside: 0.08, edge: 0.9 };
const reached = (by: Attack): Omit<Mark, "name"> => ({ style: REACH, of: ({ reach }) => reach[by].cells, shape: (spots, storeys, { reach }) => areaRound(storeys.among(spots), reach[by].circles) });

/** What is marked on ground without cells one can see, whatever draws it; what comes later lies over what comes before. */
export const GROUND_MARKS: readonly Mark[] = [
  { name: "open ground", style: { colour: "#6cb446", inside: 0.2, edge: 0.7 }, of: ({ open }) => open, shape: area },
  { name: "watched ground", style: { colour: ENEMY_LIGHT, inside: 0.09, edge: 0.75 }, of: ({ watched }) => watchedAll(watched), shape: area },
  { name: "ground seen", style: { colour: ENEMY_LIGHT, inside: 0.12, edge: 0.12 }, of: ({ watched }) => watched.seen, shape: area },
  { name: "way out", style: { colour: WAY_OUT_LIGHT, inside: 0.2, edge: 0.8 }, of: ({ wayOut }) => wayOut, shape: area },
  { name: "walks", style: { colour: "#8f9bb0", inside: 0.04, edge: 0.6 }, of: ({ walks }) => walks, shape: area },
  { name: "ready", style: { colour: "#4a86ff", inside: 0.14, edge: 0.95 }, of: ({ ready }) => ready, shape: area },
  { name: "reach of blows", ...reached("strike") },
  { name: "reach of shots", ...reached("shoot") },
  { name: "targets", style: { colour: "#f0482c", inside: 0.35, edge: 0.95 }, of: ({ targets, pointed }) => targets.filter((at) => !pointed || !isSameSpot(pointed.at, at)), shape: rings(ROUND_ENEMY) },
  { name: "pointed enemy", style: { colour: "#ff9a80", inside: 0.45, edge: 1 }, of: ({ pointed }) => (pointed && isAttacked(pointed) ? [pointed.at] : []), shape: rings(ROUND_ENEMY) },
  { name: "beyond", style: { colour: "#ff5a3c", inside: 0, edge: 0.95 }, of: ({ way }) => way?.beyond ?? [], shape: lineToRing },
  { name: "way", style: { colour: "#eef3ff", inside: 0.2, edge: 1 }, of: ({ way, acting }) => (way && acting ? [acting, ...way.route] : []), shape: lineToRing },
  { name: "pointed ground", style: { colour: "#eef3ff", inside: 0.2, edge: 1 }, of: ({ pointed, way }) => (pointed && !isAttacked(pointed) && !way ? [pointed.at] : []), shape: rings(ROUND_STOP) },
];

/** All that is watched, one list for each watched ground: a mark is made anew only for another list. */
const watchedLists = new WeakMap<object, readonly Point[]>();
function watchedAll(watched: BoardHighlights["watched"]): readonly Point[] {
  const known = watchedLists.get(watched) ?? [...watched.seen, ...watched.heard];
  watchedLists.set(watched, known);
  return known;
}

/** A way from round somebody's feet to a ring where it ends, as far as it leads over floors in view. */
function lineToRing(way: readonly Point[], storeys: StoreysInView): MarkShape {
  const end = way.at(-1);
  if (!end) return together([]);
  const hidden = way.findIndex((at) => !storeys.shows(at));
  const line = lineOver(hidden < 0 ? way : way.slice(0, hidden), { first: ROUND_STOP, last: hidden < 0 ? ROUND_STOP : 0 });
  return together([line, ...(storeys.shows(end) ? [discAt(end, storeys.riseAt(end), ROUND_STOP)] : [])]);
}

/** Whether two lists hold the same spots. */
export function areSame(one: readonly Point[], other: readonly Point[]): boolean {
  return one === other || (one.length === other.length && one.every((at, index) => isSameSpot(at, other[index] as Point)));
}
