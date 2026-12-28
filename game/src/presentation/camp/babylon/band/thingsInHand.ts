import type { HeldModel } from "../../../battle/babylon/heldModel";
import type { HeldModels } from "../../../battle/babylon/heldModels";
import { socketAt } from "../../../battle/babylon/heldModels";
import { boxOf } from "../../../battle/babylon/onBody/corners";
import type { FittedThings } from "../../../battle/babylon/onBody/fittedThings";
import type { HeldPart } from "../../../battle/fighterFigure";
import { Matrix, spotIn } from "../../../space/matrix";
import { Vector3 } from "../../../space/vector3";
import type { Borne } from "../../onFoot/bearing";
import type { SetIn } from "../../onFoot/home/relicWindow";
import type { CampFigure } from "../../road/campLook";
import { inHands } from "../../road/campLook";
import type { Marker } from "../../road/cemetery";
import type { Pose } from "../../road/poses";
import { placeMatrix, scaleFor, SUNK } from "../campModels";
import type { LaidDown, MoveOf } from "../laidDown";
import type { CampPose, HeldThing, Placed } from "./campPose";
import type { CastMember } from "./cast";

/** A thing made upright, with no root to mirror it as its own copy in a scene has, stands as made once it is mirrored so. */
export const MIRRORED = Matrix.Scaling(-1, 1, 1);

/** A thing that somebody holds, bears or left somewhere, and where it is. */
export interface ThingPlaced extends HeldThing {
  readonly model: HeldModel;
}

/** How a thing is held: what is drawn, and where that is in the axes of the bone it goes with. */
interface Fit {
  readonly model: HeldModel;
  readonly bone: string;
  readonly fit: Matrix;
}

/** What says where things are that people hold: their models, how they lie against a body that no hand holds, where they are once out of people's hands, and the moves all that is worked out in. */
export interface HeldWith {
  readonly models: HeldModels;
  readonly fitted: Pick<FittedThings, "of">;
  readonly laidDown: Pick<LaidDown, "onItsWay" | "left">;
  readonly moveOf: MoveOf;
}

/** What people have in their hands, and where each thing of it is: there, or on its way to where it is laid down or set up. */
export class ThingsInHand {
  private readonly by: HeldWith;
  private readonly borne: Borne | null;

  /** `borne`: what anybody may bear here; null where nobody does. */
  constructor(by: HeldWith, borne: Borne | null) {
    this.by = by;
    this.borne = borne;
  }

  /** How a figure holds a thing, or has it laid against it; nothing while its model isn't at hand. */
  fits(figure: CampFigure, part: HeldPart): readonly Fit[] {
    const { models, fitted, moveOf } = this.by;
    const model = models.get(part.model);
    if (!model) return [];
    if (!part.fitted) return [{ model, bone: part.bone, fit: models.fit(part, model) }];
    // It is laid between whatever else is there, so all of that has to be at hand.
    if (figure.held.some((other) => !models.get(other.model))) return [];
    return fitted.of(figure, (clip) => moveOf(figure, clip)?.body ?? null).filter((laid) => laid.part === part);
  }

  /** All a figure has in its hands in a pose, what it bears too. */
  inPose(figure: CampFigure, pose: Pose): readonly HeldPart[] {
    return [...inHands(figure, pose), ...this.borneIn(pose)];
  }

  /** Whether something that is borne is at hand; it is made ready if not. */
  hasBorne(marker: Marker): boolean {
    return !this.borne || this.by.models.ask(this.borne[marker].model) !== "waiting";
  }

  /** What somebody holds, or has laid down before them, or is setting into its place, who holds their body so. */
  held({ figure, pose, putDown, setIn }: CastMember, body: Placed): readonly ThingPlaced[] {
    return inHands(figure, pose).flatMap((part) =>
      this.placed(figure, part, body, (inHand, model) => {
        if (setIn && part.fitted === "hugged") return onItsWayIn(inHand, model, setIn);
        return putDown ? this.by.laidDown.onItsWay(figure, part, inHand, putDown) : inHand;
      })
    );
  }

  /** What somebody left somewhere, or bears, who holds their body so. */
  besides({ figure, pose, left, setUp }: CastMember, body: Placed): readonly ThingPlaced[] {
    const leftThere = left ? figure.held.flatMap((part) => this.placed(figure, part, body, (inHand) => this.by.laidDown.left(figure, part, left) ?? inHand)) : [];
    const borne = this.borneIn(pose).flatMap((part) => {
      return this.placed(figure, part, body, (inHand) => (setUp && setUp.share > 0 ? Matrix.DecomposeLerp(inHand, MIRRORED.multiply(placeMatrix(setUp)), setUp.share) : inHand));
    });
    return [...leftThere, ...borne];
  }

  /** The end of the longest thing somebody holds that is further from their hand, such as a spade's blade; null for whoever holds nothing. */
  endOf({ held, body, row, placement }: CampPose): Vector3 | null {
    const things = held.flatMap(({ part, at }) => {
      const [model, socket] = [this.by.models.get(part.model), body.sockets.get(part.bone)];
      return model && socket ? [{ at, model, socket }] : [];
    });
    const longest = things.toSorted((one, other) => other.model.length - one.model.length)[0];
    if (!longest) return null;
    const { at, model, socket } = longest;
    const bottom = Math.min(...model.corners.map(({ y }) => y));
    const hand = spotIn(Vector3.Zero(), socketAt(socket, row, placement));
    const [low, high] = [bottom, bottom + model.length].map((y) => spotIn(new Vector3(0, y, 0), at)) as [Vector3, Vector3];
    return Vector3.Distance(low, hand) > Vector3.Distance(high, hand) ? low : high;
  }

  /** Where that is or would be which somebody has both arms round as they hold their body; null for whoever brings nothing, or while it isn't at hand. */
  inArms(figure: CampFigure, { body, row, placement }: Placed): Matrix | null {
    const part = figure.held.find(({ fitted }) => fitted === "hugged");
    const [fit] = part ? this.fits(figure, part) : [];
    const socket = fit && body.sockets.get(fit.bone);
    return socket ? fit.fit.multiply(socketAt(socket, row, placement)) : null;
  }

  /** What somebody bears in a pose. */
  private borneIn({ bears }: Pose): readonly HeldPart[] {
    return bears && this.borne ? [this.borne[bears]] : [];
  }

  /** A thing where it is, going by where it would be in the hand; none while its model isn't at hand. */
  private placed(figure: CampFigure, part: HeldPart, { body, row, placement }: Placed, where: (inHand: Matrix, model: HeldModel) => Matrix): readonly ThingPlaced[] {
    return this.fits(figure, part).flatMap(({ model, bone, fit }) => {
      const socket = body.sockets.get(bone);
      return socket ? [{ part, model, at: where(fit.multiply(socketAt(socket, row, placement)), model) }] : [];
    });
  }
}

/** Where a thing is on its way from somebody's hands into its place, as large there as goes in: it comes up to that height, and to that size, before it goes in, so that it fits by then. */
function onItsWayIn(inHand: Matrix, model: HeldModel, { fits, height, clears, risen, share, ...at }: SetIn): Matrix {
  const { min, max } = boxOf(model.corners);
  // It stands on a floor there, so it doesn't sink into it as things sink into the ground.
  const place = MIRRORED.multiply(placeMatrix({ ...at, height: height + clears + SUNK, scale: scaleFor(fits, max.subtract(min)) }));
  const [from, to] = [inHand, place].map((matrix) => matrix.getTranslation()) as [Vector3, Vector3];
  const aside = Vector3.Lerp(from, to, share).subtract(Vector3.Lerp(from, to, risen));
  return Matrix.DecomposeLerp(inHand, place, risen).multiply(Matrix.Translation(aside.x, 0, aside.z));
}
