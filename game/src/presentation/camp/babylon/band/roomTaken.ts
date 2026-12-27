import { Vector3 } from "@babylonjs/core";
import type { HeldModels } from "../../../battle/babylon/heldModels";
import type { Room } from "../../../battle/room/room";
import type { CampFigure } from "../../road/campLook";
import type { Pose } from "../../road/poses";
import { movesIn, poseShown } from "../../road/poses";
import { figureRoom } from "../figureRoom";
import type { BandMoves } from "./bandMoves";
import type { ThingsInHand } from "./thingsInHand";

/** What a figure's room is measured on: its moves, and the things it holds. */
export interface MeasuredOn {
  readonly moves: Pick<BandMoves, "moveOf" | "hasReady">;
  readonly things: Pick<ThingsInHand, "inPose">;
  readonly models: Pick<HeldModels, "ask" | "fit">;
}

/** The room a figure takes in all of these poses together, with what it holds, or `but` its hands; it is waited for until all of its moves and things are at hand, as it would come out too small before, and null for one that can't be shown. */
export function roomTaken({ moves, things, models }: MeasuredOn, figure: CampFigure, poses: readonly Pose[], but?: "hands"): Room | null | "waiting" {
  const shown = poses.map((pose) => poseShown(pose, figure));
  const held = [...new Set(shown.flatMap((pose) => things.inPose(figure, pose)))].map((part) => ({ part, model: models.ask(part.model) }));
  if (!moves.hasReady(figure, shown.flatMap(movesIn), false) || held.some(({ model }) => model === "waiting")) return "waiting";
  const holds = held.flatMap(({ part, model }) => {
    if (!model || model === "waiting") return [];
    const corners = model.corners.map((corner) => Vector3.TransformCoordinates(corner, models.fit(part, model)));
    return [{ isHeldIn: (pose: Pose) => things.inPose(figure, pose).includes(part), bone: part.bone, corners }];
  });
  return figureRoom({ show: figure.show, holds, moveOf: (clip) => moves.moveOf(figure, clip) }, shown, but);
}
