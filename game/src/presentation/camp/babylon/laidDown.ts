import { Matrix } from "@babylonjs/core";
import type { BakedBody, ClipRows } from "../../battle/babylon/bakedBody";
import { roomOfHeld } from "../../battle/babylon/heldModel";
import type { HeldModels } from "../../battle/babylon/heldModels";
import { socketAt } from "../../battle/babylon/heldModels";
import { laidFlat } from "../../battle/babylon/laidFlat";
import { heldAt } from "../../battle/babylon/standing";
import type { HeldPart } from "../../battle/fighterFigure";
import { between } from "../../battle/room/room";
import type { Room } from "../../battle/room/room";
import { ON_THE_GROUND } from "../onFoot/layingDown";
import type { Left, Stance } from "../onFoot/performer";
import { FREE } from "../onFoot/rooms";
import type { CampFigure } from "../road/campLook";
import type { Standing } from "../road/ground";
import { turnOf } from "./campModels";

/** Things laid down together lie clear of each other, each this much further from whoever laid them down than the last try, in metres. */
const FURTHER_OUT = 0.03;

/** Where somebody stands, on ground so high. */
type OnGround = Standing & { readonly height: number };

/** A move of a figure, once it is ready; null before. */
export type MoveOf = (figure: CampFigure, clip: string) => { readonly body: BakedBody; readonly rows: ClipRows } | null;

/** Where somebody is who stands there. */
export const standsAt = ({ x, z, turn, height }: OnGround): Matrix => Matrix.RotationY(turnOf(turn)).multiply(Matrix.Translation(x, height, z));

/** Where what figures hold is once it is out of their hands: on the ground before them, to be taken up again, or left as it was at a moment of a move. */
export class LaidDown {
  private readonly held: HeldModels;
  private readonly moveOf: MoveOf;
  /** What each figure holds as it lies on the ground before it, by where the figure is. */
  private readonly laid = new WeakMap<readonly HeldPart[], ReadonlyMap<HeldPart, Matrix>>();

  constructor(held: HeldModels, moveOf: MoveOf) {
    this.held = held;
    this.moveOf = moveOf;
  }

  /** Where a thing is on its way from a hand to where it lies before whoever lays it down, or would stand to take it up; in the hand while it isn't known where it lies. */
  onItsWay(figure: CampFigure, part: HeldPart, inHand: Matrix, { share, ...at }: OnGround & { readonly share: number }): Matrix {
    const lies = share > 0 ? this.of(figure)?.get(part) : undefined;
    return lies ? Matrix.DecomposeLerp(inHand, lies.multiply(standsAt(at)), share) : inHand;
  }

  /** The room that takes, before a figure, which it holds once that is laid on the ground; it is waited for until the figure's move for it and its things are at hand. */
  room(figure: CampFigure): Room | "waiting" {
    if (!figure.campClips) return [];
    const laid = this.of(figure);
    return laid ? [...laid].flatMap(([part, place]) => this.roomThere(part, place)) : "waiting";
  }

  /** The room that takes, where the figure is, which it holds and is just laying on the ground or taking up; none while that can't be worked out. */
  roomOnItsWay(figure: CampFigure, { pose, putDown, ...at }: Stance): Room {
    const move = this.moveOf(figure, pose.clip);
    if (!putDown || !move || !this.of(figure)) return [];
    const inHand = this.held.allInHand(figure, move.body, Math.round(heldAt([move.rows], pose.at ?? 0)), standsAt({ ...at, height: 0 }));
    return inHand.flatMap(({ part, placed }) => this.roomThere(part, this.onItsWay(figure, part, placed, { ...putDown, height: 0 })));
  }

  /** Where a thing is that a figure left somewhere; null while the move it was left in isn't at hand. */
  left(figure: CampFigure, part: HeldPart, left: Left & { readonly height: number }): Matrix | null {
    const [move, model] = [this.moveOf(figure, left.clip), this.held.get(part.model)];
    const socket = move?.body.sockets.get(part.bone);
    if (!move || !socket || !model) return null;
    return this.held.inHand(part, model, socket, Math.round(heldAt([move.rows], left.at)), standsAt(left));
  }

  /** The room that takes which a figure left somewhere of what it held. */
  roomLeft(figure: CampFigure, left: Left): Room {
    return figure.held.flatMap((part) => {
      const place = this.left(figure, part, { ...left, height: 0 });
      return place ? this.roomThere(part, place) : [];
    });
  }

  private roomThere(part: HeldPart, place: Matrix): Room {
    const model = this.held.get(part.model);
    return model ? roomOfHeld(model, place) : [];
  }

  /** Where each thing a figure holds lies once it is laid on the ground: under the hand that takes it up again, and clear of the others. Null while that can't be worked out yet. */
  private of(figure: CampFigure): ReadonlyMap<HeldPart, Matrix> | null {
    const known = this.laid.get(figure.held);
    if (known) return known;
    const move = this.moveOf(figure, ON_THE_GROUND.clip);
    if (!move || figure.held.some(({ model }) => this.held.ask(model) === "waiting")) return null;
    const [row, here] = [Math.round(heldAt([move.rows], ON_THE_GROUND.at)), Matrix.Identity()];
    const laid = new Map<HeldPart, Matrix>();
    let taken: Room = [];
    for (const { part, model, placed } of this.held.allInHand(figure, move.body, row, here)) {
      const hand = socketAt(move.body.sockets.get(part.bone) as Float32Array, row, here).getTranslation();
      let place = laidFlat(model.corners, placed, hand);
      while (between(roomOfHeld(model, place), taken) < FREE) place = place.multiply(Matrix.Translation(0, 0, FURTHER_OUT));
      laid.set(part, place);
      taken = [...taken, ...roomOfHeld(model, place)];
    }
    this.laid.set(figure.held, laid);
    return laid;
  }
}
