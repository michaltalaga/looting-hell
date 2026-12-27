import { Matrix, Vector3 } from "@babylonjs/core";
import type { HeldModel } from "../../../battle/babylon/heldModel";
import type { HeldModels } from "../../../battle/babylon/heldModels";
import { socketAt } from "../../../battle/babylon/heldModels";
import type { HeldPart } from "../../../battle/fighterFigure";
import type { Borne } from "../../onFoot/bearing";
import { inHands } from "../../road/campLook";
import type { CampFigure } from "../../road/campLook";
import type { Marker } from "../../road/cemetery";
import type { Pose } from "../../road/poses";
import { placeMatrix } from "../campModels";
import type { LaidDown } from "../laidDown";
import type { CampPose, HeldThing, Placed } from "./campPose";
import type { CastMember } from "./cast";

/** A thing made upright, with no root to mirror it as its own copy in a scene has, stands as made once it is mirrored so. */
export const MIRRORED = Matrix.Scaling(-1, 1, 1);

/** A thing that somebody holds, bears or left somewhere, and where it is. */
export interface ThingPlaced extends HeldThing {
  readonly model: HeldModel;
}

/** What people have in their hands, and where each thing of it is: there, or on its way to where it is laid down or set up. */
export class ThingsInHand {
  private readonly models: HeldModels;
  private readonly laidDown: Pick<LaidDown, "onItsWay" | "left">;
  private readonly borne: Borne | null;

  /** `laidDown`: where things are once out of people's hands. `borne`: what anybody may bear here; null where nobody does. */
  constructor(models: HeldModels, laidDown: Pick<LaidDown, "onItsWay" | "left">, borne: Borne | null) {
    this.models = models;
    this.laidDown = laidDown;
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

  /** What somebody holds, or has laid down before them, who holds their body so. */
  held({ figure, pose, putDown }: CastMember, body: Placed): readonly ThingPlaced[] {
    return inHands(figure, pose).flatMap((part) => this.placed(part, body, (inHand) => (putDown ? this.laidDown.onItsWay(figure, part, inHand, putDown) : inHand)));
  }

  /** What somebody left somewhere, or bears, who holds their body so. */
  besides({ figure, pose, left, setUp }: CastMember, body: Placed): readonly ThingPlaced[] {
    const leftThere = left ? figure.held.flatMap((part) => this.placed(part, body, (inHand) => this.laidDown.left(figure, part, left) ?? inHand)) : [];
    const borne = this.borneIn(pose).flatMap((part) => {
      return this.placed(part, body, (inHand) => (setUp && setUp.share > 0 ? Matrix.DecomposeLerp(inHand, MIRRORED.multiply(placeMatrix(setUp)), setUp.share) : inHand));
    });
    return [...leftThere, ...borne];
  }

  /** The end of the longest thing somebody holds that is further from their hand, such as a spade's blade; null for whoever holds nothing. */
  endOf({ held, body, row, placement }: CampPose): Vector3 | null {
    const things = held.flatMap(({ part, at }) => {
      const [model, socket] = [this.models.get(part.model), body.sockets.get(part.bone)];
      return model && socket ? [{ at, model, socket }] : [];
    });
    const longest = things.toSorted((one, other) => other.model.length - one.model.length)[0];
    if (!longest) return null;
    const { at, model, socket } = longest;
    const bottom = Math.min(...model.corners.map(({ y }) => y));
    const hand = Vector3.TransformCoordinates(Vector3.Zero(), socketAt(socket, row, placement));
    const [low, high] = [bottom, bottom + model.length].map((y) => Vector3.TransformCoordinates(new Vector3(0, y, 0), at)) as [Vector3, Vector3];
    return Vector3.Distance(low, hand) > Vector3.Distance(high, hand) ? low : high;
  }

  /** What somebody bears in a pose. */
  private borneIn({ bears }: Pose): readonly HeldPart[] {
    return bears && this.borne ? [this.borne[bears]] : [];
  }

  /** A thing where it is, going by where it would be in the hand; none while its model isn't at hand. */
  private placed(part: HeldPart, { body, row, placement }: Placed, where: (inHand: Matrix) => Matrix): readonly ThingPlaced[] {
    const [model, socket] = [this.models.get(part.model), body.sockets.get(part.bone)];
    return model && socket ? [{ part, model, at: where(this.models.inHand(part, model, socket, row, placement)) }] : [];
  }
}
