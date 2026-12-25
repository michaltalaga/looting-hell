import { glideAlong, walkAlong } from "../../battle/babylon/footwork";
import type { Walker } from "../onFoot/walking";
import type { CampFigure } from "../road/campLook";
import { POSES } from "../road/poses";
import type { CampBand } from "./campBand";
import { turnOf } from "./campModels";

/** Works out everybody's steps from how their own bodies walk; whoever has no such move yet, or no feet, glides. */
export const walkerOf = (band: CampBand, figureOf: (id: string) => CampFigure | null): Walker => (id, from, way, { rounds, turn }) => {
  const figure = figureOf(id);
  const [standing, walking] = [POSES.stand.clip, "walk"].map((clip) => (figure ? band.moveOf(figure, clip) : null));
  const placed = { x: from.x, z: from.z, heading: turnOf(from.turn) };
  const gait = { rounds, heading: turnOf(turn) };
  return standing && walking ? walkAlong({ standing: { body: standing.body, row: standing.rows.start }, walking }, placed, way, gait) : glideAlong(placed, way, gait);
};
