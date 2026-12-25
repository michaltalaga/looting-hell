import { Color3, Matrix } from "@babylonjs/core";
import type { AssetContainer, Mesh, Scene } from "@babylonjs/core";
import type { HeldPart } from "../../battle/fighterFigure";
import { fractionOf } from "../../battle/fraction";
import type { BakedBody } from "../../battle/babylon/bakedBody";
import { bakeBody, showing } from "../../battle/babylon/bakedBody";
import type { FighterPose } from "../../battle/babylon/fighterCrowd";
import type { HeldModel } from "../../battle/babylon/heldModel";
import { fitMatrix, heldModelOf } from "../../battle/babylon/heldModel";
import { InstanceBatch } from "../../battle/babylon/instanceBatch";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import { injuryMeshes } from "../../battle/injuredFigure";
import { heldRow, paceOf, roundLasts, roundRow, STANDING, STANDING_RATES, standingRound } from "../../battle/babylon/standing";
import { STEPS_RATE, Strides, walkRow } from "../../battle/babylon/stride";
import type { CampFigure } from "../road/campLook";
import type { Pose } from "../road/poses";
import { OWN_CLIPS, POSES, poseShown } from "../road/poses";
import type { CampDress } from "./campDrawing";
import { turnOf } from "./campModels";

const FLOATS_PER_MATRIX = 16;
/** The pose a figure's hands are closed in round what they hold: the camp's clips leave fingers as this one has them. */
const HANDS_CLOSED = "idle";
/** Rows a second for the clips that need more than others. */
const RATES = new Map([...STANDING_RATES, ["walk", STEPS_RATE]]);
/** How far over the ground the spot of shadow under a fighter lies, and how far past the body it reaches in all on either way, in metres. */
const SHADOW = { lift: 0.05, past: 0.5 } as const;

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
  /** How much of the light that falls on them they show, from 0 to 1; all of it when left out. */
  readonly lit?: number;
}

/** How someone in the camp holds their body now. */
export type CampPose = Pick<FighterPose, "figure" | "body" | "row" | "placement">;

/** One figure doing one thing, ready to be drawn by the graphics card for everybody who does it. */
type Act = BakedBody | "waiting" | null;

/**
 * Draws the band where it stands about the camp. Each figure doing each thing is baked once and drawn in one go for
 * everybody doing it, so the CPU only moves what they hold. One is baked a frame, so the camp never stands still for it.
 */
export class CampBand {
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly dress: CampDress["fighters"];
  private readonly acts = new Map<string, Act>();
  private readonly held = new Map<string, HeldModel | "waiting" | null>();
  private readonly fits = new Map<HeldPart, Matrix>();
  private readonly strides = new Strides();
  private readonly batches = new Map<Mesh, InstanceBatch>();
  private readonly shadow: InstanceBatch | null;
  private readonly toBake: (() => void)[] = [];
  private cast: readonly CastMember[] = [];
  private posed: CampPose[] = [];
  private time = 0;

  constructor(scene: Scene, library: ModelLibrary, { fighters, footSpot }: Pick<CampDress, "fighters" | "footSpot">) {
    this.scene = scene;
    this.library = library;
    this.dress = fighters;
    this.shadow = footSpot && new InstanceBatch(footSpot, { colours: false, settings: false });
  }

  /** Who is in the camp now. */
  show(cast: readonly CastMember[]): void {
    this.cast = cast.map((member) => ({ ...member, pose: poseShown(member.pose, member.figure) }));
    for (const { figure, pose } of this.cast) this.makeReady(figure, pose);
  }

  /** Has a figure ready to take a pose, so that nobody waits for it once they do. */
  makeReady(figure: CampFigure, pose: Pose): void {
    this.act(figure, poseShown(pose, figure));
    if (pose.holds) { for (const part of figure.held) this.heldModel(part.model); }
  }

  /** Whether anyone's figure is still being made ready. */
  get loading(): boolean {
    return [...this.acts.values(), ...this.held.values()].includes("waiting");
  }

  /** The fighters' own meshes and those of what they hold. */
  get meshes(): readonly Mesh[] {
    return [...this.batches.keys()];
  }

  /** How everybody holds their body now. */
  get poses(): readonly CampPose[] {
    return this.posed;
  }

  /** Sets everybody as they are this many seconds later. */
  update(seconds: number): void {
    this.time += seconds;
    this.toBake.shift()?.();
    this.posed = [];
    this.shadow?.begin();
    for (const batch of this.batches.values()) batch.begin();
    for (const member of this.cast) this.draw(member);
    this.shadow?.finish();
    for (const batch of this.batches.values()) batch.finish();
  }

  private draw(member: CastMember): void {
    const { figure, pose, x, z, turn, height, lit = 1 } = member;
    const body = this.act(figure, pose);
    if (!body || body === "waiting" || body.clips.size === 0) return;
    const place = Matrix.RotationY(turnOf(turn)).multiply(Matrix.Translation(x, height + pose.raised, z));
    const row = this.row(member, body);
    const light = new Color3(lit, lit, lit);
    const setting = showing(row);
    for (const part of body.parts) {
      if (figure.show.includes(part.name)) this.batch(part.mesh, true).add(part.world.multiply(place).multiply(part.worldInverse), light, setting);
    }
    this.posed.push({ figure, body, row, placement: place });
    if (this.shadow && pose.raised === 0) this.shadow.add(under(body, row, this.shadow.mesh.getBoundingInfo().boundingBox.extendSize.x * 2).multiply(place));
    if (pose.holds) { for (const part of figure.held) this.drawHeld(part, body, row, place, light); }
  }

  /** The row of its body's animation somebody shows now. Everybody goes through what they do from a moment of their own and at a pace of their own, so two who do the same don't move as one; one who walks shows as far as it has got. */
  private row({ id, pose: { at, walked } }: CastMember, body: BakedBody): number {
    const round = standingRound(body.clips);
    const [clip] = round;
    if (walked !== undefined && clip) return walkRow(walked, this.strides.of(body, clip), clip, fractionOf(id));
    return at === undefined ? roundRow(round, fractionOf(id) * roundLasts(round) + this.time * paceOf(id)) : heldRow(round, at);
  }

  private drawHeld(part: HeldPart, body: BakedBody, row: number, place: Matrix, light: Color3): void {
    const held = this.heldModel(part.model);
    const socket = body.sockets.get(part.bone);
    if (!held || held === "waiting" || !socket) return;
    const hand = this.fit(part, held).multiply(Matrix.FromArray(socket, row * FLOATS_PER_MATRIX)).multiply(place);
    for (const mesh of held.meshes) this.batch(mesh.mesh, false).add(mesh.local.multiply(hand).multiply(mesh.worldInverse), light);
  }

  /** A figure doing one thing: asked for the first time, it starts to load. */
  private act(figure: CampFigure, { clip }: Pose): Act {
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
      this.toBake.push(() => this.acts.set(key, this.baked(figure, container, clip, lent)));
    } catch (error) {
      console.warn(`${key} couldn't be drawn`, error);
      this.acts.set(key, null);
    }
  }

  private baked(figure: CampFigure, container: AssetContainer, clip: string, lent: AssetContainer | null): BakedBody {
    const body = bakeBody(figure.body, container, this.scene, new Set(clip === POSES.stand.clip ? STANDING : [clip]), { lent: lent && { groups: lent.animationGroups, after: HANDS_CLOSED }, rates: RATES, leftOut: injuryMeshes(figure) });
    for (const { mesh } of body.parts) {
      // The same figure doing something else is drawn with instances of its own.
      mesh.makeGeometryUnique();
      this.dress.body(mesh);
    }
    return body;
  }

  private heldModel(url: string): HeldModel | "waiting" | null {
    const found = this.held.get(url);
    if (found !== undefined) return found;
    this.held.set(url, "waiting");
    void this.library.get(url).then(
      (container) => this.held.set(url, heldModelOf(container, (mesh) => this.dress.held(mesh))),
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

/** Lays a spot this wide under a body as it is held in this row: as it is under somebody standing, drawn out along somebody lying. */
function under({ joints }: BakedBody, row: number, wide: number): Matrix {
  const [across, along] = [0, 2].map((axis) => {
    const places = joints.map((joint) => joint[row * 3 + axis] ?? 0);
    const [least, most] = [Math.min(...places), Math.max(...places)];
    return { middle: (least + most) / 2, size: Math.max(1, (most - least + SHADOW.past) / wide) };
  }) as [Spread, Spread];
  return Matrix.Scaling(across.size, 1, along.size).multiply(Matrix.Translation(across.middle, SHADOW.lift, along.middle));
}

/** Where the middle of something is on one way over the ground, and how many times as large it is drawn that way. */
interface Spread {
  readonly middle: number;
  readonly size: number;
}
