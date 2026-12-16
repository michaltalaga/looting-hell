import type { FighterFigure } from "../../fighterFigure";
import type { BakedBody } from "../bakedBody";
import type { FighterPose } from "../fighterCrowd";
import type { EffectsBody, EffectsCrowd, EffectsPose } from "./effectsCrowd.ts";
import { bindPoseOf, boneNamesOf, boneParentsOf } from "./skeletonFacts.ts";

/** What the effects read of the battle's crowd: `FighterCrowd` gives it. */
export interface CrowdPoses {
  poseOf(fighterId: string, figure: FighterFigure | null): FighterPose | null;
  hide(fighterId: string): void;
}

/** The battle's crowd as the effects see it: each fighter's pose, and each body as a ragdoll needs it. */
export class CrowdForEffects implements EffectsCrowd {
  private readonly crowd: CrowdPoses;
  private readonly figureOf: (fighterId: string) => FighterFigure | null;
  private readonly bodies = new WeakMap<BakedBody, EffectsBody>();
  /** Fighters handed to the effects: the crowd still knows their last pose, but no longer draws them. */
  private readonly handedOver = new Set<string>();

  constructor(crowd: CrowdPoses, figureOf: (fighterId: string) => FighterFigure | null) {
    this.crowd = crowd;
    this.figureOf = figureOf;
  }

  poseOf(fighterId: string): EffectsPose | undefined {
    if (this.handedOver.has(fighterId)) return undefined;
    const pose = this.crowd.poseOf(fighterId, this.figureOf(fighterId));
    if (!pose) return undefined;
    const wears = pose.wears.map(({ part, colour }) => ({ part, color: [colour.r, colour.g, colour.b, 1] as const }));
    return { body: this.bodyOf(pose.body), placement: pose.placement, row: pose.row, wears };
  }

  hide(fighterId: string): void {
    this.handedOver.add(fighterId);
    this.crowd.hide(fighterId);
  }

  /** The same body each time for one baked body, as the effects keep what they build per body. */
  bodyOf(baked: BakedBody): EffectsBody {
    let body = this.bodies.get(baked);
    if (!body) {
      body = effectsBodyOf(baked);
      this.bodies.set(baked, body);
    }
    return body;
  }
}

/**
 * A baked body as the effects need it. Its parts sit alike in the model, so they share one
 * recording of the bones, and the first part's stands for all.
 */
export function effectsBodyOf(baked: BakedBody): EffectsBody {
  const reference = baked.parts[0]!;
  return {
    id: baked.url.replace(/^.*\//, "").replace(/\.glb$/, ""),
    parts: baked.parts.map((part) => part.mesh),
    boneNames: boneNamesOf(baked.skeleton),
    boneParents: boneParentsOf(baked.skeleton),
    rows: reference.rows,
    floatsPerRow: baked.floatsPerRow,
    bindPose: bindPoseOf(baked.skeleton, reference.world),
    meshWorld: reference.world,
  };
}
