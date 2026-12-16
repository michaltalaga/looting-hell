import { BakedVertexAnimationManager, Color3, Constants, Matrix, PBRMaterial, RawTexture, StandardMaterial, Texture } from "@babylonjs/core";
import type { Mesh, Observer, Scene } from "@babylonjs/core";
import type { EffectsCrowd, FighterPose, WornPart } from "../effectsCrowd.ts";
import { BAKE_FPS } from "./bakeBody.ts";
import type { BakedModel, ClipRows } from "./bakeBody.ts";

const FLOATS_PER_MATRIX = 16;
const FLOATS_PER_PIXEL = 4;

/** A fighter standing on the test bench, playing one clip on a loop. */
export interface StandingFighter {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  /** Radians about the vertical; 0 faces +z. */
  readonly facing: number;
  readonly clip: string;
  /** How many rows into the clip this fighter starts, so the crowd doesn't move in step. */
  readonly offset: number;
  readonly wears: readonly WornPart[];
}

/** The row the shader shows at `seconds`, worked out the way the shader does. */
export function shownRow(seconds: number, clip: ClipRows, offset: number): number {
  const total = clip.end - clip.start + 1;
  const loops = (seconds * BAKE_FPS) / total;
  const correction = loops < 1 ? 0 : 1;
  const count = total - correction;
  const frame = ((((loops - Math.floor(loops)) * count + offset) % count) + count) % count;
  return Math.floor(frame) + clip.start + correction;
}

/** Where a fighter stands and which way it faces, as a turn then a move. */
export function placementOf(fighter: StandingFighter): Matrix {
  return Matrix.RotationY(fighter.facing).multiply(Matrix.Translation(fighter.x, 0, fighter.z));
}

/**
 * A minimal crowd for the physics test bench, until the battle's own crowd draws the fighters:
 * every fighter of one body is a thin instance of its part meshes, animated from baked rows.
 */
export class StandInCrowd implements EffectsCrowd {
  private readonly model: BakedModel;
  private readonly seconds: () => number;
  private readonly standing: Map<string, StandingFighter>;
  private readonly manager: BakedVertexAnimationManager;
  private readonly meshWorldInverse: Matrix;
  private readonly observer: Observer<Scene>;
  private changed = true;

  /** `seconds` is the animation clock: the shader and `poseOf` both read it. */
  constructor(scene: Scene, model: BakedModel, fighters: readonly StandingFighter[], seconds: () => number) {
    this.model = model;
    this.seconds = seconds;
    this.standing = new Map(fighters.map((fighter) => [fighter.id, fighter]));
    const body = model.body;
    this.meshWorldInverse = Matrix.Invert(body.meshWorld);
    this.manager = new BakedVertexAnimationManager(scene);
    this.manager.texture = RawTexture.CreateRGBATexture(body.rows, body.floatsPerRow / FLOATS_PER_PIXEL, body.rows.length / body.floatsPerRow, scene, false, false, Texture.NEAREST_NEAREST, Constants.TEXTURETYPE_FLOAT);
    for (const part of body.parts) {
      part.bakedVertexAnimationManager = this.manager;
      part.alwaysSelectAsActiveMesh = true;
      part.isPickable = false;
      whiten(part);
    }
    this.observer = scene.onBeforeRenderObservable.add(() => this.frame());
  }

  /** The fighters still standing. */
  fighters(): StandingFighter[] {
    return [...this.standing.values()];
  }

  poseOf(fighterId: string): FighterPose | undefined {
    const fighter = this.standing.get(fighterId);
    const clip = fighter && this.model.clips.get(fighter.clip);
    if (!fighter || !clip) return undefined;
    return { body: this.model.body, placement: placementOf(fighter), row: shownRow(this.seconds(), clip, fighter.offset), wears: fighter.wears };
  }

  hide(fighterId: string): void {
    if (this.standing.delete(fighterId)) this.changed = true;
  }

  dispose(): void {
    this.observer.remove();
    this.manager.dispose(true);
  }

  private frame(): void {
    this.manager.time = this.seconds();
    if (!this.changed) return;
    this.changed = false;
    for (const [index, part] of this.model.body.parts.entries()) this.drawPart(index, part);
  }

  private drawPart(index: number, part: Mesh): void {
    const matrices: number[] = [];
    const colors: number[] = [];
    const settings: number[] = [];
    const meshWorld = this.model.body.meshWorld;
    for (const fighter of this.standing.values()) {
      const worn = fighter.wears.find((wear) => wear.part === index);
      const clip = this.model.clips.get(fighter.clip);
      if (!worn || !clip) continue;
      matrices.push(...meshWorld.multiply(placementOf(fighter)).multiply(this.meshWorldInverse).asArray());
      colors.push(...worn.color);
      settings.push(clip.start, clip.end, fighter.offset, BAKE_FPS);
    }
    const count = matrices.length / FLOATS_PER_MATRIX;
    part.setEnabled(count > 0);
    if (count === 0) return;
    part.thinInstanceSetBuffer("matrix", new Float32Array(matrices), FLOATS_PER_MATRIX, true);
    part.thinInstanceSetBuffer("color", new Float32Array(colors), FLOATS_PER_PIXEL, true);
    part.thinInstanceSetBuffer("bakedVertexAnimationSettingsInstanced", new Float32Array(settings), FLOATS_PER_PIXEL, true);
  }
}

/** Each fighter's tint multiplies the material's colour, so the material starts from white. */
function whiten(part: Mesh): void {
  if (part.material instanceof PBRMaterial) part.material.albedoColor = Color3.White();
  if (part.material instanceof StandardMaterial) part.material.diffuseColor = Color3.White();
}
