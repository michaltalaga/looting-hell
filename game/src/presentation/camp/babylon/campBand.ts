import { Color3, Matrix, Vector3 } from "@babylonjs/core";
import type { AssetContainer, Mesh, Scene } from "@babylonjs/core";
import { eased } from "../../../domain/shares";
import type { HeldPart } from "../../battle/fighterFigure";
import { fractionOf } from "../../battle/fraction";
import type { BakedBody, ClipRows } from "../../battle/babylon/bakedBody";
import { bakeBody, showing } from "../../battle/babylon/bakedBody";
import type { Steps } from "../../battle/babylon/bitByBit";
import { ASIDE, BitByBit, IN_A_HURRY } from "../../battle/babylon/bitByBit";
import { mixInto } from "../../battle/babylon/bodyRows";
import type { HeldBody } from "../../battle/babylon/bodyRows";
import type { FighterPose } from "../../battle/babylon/fighterCrowd";
import type { HeldModel } from "../../battle/babylon/heldModel";
import { fitMatrix, heldModelOf } from "../../battle/babylon/heldModel";
import { InstanceBatch } from "../../battle/babylon/instanceBatch";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import { injuryMeshes } from "../../battle/injuredFigure";
import { heldAt, paceOf, roundAt, roundLasts, STANDING, STANDING_RATES, standingRound } from "../../battle/babylon/standing";
import { STEPS_RATE, Strides, walkRow } from "../../battle/babylon/stride";
import { roomOf as roomOfPoints } from "../../battle/room/room";
import type { Room } from "../../battle/room/room";
import type { CampFigure } from "../road/campLook";
import { inHands } from "../road/campLook";
import type { Marker } from "../road/cemetery";
import type { Standing } from "../road/ground";
import type { Pose } from "../road/poses";
import { movesIn, OWN_CLIPS, plainly, POSES, poseShown } from "../road/poses";
import type { Borne } from "../onFoot/bearing";
import { MARKERS_WALKS } from "../onFoot/bearing";
import { BEARERS_WALKS } from "../onFoot/carrying";
import { armSwingOf } from "../onFoot/ownWalk";
import type { Left, Stance } from "../onFoot/performer";
import type { CampDress } from "./campDrawing";
import { placeMatrix, turnOf } from "./campModels";
import { litterPlace, ON_LITTER, ropesOf } from "./litter";
import type { LitterShown } from "./litter";
import { figureRoom } from "./figureRoom";
import { layOver } from "./laidOver";

const FLOATS_PER_MATRIX = 16;
const FLOATS_PER_PLACE = 3;
/** The pose a figure's hands are closed in round what they hold: the camp's clips leave fingers as this one has them. */
const HANDS_CLOSED = "idle";
/** Rows a second for the clips that need more than others. */
const RATES = new Map([...STANDING_RATES, ...["walk", ...BEARERS_WALKS, ...MARKERS_WALKS].map((clip) => [clip, STEPS_RATE] as const)]);
/** How far a body reaches past its joints, in metres: its flesh, clothes and hair. */
const FLESH = 0.16;
/** A thing made upright, with no root to mirror it as its own copy in a scene has, stands as made once it is mirrored so. */
const MIRRORED = Matrix.Scaling(-1, 1, 1);
/** How far over the ground the spot of shadow under a fighter lies, and how far past the body it reaches in all on either way, in metres. */
const SHADOW = { lift: 0.05, past: 0.5 } as const;
/** How long one move takes to flow into the next, in seconds. */
const FLOWS = 0.3;
/** So many of one figure may be seen at once with each move flowing into the next; any more show the move that shows the most. */
const FLOWING = 32;

/** Someone in the camp: how they look, what they do and where. */
export interface CastMember {
  readonly id: string;
  readonly figure: CampFigure;
  readonly pose: Pose;
  readonly x: number;
  readonly z: number;
  readonly turn: number;
  /** How high the ground is there. */
  readonly height: number;
  /** Whether what they do flows into what they do next, and shows what is laid over it, instead of changing at once. It is worked out for them every frame, so only for whoever needs it. */
  readonly flows?: boolean;
  /** How much of the light that falls on them they show, from 0 to 1; all of it when left out. */
  readonly lit?: number;
  /** Where on the ground what they hold is put down, and how far it is on its way there from their hands, from 0 to 1. */
  readonly putDown?: Standing & { readonly height: number; readonly share: number };
  /** Where they left what they hold: it is there now, not in their hands. */
  readonly left?: Left & { readonly height: number };
  /** Where what they bear stands upright, and how far it is on its way there from their hands, from 0 to 1. */
  readonly setUp?: Standing & { readonly height: number; readonly share: number };
}

/** Somebody who is so now, as the band is shown, on ground so high. */
export function castAs({ putDown, left, setUp, ...held }: Stance, heightAt: (at: Standing) => number): Omit<CastMember, "id" | "figure"> {
  const onGround = <At extends Standing>(at: At) => ({ ...at, height: heightAt(at) });
  return { ...onGround(held), ...(putDown && { putDown: onGround(putDown) }), ...(left && { left: onGround(left) }), ...(setUp && { setUp: onGround(setUp) }) };
}

/** How somebody was held last, unless that was as a clip has it, and the pose they are flowing out of, since when. */
interface Flow {
  move: string;
  since: number;
  from: HeldBody | null;
  last: HeldBody | null;
}

/** A body and the row of it that is shown. */
type Shown = Pick<CampPose, "body" | "row">;

/** Somebody with their hands full: how their body is held now, where, and in what light. */
interface Holder extends Shown {
  readonly place: Matrix;
  readonly light: Color3;
}

/** How someone in the camp, by their id, holds their body now, and what they have in their hands. */
export type CampPose = Pick<FighterPose, "figure" | "body" | "row" | "placement"> & { readonly id: string; readonly held: readonly HeldPart[] };

/** Everybody as they are drawn now: how they hold their bodies, and their own meshes with those of what they hold. */
export interface BandDrawn {
  readonly poses: readonly CampPose[];
  readonly meshes: readonly Mesh[];
}

/** One figure doing one thing, ready to be drawn by the graphics card for everybody who does it. */
type Act = BakedBody | "waiting" | null;

/**
 * Draws the band where it stands about the camp. Each figure doing each thing is baked once and drawn in one go for
 * everybody doing it, so the CPU only moves what they hold. A little of that is done a frame, so the camp never stands still for it.
 * For somebody whose moves flow, one goes over into the next, and several may be laid over each other: how they are held
 * is then worked out every frame.
 */
export class CampBand implements BandDrawn {
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly dress: Pick<CampDress, "fighters">;
  private readonly borne: Borne | null;
  private readonly still: boolean;
  private readonly acts = new Map<string, Act>();
  private readonly held = new Map<string, HeldModel | "waiting" | null>();
  private readonly fits = new Map<HeldPart, Matrix>();
  private readonly strides = new Strides();
  private readonly batches = new Map<Mesh, InstanceBatch>();
  private readonly shadow: InstanceBatch | null;
  private readonly flows = new Map<string, Flow>();
  private readonly written = new Map<BakedBody, number>();
  private readonly work = new BitByBit();
  /** Whether somebody isn't drawn yet, or can't begin what they are to do. */
  private isAwaited = false;
  private cast: readonly CastMember[] = [];
  private litters: readonly LitterShown[] = [];
  private posed: CampPose[] = [];
  private posedBy: ReadonlyMap<string, CampPose> = new Map();
  /** The same when they were last drawn. */
  private posedBefore: ReadonlyMap<string, CampPose> = new Map();
  private time = 0;

  /** `borne`: what anybody may bear here; null where nobody does. `still`: nobody here ever moves, each held `at` the start of their pose, so no more of their moves is made ready. */
  constructor(scene: Scene, library: ModelLibrary, { footSpot, ...dress }: Pick<CampDress, "fighters" | "footSpot">, borne: Borne | null = null, still = false) {
    this.borne = borne;
    this.still = still;
    this.scene = scene;
    this.library = library;
    this.dress = dress;
    this.shadow = footSpot && new InstanceBatch(footSpot, { colours: false, settings: false });
  }

  /** Who is in the camp now, and the stretchers there: whoever one carries is drawn on it, wherever they are said to be. */
  show(cast: readonly CastMember[], litters: readonly LitterShown[] = []): void {
    this.litters = litters;
    for (const { model, rope } of litters) for (const each of [model, rope]) this.heldModel(each);
    this.cast = cast.map((member) => ({ ...member, pose: poseShown(member.pose, member.figure) }));
    for (const { figure, pose, flows } of this.cast) {
      this.makeReady(figure, pose);
      if (flows) this.act(figure, POSES.stand.clip);
    }
  }

  /** Has a figure ready to take a pose, so that nobody waits for it once they do. */
  makeReady(figure: CampFigure, pose: Pose): void {
    this.act(figure, poseShown(pose, figure).clip);
    for (const { clip } of pose.over ?? []) if (this.has(figure, clip)) this.act(figure, clip);
    for (const part of this.inPose(figure, poseShown(pose, figure))) this.heldModel(part.model);
  }

  /** A move of a figure, once it is ready: for whoever works out how its steps go. */
  moveOf(figure: CampFigure, clip: string): { readonly body: BakedBody; readonly rows: ClipRows } | null {
    const body = this.has(figure, clip) ? this.act(figure, clip) : null;
    const rows = body && body !== "waiting" ? body.clips.get(clip) : undefined;
    return body && body !== "waiting" && rows ? { body, rows } : null;
  }

  /** The room a figure takes in all of these poses together, with what it holds, or `but` its hands; it is waited for until all of its moves and things are at hand, as it would come out too small before, and null for one that can't be shown. */
  roomIn(figure: CampFigure, poses: readonly Pose[], but?: "hands"): Room | null | "waiting" {
    const shown = poses.map((pose) => poseShown(pose, figure));
    const things = [...new Set(shown.flatMap((pose) => this.inPose(figure, pose)))].map((part) => ({ part, model: this.heldModel(part.model) }));
    if (!this.hasReady(figure, shown.flatMap(movesIn), false) || things.some(({ model }) => model === "waiting")) return "waiting";
    const holds = things.flatMap(({ part, model }) => (model && model !== "waiting" ? [{ isHeldIn: (pose: Pose) => this.inPose(figure, pose).includes(part), bone: part.bone, corners: model.corners.map((corner) => Vector3.TransformCoordinates(corner, this.fit(part, model))) }] : []));
    return figureRoom({ show: figure.show, holds, moveOf: (clip) => this.moveOf(figure, clip) }, shown, but);
  }

  /** The room that takes which a figure left somewhere of what it held. */
  roomLeft(figure: CampFigure, left: Left): Room {
    return figure.held.flatMap((part) => {
      const [model, place] = [this.heldModel(part.model), this.leftAt(figure, part, { ...left, height: 0 })];
      return model && model !== "waiting" && place ? roomOfPoints(model.corners.flatMap((corner) => Vector3.TransformCoordinates(corner, place).asArray())) : [];
    });
  }

  /** Whether a figure has all of these moves at hand that it can do at all; those it lacks are made ready, in a hurry if the player sees somebody wait for them. */
  hasReady(figure: CampFigure, clips: readonly string[], isInSight = true): boolean {
    const isWaiting = clips.filter((clip) => this.has(figure, clip)).map((clip) => this.act(figure, clip)).includes("waiting");
    this.isAwaited ||= isWaiting && isInSight;
    return !isWaiting;
  }

  /** Whether something that is borne is at hand; it is made ready if not. */
  hasBorne(marker: Marker): boolean {
    return !this.borne || this.heldModel(this.borne[marker].model) !== "waiting";
  }

  /** Whether anyone's figure is still being made ready. */
  get loading(): boolean {
    return [...this.acts.values(), ...this.held.values()].includes("waiting");
  }

  get meshes(): readonly Mesh[] {
    return [...this.batches.keys()];
  }

  get poses(): readonly CampPose[] {
    return this.posed;
  }

  /** Where a joint of somebody is now, by its bone's name; null while they aren't drawn. */
  jointOf(id: string, bone: string): Vector3 | null {
    const pose = this.posedBy.get(id);
    const joint = pose && jointsOf(pose.body).get(bone);
    return joint ? Vector3.TransformCoordinates(Vector3.FromArray(joint, pose.row * FLOATS_PER_PLACE), pose.placement) : null;
  }

  /** The end of the longest thing somebody holds that is further from their hand, such as a spade's blade; null while they aren't drawn, and for whoever holds nothing. */
  endOfHeld(id: string): Vector3 | null {
    const pose = this.posedBy.get(id);
    const things = pose?.held.flatMap((part) => {
      const [model, socket] = [this.heldModel(part.model), pose.body.sockets.get(part.bone)];
      return model && model !== "waiting" && socket ? [{ part, model, socket }] : [];
    }) ?? [];
    const longest = things.toSorted((one, other) => other.model.length - one.model.length)[0];
    if (!pose || !longest) return null;
    const { part, model, socket } = longest;
    const inHand = this.inHand(part, model, socket, pose);
    const bottom = Math.min(...model.corners.map(({ y }) => y));
    const hand = Vector3.TransformCoordinates(Vector3.Zero(), socketAt(socket, pose));
    const [low, high] = [bottom, bottom + model.length].map((y) => Vector3.TransformCoordinates(new Vector3(0, y, 0), inHand)) as [Vector3, Vector3];
    return Vector3.Distance(low, hand) > Vector3.Distance(high, hand) ? low : high;
  }

  /** The line through the middle of somebody's body, the way it is longest as it is held now, from end to end; null while they aren't drawn. */
  lineOf(id: string): readonly [Vector3, Vector3] | null {
    const pose = this.posedBy.get(id);
    if (!pose) return null;
    const reach = reachOf(pose.body, pose.row);
    const longest = Math.max(...reach.map(({ long }) => long));
    const end = (way: number) => Vector3.TransformCoordinates(Vector3.FromArray(reach.map(({ middle, long }) => middle + (long === longest ? (way * long) / 2 : 0))), pose.placement);
    return [end(-1), end(1)];
  }

  /** The corners of the room somebody's body takes as it is held now; none while they aren't drawn. */
  roomOf(id: string): readonly Vector3[] {
    const pose = this.posedBy.get(id);
    if (!pose) return [];
    const [across, up, along] = reachOf(pose.body, pose.row).map(({ middle, long }) => [middle - long / 2 - FLESH, middle + long / 2 + FLESH] as const) as [Ends, Ends, Ends];
    return across.flatMap((x) => up.flatMap((y) => along.map((z) => Vector3.TransformCoordinates(new Vector3(x, y, z), pose.placement))));
  }

  /** Sets everybody as they are this many seconds later. */
  update(seconds: number): void {
    this.time += seconds;
    this.work.goOn(this.isAwaited ? IN_A_HURRY : ASIDE);
    this.isAwaited = false;
    this.posed = [];
    this.written.clear();
    this.shadow?.begin();
    for (const batch of this.batches.values()) batch.begin();
    this.posedBefore = this.posedBy;
    const posedBy = this.posedBy = new Map<string, CampPose>();
    const drawn = (member: CastMember, place = onTheGround(member)) => {
      const pose = this.draw(member, place);
      if (pose) posedBy.set(member.id, pose);
    };
    const carried = new Map(this.litters.map((litter) => [litter.carries, litter]));
    for (const member of this.cast) if (!carried.has(member.id)) drawn(member);
    // A stretcher is where its bearers' hands are, so it comes after them, and whoever lies on it after that.
    for (const litter of this.litters) {
      const place = litterPlace(litter, (id, bone) => this.jointOf(id, bone));
      const rider = this.cast.find(({ id }) => id === litter.carries);
      if (place) {
        for (const [model, there] of [[litter.model, place] as const, ...ropesOf(litter, place, (id, bone) => this.jointOf(id, bone)).map((rope) => [litter.rope, rope] as const)]) this.drawThing(model, there);
      }
      if (rider) drawn(rider, place ? ON_LITTER.multiply(place) : onTheGround(rider));
    }
    this.shadow?.finish();
    for (const batch of this.batches.values()) batch.finish();
  }

  /** Draws somebody, and says how they are held. */
  private draw(member: CastMember, place: Matrix): CampPose | null {
    const { id, figure, pose, lit = 1 } = member;
    const shown = this.shown(member);
    if (!shown) {
      this.isAwaited = true;
      return null;
    }
    const { body, row } = shown;
    const light = new Color3(lit, lit, lit);
    const setting = showing(row);
    for (const part of body.parts) {
      if (figure.show.includes(part.name)) this.batch(part.mesh, true).add(part.world.multiply(place).multiply(part.worldInverse), light, setting);
    }
    const held = inHands(figure, pose);
    const posed = { id, figure, body, row, placement: place, held };
    this.posed.push(posed);
    if (this.shadow && pose.raised === 0) this.shadow.add(under(body, row, this.shadow.mesh.getBoundingInfo().boundingBox.extendSize.x * 2).multiply(place));
    for (const part of member.left ? figure.held : held) this.drawHeld(part, member, { body, row, place, light });
    for (const part of this.borneIn(pose)) this.drawBorne(part, member, { body, row, place, light });
    return posed;
  }

  /** The body somebody is drawn with and the row of it shown now; null while it is being made ready. */
  private shown(member: CastMember): Shown | null {
    const { figure, pose, flows } = member;
    const body = this.act(figure, pose.clip);
    if (!body || body === "waiting" || body.clips.size === 0) return null;
    const flown = flows ? this.flown(member, body) : null;
    if (flown) return flown;
    // Nobody's steps may be left out, or they would slide over the ground.
    const plain = plainly(pose);
    const steps = this.act(figure, plain.clip);
    return steps && steps !== "waiting" ? this.asInClip({ ...member, pose: plain }, steps) : this.asInClip(member, body);
  }

  /** Whoever flowed into what they do goes on with it from there. */
  private asInClip(member: CastMember, body: BakedBody): Shown {
    const flow = this.flows.get(member.id);
    const goesOn = flow?.move === moveIn(member.pose);
    if (goesOn) flow.last = null;
    else this.flows.delete(member.id);
    return { body, row: Math.round(this.rowOf(member, body, goesOn && flow.from ? flow.since : undefined)) };
  }

  /**
   * Where in its body's animation somebody is, to a fraction of a row. Everybody goes through what they do at a pace of
   * their own, so two who do the same don't move as one: from its start if it is known when they began, or else from a
   * moment of their own. One who walks shows as far as it has got.
   */
  private rowOf({ id, pose: { at, walked } }: CastMember, body: BakedBody, began?: number): number {
    const round = standingRound(body.clips);
    const [clip] = round;
    if (walked !== undefined && clip) return walkRow(walked, this.strides.of(body, clip), clip, fractionOf(id));
    if (at !== undefined) return heldAt(round, at);
    return roundAt(round, began === undefined ? fractionOf(id) * roundLasts(round) + this.time * paceOf(id) : (this.time - began) * paceOf(id));
  }

  /** Works out how somebody is held whose moves flow, and writes it down for the graphics card; null where there is nowhere to write it. */
  private flown(member: CastMember, body: BakedBody): Shown | null {
    const { id, figure, pose } = member;
    const standing = this.act(figure, POSES.stand.clip);
    if (!standing || standing === "waiting") return null;
    const spare = this.written.get(standing) ?? 0;
    if (spare >= standing.rows.spare) return null;
    this.written.set(standing, spare + 1);
    const flow = this.flows.get(id) ?? { move: "", since: 0, from: null, last: null };
    this.flows.set(id, flow);
    if (moveIn(pose) !== flow.move) Object.assign(flow, { move: moveIn(pose), since: this.time, from: flow.last ?? this.lastInClip(id) });
    const held = body.rows.read(this.rowOf(member, body, flow.from ? flow.since : undefined));
    layOver(held, body, pose, (clip) => this.moveOf(figure, clip), armSwingOf(id));
    const gone = (this.time - flow.since) / FLOWS;
    if (flow.from && gone < 1) mixInto(held, flow.from, 1 - eased(gone));
    flow.last = held;
    return { body: standing, row: standing.rows.write(spare, held) };
  }

  /** How somebody was held when last drawn as a clip has it. */
  private lastInClip(id: string): HeldBody | null {
    const last = this.posedBefore.get(id);
    return last ? last.body.rows.read(last.row) : null;
  }

  private drawHeld(part: HeldPart, { figure, putDown, left }: CastMember, held: Holder): void {
    this.drawIn(part, held, (inHand, model) => (left ? this.leftAt(figure, part, left) ?? inHand : putDown && putDown.share > 0 ? Matrix.DecomposeLerp(inHand, lying(model, putDown), putDown.share) : inHand));
  }

  private drawBorne(part: HeldPart, { setUp }: CastMember, held: Holder): void {
    this.drawIn(part, held, (inHand) => (setUp && setUp.share > 0 ? Matrix.DecomposeLerp(inHand, MIRRORED.multiply(placeMatrix(setUp)), setUp.share) : inHand));
  }

  /** Draws a thing where it is, going by where it would be in the hand. */
  private drawIn(part: HeldPart, { body, row, place, light }: Holder, where: (inHand: Matrix, model: HeldModel) => Matrix): void {
    const model = this.heldModel(part.model);
    const socket = body.sockets.get(part.bone);
    if (!model || model === "waiting" || !socket) return;
    const there = where(this.inHand(part, model, socket, { row, placement: place }), model);
    for (const mesh of model.meshes) this.batch(mesh.mesh, false).add(mesh.local.multiply(there).multiply(mesh.worldInverse), light);
  }

  /** All a figure has in its hands in a pose. */
  private inPose(figure: CampFigure, pose: Pose): readonly HeldPart[] {
    return [...inHands(figure, pose), ...this.borneIn(pose)];
  }

  /** What somebody bears in a pose. */
  private borneIn({ bears }: Pose): readonly HeldPart[] {
    return bears && this.borne ? [this.borne[bears]] : [];
  }

  /** Where a thing is that a figure left somewhere; null while the move it was left in isn't at hand. */
  private leftAt(figure: CampFigure, part: HeldPart, left: Left & { readonly height: number }): Matrix | null {
    const [move, model] = [this.moveOf(figure, left.clip), this.heldModel(part.model)];
    const socket = move?.body.sockets.get(part.bone);
    if (!move || !socket || !model || model === "waiting") return null;
    return this.inHand(part, model, socket, { row: Math.round(heldAt([move.rows], left.at)), placement: onTheGround({ ...left, pose: POSES.stand }) });
  }

  /** Where a thing somebody holds is. */
  private inHand(part: HeldPart, model: HeldModel, socket: Float32Array, pose: Pick<CampPose, "row" | "placement">): Matrix {
    return this.fit(part, model).multiply(socketAt(socket, pose));
  }

  private drawThing(model: string, place: Matrix): void {
    const thing = this.heldModel(model);
    if (!thing || thing === "waiting") return;
    for (const { mesh, local, worldInverse } of thing.meshes) this.batch(mesh, false).add(local.multiply(MIRRORED).multiply(place).multiply(worldInverse), Color3.White());
  }

  /** Whether a figure can do this at all. */
  private has(figure: CampFigure, clip: string): boolean {
    return OWN_CLIPS.has(clip) || figure.campClips !== null;
  }

  /** A figure doing one thing: asked for the first time, it starts to load. */
  private act(figure: CampFigure, clip: string): Act {
    const key = `${figure.body} ${clip}`;
    const found = this.acts.get(key);
    if (found !== undefined) return found;
    this.acts.set(key, "waiting");
    void this.readied(figure, clip, key);
    return "waiting";
  }

  private async readied(figure: CampFigure, clip: string, key: string): Promise<void> {
    try {
      const [container, lent] = await Promise.all([this.library.get(figure.body), OWN_CLIPS.has(clip) || !figure.campClips ? null : this.library.get(figure.campClips)]);
      this.acts.set(key, await this.work.add(key, this.baked(figure, container, clip, lent)));
    } catch (error) {
      console.warn(`${key} couldn't be drawn`, error);
      this.acts.set(key, null);
    }
  }

  private *baked(figure: CampFigure, container: AssetContainer, clip: string, lent: AssetContainer | null): Steps<BakedBody> {
    const stands = clip === POSES.stand.clip;
    const body = yield* bakeBody(figure.body, container, this.scene, new Set(stands ? STANDING : [clip]), {
      lent: lent && { groups: lent.animationGroups, after: HANDS_CLOSED },
      rates: RATES,
      leftOut: injuryMeshes(figure),
      spare: stands && !this.still ? FLOWING : 0,
      still: this.still,
    });
    for (const { mesh } of body.parts) {
      // The same figure doing something else is drawn with instances of its own.
      mesh.makeGeometryUnique();
      this.dress.fighters.body(mesh);
    }
    return body;
  }

  private heldModel(url: string): HeldModel | "waiting" | null {
    const found = this.held.get(url);
    if (found !== undefined) return found;
    this.held.set(url, "waiting");
    void this.library.get(url).then(
      (container) => this.held.set(url, heldModelOf(container, (mesh) => this.dress.fighters.held(mesh))),
      () => this.held.set(url, null),
    );
    return "waiting";
  }

  private fit(part: HeldPart, model: HeldModel): Matrix {
    const found = this.fits.get(part) ?? fitMatrix(part, model.length);
    this.fits.set(part, found);
    return found;
  }

  private batch(mesh: Mesh, animated: boolean): InstanceBatch {
    const found = this.batches.get(mesh) ?? new InstanceBatch(mesh, { colours: true, settings: animated });
    if (!this.batches.has(mesh)) {
      this.batches.set(mesh, found);
      found.begin();
    }
    return found;
  }
}

/** Where somebody is who stands, sits or lies where they are said to. */
const onTheGround = ({ x, z, turn, height, pose }: Pick<CastMember, "x" | "z" | "turn" | "height" | "pose">): Matrix => Matrix.RotationY(turnOf(turn)).multiply(Matrix.Translation(x, height + pose.raised, z));

/** Where the bone that holds something is, of somebody held in this row. */
const socketAt = (socket: Float32Array, { row, placement }: Pick<CampPose, "row" | "placement">): Matrix => Matrix.FromArray(socket, row * FLOATS_PER_MATRIX).multiply(placement);

/** What a pose is a move of: held still, a clip is another move than played. */
const moveIn = ({ clip, at }: Pose): string => `${clip} ${at === undefined ? "played" : "held"}`;

/** Where a thing made upright is once it lies on the ground on its side; mirrored, as whatever hangs from a figure's bones is. */
function lying({ corners }: HeldModel, { x, z, turn, height }: Standing & { readonly height: number }): Matrix {
  const down = Matrix.Scaling(1, 1, -1).multiply(Matrix.RotationZ(Math.PI / 2));
  const lowest = Math.min(...corners.map((corner) => Vector3.TransformCoordinates(corner, down).y));
  return down.multiply(Matrix.RotationY(turnOf(turn))).multiply(Matrix.Translation(x, height - lowest, z));
}

/** Lays a spot this wide under a body as it is held in this row: as it is under somebody standing, drawn out along somebody lying. */
function under(body: BakedBody, row: number, wide: number): Matrix {
  const [across, , along] = reachOf(body, row);
  const larger = ({ long }: Reach) => Math.max(1, (long + SHADOW.past) / wide);
  return Matrix.Scaling(larger(across), 1, larger(along)).multiply(Matrix.Translation(across.middle, SHADOW.lift, along.middle));
}

/** How far a body's joints reach one way: where the middle of that is, and how long it is, in metres. */
interface Reach {
  readonly middle: number;
  readonly long: number;
}

/** Where something begins and ends along an axis. */
type Ends = readonly [from: number, to: number];

/** How far a body reaches along each axis as it is held in this row. */
function reachOf({ joints }: BakedBody, row: number): readonly [x: Reach, y: Reach, z: Reach] {
  const along = (axis: number): Reach => {
    const places = joints.map((joint) => joint[row * FLOATS_PER_PLACE + axis] ?? 0);
    const [least, most] = [Math.min(...places), Math.max(...places)];
    return { middle: (least + most) / 2, long: most - least };
  };
  return [along(0), along(1), along(2)];
}

const joints = new WeakMap<BakedBody, ReadonlyMap<string, Float32Array>>();

/** A body's joints, by their bones' names. */
function jointsOf(body: BakedBody): ReadonlyMap<string, Float32Array> {
  const found = joints.get(body) ?? new Map(body.skeleton.bones.filter((bone) => bone.getTransformNode()).map(({ name }, index) => [name, body.joints[index] as Float32Array]));
  joints.set(body, found);
  return found;
}
