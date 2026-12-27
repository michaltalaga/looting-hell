import { Matrix, Vector3 } from "@babylonjs/core";
import type { HeldModel } from "../../../battle/babylon/heldModel";
import type { HeldModels } from "../../../battle/babylon/heldModels";
import { socketAt } from "../../../battle/babylon/heldModels";
import { heldAt } from "../../../battle/babylon/standing";
import type { HeldPart } from "../../../battle/fighterFigure";
import { roomOf } from "../../../battle/room/room";
import type { Room } from "../../../battle/room/room";
import type { Borne } from "../../onFoot/bearing";
import type { Left } from "../../onFoot/performer";
import { inHands } from "../../road/campLook";
import type { CampFigure } from "../../road/campLook";
import type { Marker } from "../../road/cemetery";
import type { Standing } from "../../road/ground";
import type { Pose } from "../../road/poses";
import { POSES } from "../../road/poses";
import { placeMatrix, turnOf } from "../campModels";
import type { BandMoves } from "./bandMoves";
import type { CampPose, Placed } from "./campPose";
import { onTheGround } from "./cast";
import type { CastMember } from "./cast";

/** A thing made upright, with no root to mirror it as its own copy in a scene has, stands as made once it is mirrored so. */
export const MIRRORED = Matrix.Scaling(-1, 1, 1);

/** Where a thing is that somebody holds, bears or left somewhere. */
export interface ThingPlaced {
  readonly model: HeldModel;
  readonly place: Matrix;
}

/** What people have in their hands, and where each thing of it is: there, on its way to the ground, or where they left it. */
export class ThingsInHand {
  private readonly models: HeldModels;
  private readonly moves: Pick<BandMoves, "moveOf">;
  private readonly borne: Borne | null;

  /** `borne`: what anybody may bear here; null where nobody does. */
  constructor(models: HeldModels, moves: Pick<BandMoves, "moveOf">, borne: Borne | null) {
    this.models = models;
    this.moves = moves;
    this.borne = borne;
  }

  /** All a figure has in its hands in a pose, what it bears too. */
  inPose(figure: CampFigure, pose: Pose): readonly HeldPart[] {
    return [...inHands(figure, pose), ...this.borneIn(pose)];
  }

  /** Whether something that is borne is at hand; it is made ready if not. */
  hasBorne(marker: Marker): boolean {
    return !this.borne || this.models.ask(this.borne[marker].model) !== "waiting";
  }

  /** Where everything is that somebody holds, bears or left somewhere, who holds their body so. */
  of({ figure, pose, putDown, left, setUp }: CastMember, body: Placed): readonly ThingPlaced[] {
    const held = (left ? figure.held : inHands(figure, pose)).flatMap((part) => {
      return this.placed(part, body, (inHand, model) => (left ? this.leftAt(figure, part, left) ?? inHand : putDown && putDown.share > 0 ? Matrix.DecomposeLerp(inHand, lying(model, putDown), putDown.share) : inHand));
    });
    const borne = this.borneIn(pose).flatMap((part) => {
      return this.placed(part, body, (inHand) => (setUp && setUp.share > 0 ? Matrix.DecomposeLerp(inHand, MIRRORED.multiply(placeMatrix(setUp)), setUp.share) : inHand));
    });
    return [...held, ...borne];
  }

  /** The end of the longest thing somebody holds that is further from their hand, such as a spade's blade; null for whoever holds nothing. */
  endOf({ held, body, row, placement }: CampPose): Vector3 | null {
    const things = held.flatMap((part) => {
      const [model, socket] = [this.models.get(part.model), body.sockets.get(part.bone)];
      return model && socket ? [{ part, model, socket }] : [];
    });
    const longest = things.toSorted((one, other) => other.model.length - one.model.length)[0];
    if (!longest) return null;
    const { part, model, socket } = longest;
    const inHand = this.models.inHand(part, model, socket, row, placement);
    const bottom = Math.min(...model.corners.map(({ y }) => y));
    const hand = Vector3.TransformCoordinates(Vector3.Zero(), socketAt(socket, row, placement));
    const [low, high] = [bottom, bottom + model.length].map((y) => Vector3.TransformCoordinates(new Vector3(0, y, 0), inHand)) as [Vector3, Vector3];
    return Vector3.Distance(low, hand) > Vector3.Distance(high, hand) ? low : high;
  }

  /** The room that takes which a figure left somewhere of what it held. */
  roomLeft(figure: CampFigure, left: Left): Room {
    return figure.held.flatMap((part) => {
      const [model, place] = [this.models.get(part.model), this.leftAt(figure, part, { ...left, height: 0 })];
      return model && place ? roomOf(model.corners.flatMap((corner) => Vector3.TransformCoordinates(corner, place).asArray())) : [];
    });
  }

  /** What somebody bears in a pose. */
  private borneIn({ bears }: Pose): readonly HeldPart[] {
    return bears && this.borne ? [this.borne[bears]] : [];
  }

  /** A thing where it is, going by where it would be in the hand; none while its model isn't at hand. */
  private placed(part: HeldPart, { body, row, placement }: Placed, where: (inHand: Matrix, model: HeldModel) => Matrix): readonly ThingPlaced[] {
    const [model, socket] = [this.models.get(part.model), body.sockets.get(part.bone)];
    return model && socket ? [{ model, place: where(this.models.inHand(part, model, socket, row, placement), model) }] : [];
  }

  /** Where a thing is that a figure left somewhere; null while the move it was left in isn't at hand. */
  private leftAt(figure: CampFigure, part: HeldPart, left: Left & { readonly height: number }): Matrix | null {
    const [move, model] = [this.moves.moveOf(figure, left.clip), this.models.get(part.model)];
    const socket = move?.body.sockets.get(part.bone);
    if (!move || !socket || !model) return null;
    return this.models.inHand(part, model, socket, Math.round(heldAt([move.rows], left.at)), onTheGround({ ...left, pose: POSES.stand }));
  }
}

/** Where a thing made upright is once it lies on the ground on its side; mirrored, as whatever hangs from a figure's bones is. */
function lying({ corners }: HeldModel, { x, z, turn, height }: Standing & { readonly height: number }): Matrix {
  const down = Matrix.Scaling(1, 1, -1).multiply(Matrix.RotationZ(Math.PI / 2));
  const lowest = Math.min(...corners.map((corner) => Vector3.TransformCoordinates(corner, down).y));
  return down.multiply(Matrix.RotationY(turnOf(turn))).multiply(Matrix.Translation(x, height - lowest, z));
}
