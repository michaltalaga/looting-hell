import { Matrix } from "@babylonjs/core";
import type { CastMember } from "../../camp/babylon/campBand";
import type { SoulDress } from "../../camp/babylon/campDrawing";
import type { Pose } from "../../camp/road/poses";

/** The dead as their bodies have gone limp: their souls leave them so. */
export const LIMP: Pose = { clip: "go-limp", holds: false, raised: 0, at: 1 };
/** A soul begins to leave this long after the last breath begins, and is gone this long after that, in seconds. */
const LEAVES = { after: 0.75, takes: 3.6 } as const;
/** How it goes: how high it rises, how far the gate draws it, in metres, and how far it is turned from lying to upright, in radians. */
const WAY = { up: 2.1, toGate: 1.5, turned: 1.25 } as const;
/** How much of it is seen at the most, how soon it is seen so, and from when on it dissolves, as shares of the time it takes. */
const SEEN = { most: 0.75, from: 0.14, until: 0.5 } as const;
/** What it turns about as it is drawn up: the hips of the body lying there, in metres. */
const HIPS = { y: 0.14, z: -0.16 } as const;

/** Souls on their way out of the dead: each rises out of its body, limp as that is, and is drawn to the burning gate until nothing is left of it. */
export class DepartingSouls {
  private readonly dress: SoulDress;
  private readonly left = new Map<string, number>();

  constructor(dress: SoulDress) {
    this.dress = dress;
  }

  /** Somebody breathes their last now. */
  leave(id: string, now: number): void {
    this.left.set(id, now + LEAVES.after);
  }

  /** Nothing is seen of any soul any more. */
  clear(): void {
    this.left.clear();
  }

  /** The souls seen now, each as one more figure beside its body among everybody. */
  among(cast: readonly CastMember[], now: number): readonly CastMember[] {
    const souls = cast.flatMap((body): readonly CastMember[] => {
      const share = (now - (this.left.get(body.id) ?? Infinity)) / LEAVES.takes;
      if (share <= 0 || share >= 1) return [];
      this.dress.show(SEEN.most * Math.min(1, share / SEEN.from, (1 - share) / (1 - SEEN.until)));
      const { figure, x, z, turn, height } = body;
      return [{ id: `soul of ${body.id}`, figure, pose: LIMP, x, z: z + WAY.toGate * share ** 2, turn, height, lifted: lifted(share) }];
    });
    return [...cast, ...souls];
  }
}

/** Where a soul is this far on its way, from its body as it lies. */
function lifted(share: number): Matrix {
  const risen = share * (2 - share);
  return Matrix.Translation(0, -HIPS.y, -HIPS.z).multiply(Matrix.RotationX(WAY.turned * risen * risen)).multiply(Matrix.Translation(0, HIPS.y + WAY.up * risen, HIPS.z));
}
