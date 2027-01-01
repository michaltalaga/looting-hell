import { shareOf } from "../../../domain/shares";
import type { GroundPoint } from "./ground";
import type { RoadPlan } from "./roadPlan";
import { BRIDGE, deckAt, inStream, inYard, offRoad, pastFoot, STREAM } from "./roadPlan";

// The camp's ground whatever draws it: how high it is, and what lies where on it.

/** How far up the valley's sides a place is counted, in metres: from this far before their foot, for so many. */
const ASIDE = { before: 7.5, reach: 25 } as const;
/** Dead grass keeps off the road and thins out toward the gate: how far from the road's middle it starts, and where it ends up the hill. */
const GRASS = { from: 2.6, full: 7, thinsFrom: 34, gone: 60, patch: 5.5 } as const;
/** The ground is burnt round the gate, from here on. */
const SCORCHED = { from: 30, full: 64 } as const;
/** The mud away from the stream is wet in patches this wide, in metres, and this wet at most. */
const DAMP = { patch: 7, most: 0.35 } as const;
/** The road's cobbles: half as wide as this, whole to its shoulder and worn away at its edge. */
const ROAD = { half: 2.5, whole: 1.5, bank: STREAM.halfWidth + 0.9 } as const;
/** Each layer lies this far over the one under it, in metres, and is drawn after it. */
export const LAYER = 0.02;
/** The ground's layers, from the lowest up. */
export const OVER = { mud: 0, grass: 1, road: 2 } as const;

/** How high the ground is where somebody stands or lies, with what grows or is laid on it there, or the bridge over it. */
export function groundUnderfoot(plan: RoadPlan, at: GroundPoint): number {
  const deck = deckAt(plan, at);
  if (deck !== null) return deck;
  const over = cobbledAt(plan, at) > 0 ? OVER.road : grassAt(plan, at) > 0 ? OVER.grass : OVER.mud;
  return plan.heightAt(at) + over * LAYER;
}

/** How high the ground is where one walks by a thing that stands there: by the bridge's own walls, which reach out over the stream, that is on its deck. */
export const groundBy = (plan: RoadPlan, at: GroundPoint): number => deckAt(plan, at, BRIDGE.reach) ?? groundUnderfoot(plan, at);

/** How wet the mud is here, from dry to the stream's own bed. */
export function wetAt(at: GroundPoint): number {
  return Math.max(inStream(at), DAMP.most * patchiness(at, DAMP.patch));
}

/** How burnt the ground is here, from not at all to all of it. */
export function burntAt(at: GroundPoint): number {
  return shareOf(at.z, SCORCHED.from, SCORCHED.full);
}

/** How far up the valley's side a place is, from not at all to as far as counts. */
export function asideAt(at: GroundPoint): number {
  return shareOf(pastFoot(at), -ASIDE.before, ASIDE.reach - ASIDE.before);
}

/** How whole the road's cobbles are here, from all worn away; the bridge has none. */
export function cobbledAt({ road }: RoadPlan, at: GroundPoint): number {
  return Math.abs(at.z - STREAM.z) < ROAD.bank ? 0 : 1 - shareOf(offRoad(road, at), ROAD.whole, ROAD.half);
}

/** How much dead grass there is here, from none to all. None grows where people work at a building, so all of them stand as high as it does. */
export function grassAt(plan: RoadPlan, at: GroundPoint): number {
  const offTheRoad = shareOf(offRoad(plan.road, at), GRASS.from, GRASS.full);
  const upTheHill = 1 - shareOf(at.z, GRASS.thinsFrom, GRASS.gone);
  const patches = shareOf(patchiness(at, GRASS.patch), 0.36, 0.62);
  return offTheRoad * upTheHill * patches * (1 - inStream(at)) * (1 - inYard(plan, at));
}

/** A smooth, repeatable number from 0 to 1 over the ground, in patches this wide. */
function patchiness({ x, z }: GroundPoint, wide: number): number {
  const [across, along] = [x / wide, z / wide];
  const [x0, z0] = [Math.floor(across), Math.floor(along)];
  const [dx, dz] = [across - x0, along - z0];
  const corner = (a: number, b: number) => {
    const value = Math.sin((x0 + a) * 127.1 + (z0 + b) * 311.7) * 43_758.5453;
    return value - Math.floor(value);
  };
  const near = corner(0, 0) * (1 - dx) + corner(1, 0) * dx;
  const far = corner(0, 1) * (1 - dx) + corner(1, 1) * dx;
  return near * (1 - dz) + far * dz;
}
