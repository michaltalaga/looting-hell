import { Color3, CreateGround, Matrix, StandardMaterial } from "@babylonjs/core";
import type { AssetContainer, Mesh, Scene, Texture } from "@babylonjs/core";
import type { HeldPart } from "../../battle/fighterFigure";
import type { BakedBody } from "../../battle/babylon/bakedBody";
import { BAKE_FPS, bakeBody, shownRow } from "../../battle/babylon/bakedBody";
import type { FighterDress } from "../../battle/babylon/fighterCrowd";
import type { HeldModel } from "../../battle/babylon/heldModel";
import { fitMatrix, heldModelOf } from "../../battle/babylon/heldModel";
import { InstanceBatch } from "../../battle/babylon/instanceBatch";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { Build, CampFigure } from "../road/campLook";
import type { Pose } from "../road/poses";
import { OWN_CLIPS } from "../road/poses";
import { turnOf } from "./campModels";

const FLOATS_PER_MATRIX = 16;
/** The pose a figure's hands are closed in round what they hold: the camp's clips leave fingers as this one has them. */
const HANDS_CLOSED = "idle";
/** The soft shadow under a fighter: how wide, in metres, how dark, and how far over the ground. */
const SHADOW = { width: 1.25, dark: 0.62, lift: 0.05 } as const;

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
}

/** One figure doing one thing, ready to be drawn by the graphics card for everybody who does it. */
type Act = BakedBody | "waiting" | null;

/**
 * Draws the band where it stands about the camp. Each figure doing each thing is baked once and drawn in one go for
 * everybody doing it, so the CPU only moves what they hold. One is baked a frame, so the camp never stands still for it.
 */
export class CampBand {
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly clips: Readonly<Record<Build, string>>;
  private readonly dress: FighterDress;
  private readonly acts = new Map<string, Act>();
  private readonly held = new Map<string, HeldModel | "waiting" | null>();
  private readonly fits = new Map<HeldPart, Matrix>();
  private readonly batches = new Map<Mesh, InstanceBatch>();
  private readonly shadow: InstanceBatch;
  private readonly toBake: (() => void)[] = [];
  private cast: readonly CastMember[] = [];
  private time = 0;

  constructor(scene: Scene, library: ModelLibrary, clips: Readonly<Record<Build, string>>, dress: FighterDress, spot: Texture) {
    this.scene = scene;
    this.library = library;
    this.clips = clips;
    this.dress = dress;
    this.shadow = new InstanceBatch(softShadow(scene, spot), { colours: false, settings: false });
  }

  /** Who is in the camp now. */
  show(cast: readonly CastMember[]): void {
    this.cast = cast;
    for (const { figure, pose } of cast) {
      this.act(figure, pose);
      if (pose.holds) { for (const part of figure.held) this.heldModel(part.model); }
    }
  }

  /** Whether anyone's figure is still being made ready. */
  get loading(): boolean {
    return [...this.acts.values(), ...this.held.values()].includes("waiting");
  }

  /** Draws everybody this many seconds later. */
  update(seconds: number): void {
    this.time += seconds;
    this.toBake.shift()?.();
    for (const batch of [this.shadow, ...this.batches.values()]) batch.begin();
    for (const member of this.cast) this.draw(member);
    for (const batch of [this.shadow, ...this.batches.values()]) batch.finish();
  }

  private draw(member: CastMember): void {
    const { figure, pose, x, z, turn, height } = member;
    const body = this.act(figure, pose);
    if (!body || body === "waiting") return;
    const clip = body.clips.values().next().value;
    if (!clip) return;
    const place = Matrix.RotationY(turnOf(turn)).multiply(Matrix.Translation(x, height + pose.raised, z));
    this.shadow.add(Matrix.Translation(x, height + SHADOW.lift + pose.raised, z));
    // Everybody starts at their own point of the clip, so two who do the same don't move as one.
    const offset = spread(member.id) * (clip.end - clip.start);
    for (const part of body.parts) {
      part.manager.time = this.time;
      if (figure.show.includes(part.name)) this.batch(part.mesh, true).add(part.world.multiply(place).multiply(part.worldInverse), Color3.White(), [clip.start, clip.end, offset, BAKE_FPS]);
    }
    if (pose.holds) { for (const part of figure.held) this.drawHeld(part, body, shownRow(this.time, clip, offset), place); }
  }

  private drawHeld(part: HeldPart, body: BakedBody, row: number, place: Matrix): void {
    const held = this.heldModel(part.model);
    const socket = body.sockets.get(part.bone);
    if (!held || held === "waiting" || !socket) return;
    const hand = this.fit(part, held).multiply(Matrix.FromArray(socket, row * FLOATS_PER_MATRIX)).multiply(place);
    for (const mesh of held.meshes) this.batch(mesh.mesh, false).add(mesh.local.multiply(hand).multiply(mesh.worldInverse));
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
      const [container, lent] = await Promise.all([this.library.get(figure.body), OWN_CLIPS.has(clip) ? null : this.library.get(this.clips[figure.build])]);
      this.toBake.push(() => this.acts.set(key, this.baked(figure.body, container, clip, lent)));
    } catch (error) {
      console.warn(`${key} couldn't be drawn`, error);
      this.acts.set(key, null);
    }
  }

  private baked(url: string, container: AssetContainer, clip: string, lent: AssetContainer | null): BakedBody {
    const body = bakeBody(url, container, this.scene, new Set([clip]), lent ? { groups: lent.animationGroups, after: HANDS_CLOSED } : null);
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
    const found = this.batches.get(mesh) ?? new InstanceBatch(mesh, { colours: animated, settings: animated });
    if (!this.batches.has(mesh)) {
      this.batches.set(mesh, found);
      found.begin();
    }
    return found;
  }
}

/** A dark spot on the ground, soft at its rim. */
function softShadow(scene: Scene, spot: Texture): Mesh {
  const mesh = CreateGround("camp band shadow", { width: SHADOW.width, height: SHADOW.width }, scene);
  const material = new StandardMaterial("camp band shadow", scene);
  material.disableLighting = true;
  material.diffuseColor = Color3.Black();
  material.emissiveColor = Color3.Black();
  material.opacityTexture = spot;
  material.alpha = SHADOW.dark;
  mesh.material = material;
  mesh.isPickable = false;
  // Over the ground's own layers.
  mesh.alphaIndex = 10;
  return mesh;
}

/** A repeatable share from 0 to 1 for a fighter. */
function spread(id: string): number {
  let hash = 0;
  for (const character of id) hash = Math.imul(hash ^ character.charCodeAt(0), 0x01000193);
  return (hash >>> 0) / 4_294_967_296;
}
