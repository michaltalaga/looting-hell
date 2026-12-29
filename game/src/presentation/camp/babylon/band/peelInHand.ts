import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import type { HeldModel } from "../../../battle/babylon/heldModel";
import type { HeldModels } from "../../../battle/babylon/heldModels";
import { socketAt } from "../../../battle/babylon/heldModels";
import type { HeldPart } from "../../../battle/fighterFigure";
import { SOCKET_HAND } from "../../../battle/fighterFigure";
import type { Borne } from "../../onFoot/bearing";
import { BEARINGS } from "../../onFoot/bearing";
import { PEEL } from "../../onFoot/home/peel";
import { inHands } from "../../road/campLook";
import type { CampFigure } from "../../road/campLook";
import { turnOf } from "../campModels";
import type { MoveOf } from "../laidDown";
import type { Placed } from "./campPose";
import type { CastMember } from "./cast";
import { MIRRORED, onItsWayIn, onItsWayUp } from "./onTheWay";

const LEFT_HAND = "socket_hand_l";
/** What lies on the board has its front to whoever bears it, as it is to look out of its window. */
const LIES = MIRRORED.multiply(Matrix.RotationY(Math.PI)).multiply(Matrix.Translation(0, 0, PEEL.ahead));

/** The long shovel somebody bears: its shaft goes with their hands, its board hangs level from the end of that whichever way it leans, reaching ahead of them, and what they bring lies on the board. */
export class PeelInHand {
  private readonly models: Pick<HeldModels, "get" | "fit">;
  private readonly moveOf: MoveOf;
  private readonly parts: Pick<Borne, "peel" | "peelBoard">;

  constructor(models: Pick<HeldModels, "get" | "fit">, moveOf: MoveOf, parts: Pick<Borne, "peel" | "peelBoard">) {
    this.models = models;
    this.moveOf = moveOf;
    this.parts = parts;
  }

  /** The shovel, in two parts. */
  get itself(): readonly HeldPart[] {
    return [this.parts.peel, this.parts.peelBoard];
  }

  /** Where its board, or what lies on that, is in the axes of the hand as somebody stands with it; null while their moves, or its model, aren't at hand. */
  atRest(figure: CampFigure, part: HeldPart): Matrix | null {
    const body = this.moveOf(figure, BEARINGS.peel.gait.stands.clip)?.body;
    const socket = body?.sockets.get(SOCKET_HAND);
    const placed = body && { body, row: 0, placement: Matrix.Identity() };
    const shaft = placed && this.shaftIn(placed);
    return socket && shaft ? this.onItsEnd(part, endOf(shaft), Matrix.Identity()).multiply(Matrix.Invert(socketAt(socket, 0, Matrix.Identity()))) : null;
  }

  /** All of it, and what is on it, for somebody who holds their body so. */
  held({ figure, pose, turn, setUp, setIn, reaches }: CastMember, body: Placed): readonly { readonly part: HeldPart; readonly model: HeldModel; readonly at: Matrix }[] {
    const inHand = this.shaftIn(body);
    if (!inHand) return [];
    const shaft = onItsWayUp(reaches ? reaching(inHand, handsOf(body), Vector3.Lerp(endOf(inHand), new Vector3(reaches.x, reaches.height, reaches.z), reaches.share)) : inHand, setUp);
    // It is planted facing the way whoever does that faces, so its board never turns.
    const ahead = Matrix.RotationY(turnOf(turn));
    const brought = inHands(figure, pose).filter(({ fitted }) => fitted === "aloft");
    return [...this.itself, ...brought].flatMap((part) => {
      const model = this.models.get(part.model);
      if (!model) return [];
      if (part === this.parts.peel) return [{ part, model, at: shaft }];
      // What goes into a window is on its way there from where the hands alone would have it, as the shovel's end is.
      const isGoingIn = setIn && part !== this.parts.peelBoard;
      return [{ part, model, at: isGoingIn ? onItsWayIn(this.onItsEnd(part, endOf(inHand), ahead), model, setIn) : this.onItsEnd(part, endOf(shaft), ahead) }];
    });
  }

  /** Its shaft as the hands have it. */
  private shaftIn({ body, row, placement }: Placed): Matrix | null {
    const { peel } = this.parts;
    const [model, socket] = [this.models.get(peel.model), body.sockets.get(peel.bone)];
    return model && socket ? this.models.fit(peel, model).multiply(socketAt(socket, row, placement)) : null;
  }

  private onItsEnd(part: HeldPart, end: Vector3, ahead: Matrix): Matrix {
    return (part === this.parts.peelBoard ? MIRRORED : LIES).multiply(ahead).multiply(Matrix.Translation(end.x, end.y, end.z));
  }
}

/** Where the pin is that the board swings on. */
const endOf = (shaft: Matrix): Vector3 => Vector3.TransformCoordinates(new Vector3(0, PEEL.long, 0), shaft);

/** The middle between both hands. */
function handsOf({ body, row, placement }: Placed): Vector3 {
  const [right, left] = [SOCKET_HAND, LEFT_HAND].flatMap((hand) => body.sockets.get(hand) ?? []).map((socket) => socketAt(socket, row, placement).getTranslation()) as [Vector3, Vector3 | undefined];
  return left ? Vector3.Center(right, left) : right;
}

/** The shaft with its end there: it leans that way between the hands, and is pushed through them for the rest. */
function reaching(shaft: Matrix, hands: Vector3, end: Vector3): Matrix {
  const way = Vector3.TransformNormal(Vector3.Up(), shaft).normalize();
  const foot = shaft.getTranslation();
  const held = foot.add(way.scale(Vector3.Dot(hands.subtract(foot), way)));
  const leans = Quaternion.FromUnitVectorsToRef(way, end.subtract(held).normalize(), new Quaternion());
  const leant = shaft.multiply(Matrix.Translation(-held.x, -held.y, -held.z)).multiply(Matrix.FromQuaternionToRef(leans, new Matrix())).multiply(Matrix.Translation(held.x, held.y, held.z));
  const { x, y, z } = end.subtract(endOf(leant));
  return leant.multiply(Matrix.Translation(x, y, z));
}
