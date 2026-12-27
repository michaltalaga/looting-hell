import { feetOf, Strides } from "../../battle/babylon/stride";
import { glideAlong, walksAlong } from "../../battle/babylon/footwork";
import { movesOf } from "../onFoot/carrying";
import type { Bearers, Steps } from "../onFoot/carrying";
import { ownGait } from "../onFoot/ownWalk";
import type { Walker } from "../onFoot/walking";
import type { CampFigure } from "../road/campLook";
import type { CampBand } from "./campBand";
import { turnOf } from "./campModels";

/** Works out everybody's steps from how their own bodies walk; whoever has no such move yet, or no feet, glides. */
export const walkerOf = (band: CampBand, figureOf: (id: string) => CampFigure | null): Walker => (id, from, way, { gait, turn, ...rest }) => {
  const figure = figureOf(id);
  const [standing, walking] = [gait.stands.clip, gait.walk].map((clip) => (figure ? band.moveOf(figure, clip) : null));
  const placed = { x: from.x, z: from.z, heading: turnOf(from.turn) };
  const how = { ...ownGait(id, gait.rounds), heading: turnOf(turn), ...rest };
  return standing && walking ? walksAlong({ standing: { body: standing.body, row: standing.rows.start }, walking }, placed, way, how) : [glideAlong(placed, way, how)];
};

const strides = new Strides();

/** How somebody with this figure walks as one of two with a stretcher, once they have all the moves for it at hand; null until then, and for a figure that has none. */
export function bearersSteps(band: CampBand, figure: CampFigure, bearer: keyof Bearers<unknown>): Steps | null {
  const { standing, walking, all } = movesOf(bearer);
  if (!band.hasReady(figure, all)) return null;
  const [stands, walks] = [band.moveOf(figure, standing), band.moveOf(figure, walking)];
  if (!stands || !walks) return null;
  const { start, end } = walks.rows;
  const feet = feetOf(walks.body.joints, walks.rows).map((foot) => walks.body.joints.indexOf(foot as Float32Array));
  // How far their feet are from where they are as they stand.
  const off = (row: number) => feet.reduce((sum, foot) => sum + apart(placeOf(walks.body.joints[foot], row), placeOf(stands.body.joints[foot], stands.rows.start)), 0);
  const rows = Array.from({ length: end - start }, (_, index) => start + index);
  const nearest = rows.reduce((best, row) => (off(row) < off(best) ? row : best), start);
  return { stride: strides.of(walks.body, walks.rows), settles: (nearest - start) / (end - start) };
}

type Triple = readonly [number, number, number];
const placeOf = (joint: Float32Array | undefined, row: number): Triple => [0, 1, 2].map((axis) => joint?.[row * 3 + axis] ?? 0) as unknown as Triple;
const apart = (one: Triple, other: Triple): number => Math.hypot(one[0] - other[0], one[1] - other[1], one[2] - other[2]);
