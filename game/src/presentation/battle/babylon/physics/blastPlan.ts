import type { Push } from "./battleEffects.ts";

/** A spot on the board, in metres. */
export interface Spot {
  readonly x: number;
  readonly z: number;
}

/** Something a blast can hit. */
export interface BlastTarget extends Spot {
  readonly id: string;
}

/** How a blast hits what is around it. */
export interface BlastRule {
  /** Closer than this, in metres, a fighter is torn apart. */
  readonly tearRadius: number;
  /** Closer than this, a fighter is thrown. */
  readonly throwRadius: number;
  readonly mostTorn: number;
  readonly mostThrown: number;
  /** Speed, in metres a second, given to a fighter at the blast's centre; it falls to none at the throw radius. */
  readonly speed: number;
  /** How much of that speed goes upwards. */
  readonly lift: number;
}

/** How a bomb hits, as the physics test bench first showed it. */
export const STANDARD_BLAST: BlastRule = { tearRadius: 1.6, throwRadius: 6, mostTorn: 5, mostThrown: 20, speed: 11, lift: 0.55 };

export type BlastHitKind = "tear" | "throw";

export interface BlastHit {
  readonly id: string;
  readonly kind: BlastHitKind;
  readonly push: Push;
}

/** Who a blast at `at` tears apart and who it throws, nearest first, and how hard. */
export function blastPlan(at: Spot, targets: readonly BlastTarget[], rule: BlastRule): BlastHit[] {
  const near = targets
    .map((target) => ({ target, distance: Math.hypot(target.x - at.x, target.z - at.z) }))
    .filter(({ distance }) => distance < rule.throwRadius)
    .sort((a, b) => a.distance - b.distance);
  let torn = 0;
  let thrown = 0;
  const hits: BlastHit[] = [];
  for (const { target, distance } of near) {
    const kind: BlastHitKind | undefined = distance < rule.tearRadius && torn < rule.mostTorn ? "tear" : thrown < rule.mostThrown ? "throw" : undefined;
    if (!kind) continue;
    if (kind === "tear") torn++;
    else thrown++;
    hits.push({ id: target.id, kind, push: pushAway(at, target, distance, rule) });
  }
  return hits;
}

function pushAway(at: Spot, target: Spot, distance: number, rule: BlastRule): Push {
  const speed = rule.speed * (1 - distance / rule.throwRadius);
  const across = speed * Math.sqrt(1 - rule.lift * rule.lift);
  const dx = distance > 0 ? (target.x - at.x) / distance : 0;
  const dz = distance > 0 ? (target.z - at.z) / distance : 0;
  return { x: dx * across, y: speed * rule.lift, z: dz * across };
}
