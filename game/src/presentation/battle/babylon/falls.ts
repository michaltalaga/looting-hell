import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import type { Board } from "../../../domain/battle/board";
import { covers, spotOf } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";
import { flightAt, levelOf, riseAt } from "../../../domain/battle/storeys";
import { fractionOf } from "../fraction";
import type { BakedBody } from "./bakedBody";
import { lyingSpots } from "./lyingSpots";

/** The clips a body may fall dead by, each onto another side of the spot it stood on; a body may have only the first. */
export const FALLS: readonly string[] = ["death", "death-front", "death-side", "death-crumpled"];

/** Nearer than this, two bodies lie on each other, and one lies at another's feet, in metres. */
const APART = 0.45;
/** Those who lie further off than this can't be in the way, in metres. */
const IN_THE_WAY = 5;
/** Those who lie nearer than this are seen side by side, so they should lie differently, in metres. */
const SIDE_BY_SIDE = 3;
/** Two who lie the same way round to within this look alike, in radians. */
const SAME_WAY_ROUND = Math.PI / 3;
/** How far to either side a body may turn as it falls of its own accord, in radians, so that no two fall quite alike. */
const OWN_TURN = 0.4;
/** The further turns tried to find it room, in radians. */
const TURNS = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5].map((steps) => (steps * Math.PI) / 6);
/** A body more of which than this would still lie on somebody is thrown aside as it falls: one that lies all about its spot, as a dog does, is in the way there however it turns. */
const CROWDED = 0.45;
/** How far it may be thrown, in metres, and which ways: any but toward whoever struck it down, in radians from there. */
const THROWS = [0.6, 1];
const THROWN_WAYS = [1, 0.7, -0.7, 0.4, -0.4].map((share) => share * Math.PI);
/** What counts against a fall beside the share of the body that would lie on somebody or something. */
const COSTS = {
  /** For each radian it turns, and each metre it is thrown. */
  turned: 0.13,
  thrown: 0.2,
  /** Lying as somebody beside it does: by the same clip, and the same way round as well. */
  sameClip: 0.08,
  alike: 0.3,
  /** How little this fighter leans to it, at most. */
  unlike: 0.1,
};
/** By which sections a fighter's own turn and leanings are worked out of its id. */
const TURN_SECTION = 0x5bd1e995;
const LEANING_SECTION = 0x85ebca6b;
const STAYS: Point = { x: 0, z: 0 };

/** How somebody falls: by which clip, how far it has turned by the end, in radians, how far it was thrown aside over the board, and how much higher the stairs it lies on get with each metre over the board, if it lies on any. */
export interface Fall {
  readonly clip: string;
  readonly turn: number;
  readonly thrown: Point;
  readonly rise: Point;
}

/** What those who fall may lie on or against. */
export type FallingGround = Pick<Board, "obstacles" | "stairs">;

/** Somebody who lies there: how it fell, which way it is turned now, and the ground it lies on. */
interface Lying {
  readonly fall: Fall;
  readonly at: Point;
  readonly turned: number;
  readonly spots: readonly Point[];
}

/**
 * How everybody who has gone down fell. Each falls the way that lays it best clear of those who lie there already, of whoever struck
 * it down and of what stands on the board, so two who die on one spot are both seen. The same battle lays them the same way each time it is drawn anew.
 */
export class FallenBodies {
  private readonly lying = new Map<BattleFighterId, Lying>();

  /** Picks a fall for each who has gone down since; `down` holds them in the order they fell. One whose body is still on its way (null) holds up those after it, and one with none (undefined) is passed over. */
  follow(down: readonly BattleFighter[], bodyOf: (fighter: BattleFighter) => BakedBody | null | undefined, ground: FallingGround): void {
    const ids = new Set(down.map(({ id }) => id));
    for (const id of this.lying.keys()) if (!ids.has(id)) this.lying.delete(id);
    for (const fighter of down) {
      if (this.lying.has(fighter.id)) continue;
      const body = bodyOf(fighter);
      if (body === null) return;
      if (body) this.lying.set(fighter.id, bestFall(fighter, body, [...this.lying.values()], ground));
    }
  }

  fallOf(id: BattleFighterId): Fall | undefined {
    return this.lying.get(id)?.fall;
  }
}

/** How much of its turn and throw a body has behind it at this share of its fall, all from 0 to 1: it moves most as it goes down, and lies still at the end. */
export function goneBy(share: number): number {
  return share * share * (3 - 2 * share);
}

function bestFall(fighter: BattleFighter, body: BakedBody, others: readonly Lying[], { obstacles, stairs }: FallingGround): Lying {
  const { id, at, facing } = fighter;
  const isAsHigh = (other: Point) => levelOf(other) === levelOf(at);
  const near = others.filter((other) => isAsHigh(other.at) && apart(other.at, at) < IN_THE_WAY);
  const flight = flightAt(stairs, at);
  const solid = obstacles.flatMap(({ footing }) => (footing && isAsHigh(footing.at) ? [footing] : []));
  const beside = near.filter((other) => apart(other.at, at) < SIDE_BY_SIDE);
  // Whoever struck it down stands where it faces.
  const taken = [...near.flatMap(({ spots }) => spots), { x: at.x + facing.x, z: at.z + facing.z }];
  // Stairs count as closed ground, but not for whoever falls on them, and there all beside them is.
  const isClosed = (spot: Point) => (flight ? !covers(flight, spot) : solid.some((footing) => covers(footing, spot)));
  const isTaken = (spot: Point) => taken.some((other) => apart(other, spot) < APART) || isClosed(spot);
  const bestOf = (throws: readonly Point[]) =>
    waysToFall(fighter, body, throws, riseAt(stairs, at))
      .map((lying) => {
        const covered = lying.spots.filter(isTaken).length / Math.max(1, lying.spots.length);
        return { lying, covered, cost: covered + dislikeOf(lying, id, beside) };
      })
      .reduce((best, way) => (way.cost < best.cost ? way : best));
  const { lying, covered } = bestOf([STAYS]);
  return covered > CROWDED ? bestOf([STAYS, ...throwsAwayFrom(facing)]).lying : lying;
}

/** Every way a fighter may fall with this body, thrown aside each of these ways, where the ground rises so. */
function waysToFall({ id, at, facing }: BattleFighter, body: BakedBody, throws: readonly Point[], rise: Point): readonly Lying[] {
  const own = (fractionOf(id, TURN_SECTION) * 2 - 1) * OWN_TURN;
  const known = FALLS.filter((clip) => body.clips.has(clip));
  return (known.length > 0 ? known : FALLS.slice(0, 1)).flatMap((clip) => {
    const spots = lyingSpots(body, clip);
    return throws.flatMap((thrown) => TURNS.map((further) => {
      const turn = own + further;
      const turned = Math.atan2(facing.x, facing.z) + turn;
      const lies = { at: { x: at.x + thrown.x, z: at.z + thrown.z }, turn: (turned * 180) / Math.PI };
      return { fall: { clip, turn, thrown, rise }, at, turned, spots: spots.map(({ x, z }) => spotOf(lies, x, z)) };
    }));
  });
}

/** What counts against lying like this, wherever there is room for it. */
function dislikeOf({ fall: { clip, turn, thrown }, turned }: Lying, id: BattleFighterId, beside: readonly Lying[]): number {
  const same = beside.filter(({ fall }) => fall.clip === clip);
  const alike = same.some((other) => Math.cos(other.turned - turned) > Math.cos(SAME_WAY_ROUND));
  const likeness = (same.length > 0 ? COSTS.sameClip : 0) + (alike ? COSTS.alike : 0);
  return Math.abs(turn) * COSTS.turned + Math.hypot(thrown.x, thrown.z) * COSTS.thrown + likeness + fractionOf(`${id} ${clip}`, LEANING_SECTION) * COSTS.unlike;
}

function throwsAwayFrom(facing: Point): readonly Point[] {
  const faced = Math.atan2(facing.x, facing.z);
  return THROWS.flatMap((far) => THROWN_WAYS.map((way) => ({ x: Math.sin(faced + way) * far, z: Math.cos(faced + way) * far })));
}

function apart(one: Point, other: Point): number {
  return Math.hypot(one.x - other.x, one.z - other.z);
}
