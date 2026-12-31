import type { HeldPart } from "../../battle/fighterFigure";
import type { HeldModel } from "../../figures/heldModel";
import type { HeldModels } from "../../figures/heldModels";
import { socketAt } from "../../figures/heldModels";
import type { FittedThings } from "../../figures/onBody/fittedThings";
import type { Matrix } from "../../space/matrix";
import { spotIn } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";
import type { Borne } from "../onFoot/bearing";
import type { CampFigure } from "../road/campLook";
import { inHands } from "../road/campLook";
import type { Burden, Pose } from "../road/poses";
import type { CampPose, HeldThing, Placed } from "./campPose";
import type { CastMember } from "./cast";
import type { LaidDown, MoveOf } from "./laidDown";
import { bitten } from "./bitten";
import { onItsWayIn, onItsWayUp } from "./onTheWay";
import { PeelInHand } from "./peelInHand";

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
  private readonly peel: PeelInHand | null;

  /** `borne`: what anybody may bear here; null where nobody does. */
  constructor(by: HeldWith, borne: Borne | null) {
    this.by = by;
    this.borne = borne;
    this.peel = borne && new PeelInHand(by.models, by.moveOf, borne);
  }

  /** How a figure holds a thing, or has it laid against it; nothing while its model isn't at hand. */
  fits(figure: CampFigure, part: HeldPart): readonly Fit[] {
    const { models, fitted, moveOf } = this.by;
    const model = models.get(part.model);
    if (!model) return [];
    if (!part.fitted) return [{ model, bone: part.bone, fit: models.fit(part, model) }];
    if (part.fitted === "bitten") return [{ model, bone: part.bone, fit: bitten(model).multiply(models.fit(part, model)) }];
    if (part.fitted === "aloft") {
      const fit = this.peel?.atRest(figure, part);
      return fit ? [{ model, bone: part.bone, fit }] : [];
    }
    // It is laid between whatever else is there, so all of that has to be at hand.
    if (figure.held.some((other) => !models.get(other.model))) return [];
    return fitted.of(figure, (clip) => moveOf(figure, clip)?.body ?? null).filter((laid) => laid.part === part);
  }

  /** All a figure has in its hands in a pose, what it bears too. */
  inPose(figure: CampFigure, pose: Pose): readonly HeldPart[] {
    return [...inHands(figure, pose), ...this.borneIn(figure, pose)];
  }

  /** Whether something that is borne is at hand; it is made ready if not. */
  hasBorne(burden: Burden): boolean {
    return this.partsOf(burden).map(({ model }) => this.by.models.ask(model) !== "waiting").every(Boolean);
  }

  /** What somebody holds, or has laid down before them, or is setting into its place, who holds their body so. */
  held(member: CastMember, body: Placed): readonly ThingPlaced[] {
    const { figure, pose, putDown, setIn } = member;
    const inTheirs = inHands(figure, pose).filter(({ fitted }) => fitted !== "aloft").flatMap((part) =>
      this.placed(figure, part, body, (inHand, model) => {
        if (setIn && part.fitted === "hugged") return onItsWayIn(inHand, model, setIn);
        return putDown ? this.by.laidDown.onItsWay(figure, part, inHand, putDown) : inHand;
      })
    );
    return pose.bears === "peel" && this.peel ? [...inTheirs, ...this.peel.held(member, body)] : inTheirs;
  }

  /** What somebody left somewhere, or bears to where it is to mark a grave, who holds their body so. */
  besides({ figure, pose, left, setUp }: CastMember, body: Placed): readonly ThingPlaced[] {
    const leftThere = left ? figure.held.flatMap((part) => this.placed(figure, part, body, (inHand) => this.by.laidDown.left(figure, part, left) ?? inHand)) : [];
    const borne = (pose.bears === "peel" ? [] : this.borneIn(figure, pose)).flatMap((part) => this.placed(figure, part, body, (inHand) => onItsWayUp(inHand, setUp)));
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

  /** What somebody bears in a pose, in their hands or in their mouth. */
  private borneIn(figure: CampFigure, { bears, inMouth }: Pose): readonly HeldPart[] {
    const bitten = inMouth === undefined ? null : this.borne?.inMouth(inMouth, figure);
    return [...(bears ? this.partsOf(bears) : []), ...(bitten ? [bitten] : [])];
  }

  private partsOf(burden: Burden): readonly HeldPart[] {
    if (burden === "peel") return this.peel?.itself ?? [];
    return this.borne ? [this.borne[burden]] : [];
  }

  /** A thing where it is, going by where it would be in the hand; none while its model isn't at hand. */
  private placed(figure: CampFigure, part: HeldPart, { body, row, placement }: Placed, where: (inHand: Matrix, model: HeldModel) => Matrix): readonly ThingPlaced[] {
    return this.fits(figure, part).flatMap(({ model, bone, fit }) => {
      const socket = body.sockets.get(bone);
      return socket ? [{ part, model, at: where(fit.multiply(socketAt(socket, row, placement)), model) }] : [];
    });
  }
}
