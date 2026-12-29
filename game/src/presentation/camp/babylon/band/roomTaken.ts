import { Vector3 } from "@babylonjs/core";
import { ARMS_FULL, CLIPS } from "../../../battle/babylon/fighterClips";
import type { HeldModels } from "../../../battle/babylon/heldModels";
import type { Room } from "../../../battle/room/room";
import { BEARINGS } from "../../onFoot/bearing";
import type { CampFigure } from "../../road/campLook";
import type { Pose } from "../../road/poses";
import { movesIn, poseShown } from "../../road/poses";
import { figureRoom } from "../figureRoom";
import type { BandMoves } from "./bandMoves";
import type { ThingsInHand } from "./thingsInHand";

/** The moves in which things are laid against a body, and that in which they lie on the end of what it bears. */
const FITTED_IN: readonly string[] = [CLIPS.idle, ARMS_FULL.idle];
const ALOFT_IN = BEARINGS.peel.gait.stands.clip;

/** What a figure's room is measured on: its moves, and the things it holds. */
export interface MeasuredOn {
  readonly moves: Pick<BandMoves, "moveOf" | "hasReady">;
  readonly things: Pick<ThingsInHand, "inPose" | "fits">;
  readonly models: Pick<HeldModels, "ask">;
}

/** The room a figure takes in all of these poses together, with what it holds, or `but` its hands; it is waited for until all of its moves and things are at hand, as it would come out too small before, and null for one that can't be shown. */
export function roomTaken({ moves, things, models }: MeasuredOn, figure: CampFigure, poses: readonly Pose[], but?: "hands"): Room | null | "waiting" {
  const shown = poses.map((pose) => poseShown(pose, figure));
  const held = [...new Set(shown.flatMap((pose) => things.inPose(figure, pose)))].map((part) => ({ part, model: models.ask(part.model) }));
  const needed = [...shown.flatMap(movesIn), ...held.flatMap(({ part: { fitted } }) => (fitted === "aloft" ? ALOFT_IN : fitted ? FITTED_IN : []))];
  if (!moves.hasReady(figure, needed, false) || held.some(({ model }) => model === "waiting")) return "waiting";
  const holds = held.flatMap(({ part }) => things.fits(figure, part).map(({ model, bone, fit }) => ({ isHeldIn: (pose: Pose) => things.inPose(figure, pose).includes(part), bone, corners: model.corners.map((corner) => Vector3.TransformCoordinates(corner, fit)) })));
  return figureRoom({ show: figure.show, holds, moveOf: (clip) => moves.moveOf(figure, clip) }, shown, but);
}
