import type { Room } from "../../battle/room/room";
import type { FigureEngine } from "../../engine/figureEngine";
import type { HeldModel } from "../../figures/heldModel";
import { HeldModels } from "../../figures/heldModels";
import { FittedThings } from "../../figures/onBody/fittedThings";
import type { Colour } from "../../space/colour";
import { WHITE } from "../../space/colour";
import { Matrix } from "../../space/matrix";
import type { Vector3 } from "../../space/vector3";
import type { Borne } from "../onFoot/bearing";
import type { CampFigure } from "../road/campLook";
import type { Burden, Pose } from "../road/poses";
import { POSES, poseShown } from "../road/poses";
import { BandMoves } from "./bandMoves";
import { BodiesHeld } from "./bodiesHeld";
import type { CampPose } from "./campPose";
import { cornersRound, crownAt, jointAt, lineThrough, spotUnder, topOf } from "./campPose";
import type { CastMember } from "./cast";
import { onTheGround } from "./cast";
import { LaidDown } from "./laidDown";
import type { Move } from "./laidOver";
import type { LitterShown } from "./litter";
import { litterPlace, riderPlace, ropesOf } from "./litter";
import { MIRRORED } from "./onTheWay";
import { roomTaken } from "./roomTaken";
import { ThingsInHand } from "./thingsInHand";

/**
 * Draws the band where it stands about the camp: each figure doing each thing in one go for everybody doing it, so the
 * CPU only moves what they hold. What moves they have at hand, how they hold their bodies and what is in their hands
 * are pieces of their own.
 */
export class CampBand {
  /** Where what they hold is once it is out of their hands. */
  readonly laidDown: LaidDown;
  private readonly moves: BandMoves;
  private readonly bodies: BodiesHeld;
  private readonly models: HeldModels;
  private readonly things: ThingsInHand;
  private readonly engine: FigureEngine;
  private cast: readonly CastMember[] = [];
  private litters: readonly LitterShown[] = [];
  private posed: CampPose[] = [];
  private posedBy: ReadonlyMap<string, CampPose> = new Map();

  /** `borne`: what anybody may bear here; null where nobody does. `still`: nobody here ever moves, each held `at` the start of their pose, so no more of their moves is made ready. */
  constructor(engine: FigureEngine, borne: Borne | null = null, still = false) {
    this.engine = engine;
    this.moves = new BandMoves(engine, still);
    this.bodies = new BodiesHeld(this.moves);
    this.models = new HeldModels(engine);
    this.laidDown = new LaidDown(this.models, (figure, clip) => this.moves.moveOf(figure, clip));
    const fitted = new FittedThings(this.models, engine);
    this.things = new ThingsInHand({ models: this.models, fitted, laidDown: this.laidDown, moveOf: (figure, clip) => this.moves.moveOf(figure, clip) }, borne);
  }

  /** Who is in the camp now, and the stretchers there: whoever one carries is drawn on it, wherever they are said to be. */
  show(cast: readonly CastMember[], litters: readonly LitterShown[] = []): void {
    this.litters = litters;
    for (const { model, rope } of litters) for (const each of [model, rope]) this.models.ask(each);
    this.cast = cast.map((member) => ({ ...member, pose: poseShown(member.pose, member.figure) }));
    for (const { figure, pose, flows } of this.cast) {
      this.makeReady(figure, pose);
      if (flows) this.moves.ask(figure, POSES.stand.clip);
    }
  }

  /** Has a figure ready to take a pose, so that nobody waits for it once they do. */
  makeReady(figure: CampFigure, pose: Pose): void {
    const shown = poseShown(pose, figure);
    this.moves.ask(figure, shown.clip);
    for (const { clip } of pose.over ?? []) if (this.moves.has(figure, clip)) this.moves.ask(figure, clip);
    for (const { model } of this.things.inPose(figure, shown)) this.models.ask(model);
  }

  /** A move of a figure, once it is ready: for whoever works out how its steps go. */
  moveOf(figure: CampFigure, clip: string): Move | null {
    return this.moves.moveOf(figure, clip);
  }

  /** Whether a figure has all of these moves at hand that it can do at all; those it lacks are made ready, in a hurry if the player sees somebody wait for them. */
  hasReady(figure: CampFigure, clips: readonly string[], isInSight = true): boolean {
    return this.moves.hasReady(figure, clips, isInSight);
  }

  /** Has these moves of somebody at leisure made ready after everybody else's, in the next frame. */
  letWait(figure: CampFigure, clips: readonly string[]): void {
    this.moves.letWait(figure, clips);
  }

  /** Whether something that is borne is at hand; it is made ready if not. */
  hasBorne(burden: Burden): boolean {
    return this.things.hasBorne(burden);
  }

  /** The room a figure takes in all of these poses together, with what it holds, or `but` its hands; it is waited for until all of its moves and things are at hand, and null for one that can't be shown. */
  roomIn(figure: CampFigure, poses: readonly Pose[], but?: "hands"): Room | null | "waiting" {
    return roomTaken({ moves: this.moves, things: this.things, models: this.models }, figure, poses, but);
  }

  /** Whether anyone's figure is still being made ready. */
  get loading(): boolean {
    return this.moves.areComing || this.models.coming.length > 0;
  }

  /** How everybody holds their body now, who is drawn. */
  get poses(): readonly CampPose[] {
    return this.posed;
  }

  /** Where a joint of somebody is now, by its bone's name; null while they aren't drawn. */
  jointOf(id: string, bone: string): Vector3 | null {
    return this.ofDrawn(id, (pose) => jointAt(pose, bone));
  }

  /** Right over somebody's head, hat and all, as they hold it when they begin what they do now, so that it goes where they go and doesn't nod with them; null while they aren't drawn. */
  crownOf(id: string): Vector3 | null {
    const member = this.cast.find((each) => each.id === id);
    const move = member && this.moveOf(member.figure, member.pose.clip);
    return move ? this.ofDrawn(id, ({ placement }) => crownAt({ body: move.body, row: move.rows.start, placement })) : null;
  }

  /** How high somebody reaches as they are drawn now, hair, hat and all, in metres; null while they aren't. */
  topOf(id: string): number | null {
    return this.ofDrawn(id, topOf);
  }

  /** The end of the longest thing somebody holds that is further from their hand, such as a spade's blade; null while they aren't drawn, and for whoever holds nothing. */
  endOfHeld(id: string): Vector3 | null {
    return this.ofDrawn(id, (pose) => this.things.endOf(pose));
  }

  /** Where that is which somebody has both arms round, or would be if they still had; null while they aren't drawn, and for whoever brings nothing. */
  inArmsOf(id: string): Matrix | null {
    const member = this.cast.find((each) => each.id === id);
    return member ? this.ofDrawn(id, (pose) => this.things.inArms(member.figure, pose)) : null;
  }

  /** The line through the middle of somebody's body, the way it is longest as it is held now, from end to end; null while they aren't drawn. */
  lineOf(id: string): readonly [Vector3, Vector3] | null {
    return this.ofDrawn(id, lineThrough);
  }

  /** The corners of the room somebody's body takes as it is held now; none while they aren't drawn. */
  roomOf(id: string): readonly Vector3[] {
    return this.ofDrawn(id, cornersRound) ?? [];
  }

  /** Sets everybody as they are this many seconds later. `isAwaited`: the player sees nothing before all of them are ready, so there is no picture to be kept moving meanwhile. */
  update(seconds: number, isAwaited = false): void {
    if (isAwaited) this.moves.hurry();
    this.moves.goOn();
    this.bodies.goOn(seconds);
    this.posed = [];
    this.engine.begin();
    const posedBy = this.posedBy = new Map<string, CampPose>();
    const drawn = (member: CastMember, place = onTheGround(member)) => {
      const pose = this.draw(member, place);
      if (pose) posedBy.set(member.id, pose);
    };
    const carried = new Set(this.litters.map(({ carries }) => carries));
    for (const member of this.cast) if (!carried.has(member.id)) drawn(member);
    // A stretcher is where its bearers' hands are, so it comes after them, and whoever lies on it after that.
    for (const litter of this.litters) {
      const place = this.drawLitter(litter);
      const rider = this.cast.find(({ id }) => id === litter.carries);
      if (rider) drawn(rider, place ? riderPlace(litter, place, (id, bone) => this.jointOf(id, bone)) : onTheGround(rider));
    }
    this.engine.finish();
  }

  /** Draws somebody, and says how they are held. */
  private draw(member: CastMember, place: Matrix): CampPose | null {
    const { id, figure, pose, lit = 1 } = member;
    const { size = 1 } = figure;
    const placement = Matrix.Scaling(size, size, size).multiply(place);
    const shown = this.bodies.of(member);
    if (!shown) {
      this.moves.hurry();
      return null;
    }
    const { body, row } = shown;
    const light: Colour = [lit, lit, lit];
    for (const part of body.parts) if (figure.show.includes(part.name)) part.draw(part.world.multiply(placement), light, row);
    const held = this.things.held(member, { body, row, placement });
    const posed = { id, figure, body, row, placement, held };
    this.posed.push(posed);
    const { footSpot } = this.engine;
    if (pose.raised === 0) footSpot?.draw(spotUnder(posed, footSpot.wide));
    for (const { model, at } of [...held, ...this.things.besides(member, posed)]) this.drawThing(model, at, light);
    return posed;
  }

  /** Draws a stretcher and its ropes, and says where it is; null while nobody bears it. */
  private drawLitter(litter: LitterShown): Matrix | null {
    const jointOf = (id: string, bone: string) => this.jointOf(id, bone);
    const place = litterPlace(litter, jointOf);
    if (!place) return null;
    for (const [url, there] of [[litter.model, place] as const, ...ropesOf(litter, place, jointOf).map((rope) => [litter.rope, rope] as const)]) {
      const model = this.models.get(url);
      if (model) this.drawThing(model, MIRRORED.multiply(there), WHITE);
    }
    return place;
  }

  private drawThing({ pieces }: HeldModel, place: Matrix, light: Colour): void {
    for (const piece of pieces) piece.draw(piece.local.multiply(place), light);
  }

  /** Says something of somebody as they are drawn now; null while they aren't. */
  private ofDrawn<Said>(id: string, say: (pose: CampPose) => Said): Said | null {
    const pose = this.posedBy.get(id);
    return pose ? say(pose) : null;
  }
}
