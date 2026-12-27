import { eased } from "../../../domain/shares";
import { turnOf } from "../turning";
import type { BakedBody, ClipRows } from "./bakedBody";
import { endingAt } from "./endingAt";
import { feetOf, strideIn } from "./stride";

/** What is worked out of a walk, this many times a second. */
export const FOOTINGS_A_SECOND = 60;
const PASSES = 1 / FOOTINGS_A_SECOND;
/** How long it takes to break into a walk, or to come to a stand, in seconds. */
const SETTLES = 0.5;
/** The legs may go this much slower or faster than they mean to, so that the body keeps an even pace. */
const LEGS = { slowest: 0.15, fastest: 1.2 } as const;
/** This near to where they are bound, in metres, nobody turns towards it any more. */
const AT_THE_END = 0.45;
/** How quickly somebody turns as they walk and where they stand, and how soon they turn that fast, in radians a second and in seconds. */
const TURNING = { walking: 2.4, standing: 3.4, builds: 0.22 } as const;
/** Steps that only turn a body on the spot are this share of whole ones, as each also carries it a little aside; one who must turn this far, in radians, does so before setting off. */
const SHUFFLE = 0.2;
const TURNS_FIRST = 0.6;
/** A turn this small, in radians, takes no step of its own: it is made in the last one, on the way to a stand. */
const FACES = 0.4;
/** About how far one step on the spot turns somebody, in radians. */
const TURNED_BY_A_STEP = 1.4;
/** Whoever has to look nearly the other way, by more than this, in radians, could turn either way round. They keep to the way they have made up their mind to, or they would end somewhere else at every try. */
const EITHER_WAY = 2.4;
/** They would rather turn to their right, 1, than to their left, -1: as they stand, with their left foot ahead, that keeps them on the spot. */
const ROUNDS = [1, -1] as const;
/** Steps may be drawn out or shortened to between these shares of whole ones, so that the last one ends where somebody is bound; to a place not half a step away, shorter still. */
const LENGTHS = { least: 0.15, shortest: 0.35, longest: 1.15 } as const;
/** Near enough to where somebody was bound, in metres, and to the way they are to face, in radians. */
const NEAR_ENOUGH = 0.05;
const FACES_IT = 0.08;
/** How often somebody may aim anew with each number of steps. */
const AIMS = 5;
/** What is tried in turn: how many steps more or fewer than one would think on the way, and how many more on the spot at its end. */
const MORE_STEPS: readonly (readonly [walking: number, turning: number])[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1], [2, 0], [2, 1], [-1, 2], [0, 2], [3, 0], [1, 2], [2, 2], [3, 1]];
/** Nobody walks longer than this, in seconds: enough for the whole road through a camp. */
const LONGEST = 120;
/** How far somebody without feet gets from one footing to the next, in metres, and how much of a turn they then make. */
const GLIDES = { step: 1.2 / FOOTINGS_A_SECOND, turns: 0.12 } as const;

/** Where somebody is and which way they face, in radians: 0 looks along z. */
export interface Placed {
  readonly x: number;
  readonly z: number;
  readonly heading: number;
}

/** A moment of a walk: where the body is, how far through its round of steps, and how large a share its steps have in how it is held, the rest being how it stands. */
export interface Footing extends Placed {
  readonly round: number;
  readonly share: number;
}

/** What a body's steps are worked out from: how its feet are as it stands, and as it walks. */
export interface Legs {
  readonly standing: { readonly body: Pick<BakedBody, "joints">; readonly row: number };
  readonly walking: { readonly body: Pick<BakedBody, "joints">; readonly rows: ClipRows };
}

/** Somewhere on the ground. */
interface Spot {
  readonly x: number;
  readonly z: number;
}

/** How somebody walks: how many rounds of steps they take in a second, so that long legs get further, and which way they face at the end, in radians; as they came when not said. */
export interface Gait {
  readonly rounds: number;
  /** How long the steps are that they like to take, as a share of whole ones; whole ones when not said. */
  readonly length?: number;
  readonly heading?: number;
  /** Where they pass before they come to their way, with nothing about that they could walk into: their steps there are always the same, and worked out only once. */
  readonly past?: readonly Spot[];
  /** Whether they go straight ahead, and come out as far aside of where they are bound as their feet bring them. */
  readonly isStraight?: boolean;
}

/** Where a foot is from between the two, across and ahead, in metres. */
interface Foot {
  readonly x: number;
  readonly z: number;
}

/**
 * Takes somebody along a way, past each of its points to the last. The feet lead: whichever one stands on the ground stays
 * where it is, and the body goes where that takes it, so no foot ever slides, however the body sets off, turns or stops.
 * There are several ways to step there, each of which strays from the straight line to another side where they turn; they are
 * worked out as they are asked for, the likeliest first; null each time some have been tried in vain, as that takes a while.
 * Where none ends near enough, there is only the one that comes nearest.
 */
export function* walksAlong(legs: Legs, from: Placed, corners: readonly Spot[], gait: Gait): Generator<readonly Footing[] | null, void> {
  const { past = [], length: likes = 1, isStraight = false } = gait;
  const goal = corners.at(-1);
  const stride = strideIn(legs.walking.body.joints, legs.walking.rows);
  if (!goal) return yield [{ ...from, round: 0, share: 0 }];
  // A corner right by the end is no longer turned at, and going by it, nobody would find how to end where they are bound.
  const way = corners.filter((point) => point === goal || Math.hypot(goal.x - point.x, goal.z - point.z) > AT_THE_END);
  if (!stride) return yield glideAlong(from, way, gait);
  const feet = new Feet(legs);
  const begun = past.length > 0 ? new Walk(feet, from, [...past, ...way], { ...gait, ...AS_THEY_COME, length: likes, likes, stride }) : null;
  const beginning = begun?.goPast(past.length) ?? [];
  const start = beginning.at(-1) ?? from;
  const before = way.at(-2) ?? start;
  const far = way.reduce((sum, { x, z }, index) => sum + Math.hypot(x - (way[index - 1] ?? start).x, z - (way[index - 1] ?? start).z), 0);
  const shortest = far < stride / 4 ? LENGTHS.least : LENGTHS.shortest;
  const ends = Math.atan2(goal.x - before.x, goal.z - before.z);
  const [along, across] = [Math.sin(ends), Math.cos(ends)];
  const ended = (footings: readonly Footing[]) => (isStraight ? footings : [...beginning, ...endingAt({ ...goal, heading: gait.heading }, footings.slice(beginning.length))]);
  let best: { readonly footings: readonly Footing[]; readonly by: number } | null = null;
  let isFound = false;
  // Whoever never had to look the other way would walk just the same again.
  let hadToChoose = true;
  for (const pacing of pacings(begun ? null : from, way, { far, stride, ends }, gait)) {
    if (pacing.round !== ROUNDS[0] && !hadToChoose) continue;
    hadToChoose = false;
    let [aim, length] = [goal, likes];
    let endsThere = false;
    for (let tries = 0; tries < AIMS; tries += 1) {
      const aimed = [...way.slice(0, -1), aim];
      const walk = begun?.onwards(aimed, { ...pacing, length }) ?? new Walk(feet, from, aimed, { ...pacing, length });
      const footings = [...beginning, ...walk.footings()];
      hadToChoose ||= walk.hadToChoose;
      const last = footings.at(-1) ?? from;
      const misses = { x: goal.x - last.x, z: goal.z - last.z };
      const short = misses.x * along + misses.z * across;
      const by = (isStraight ? Math.abs(short) : Math.hypot(misses.x, misses.z)) + Math.max(0, Math.abs(turnOf((gait.heading ?? last.heading) - last.heading)) - FACES_IT);
      if (!best || by < best.by) best = { footings, by };
      if (by < NEAR_ENOUGH) {
        [isFound, endsThere] = [true, true];
        yield ended(footings);
        break;
      }
      // Whoever fell short takes longer steps the next time, and whoever ended beside it aims as far to its other side.
      length = Math.max(shortest, Math.min(LENGTHS.longest, length + (likes * short) / far));
      if (!isStraight) aim = { x: aim.x + misses.x - short * along, z: aim.z + misses.z - short * across };
    }
    if (!endsThere) yield null;
  }
  if (!isFound && best) yield ended(best.footings);
}

/**
 * The ways to walk that are worth a try, the likeliest first. How many steps there are is settled beforehand: left to be found
 * on the way, one more or fewer would put the end half a metre elsewhere, and aiming anew would lead nowhere. Whoever stands
 * may have to turn before they set off `from` there.
 */
function pacings(from: Placed | null, way: readonly Spot[], { far, stride, ends }: { readonly far: number; readonly stride: number; readonly ends: number }, gait: Gait): readonly Omit<Pacing, "length">[] {
  const [next] = way;
  const { length: likes = 1 } = gait;
  const [first, last] = [from && next ? turnOf(Math.atan2(next.x - from.x, next.z - from.z) - from.heading) : 0, turnOf((gait.heading ?? ends) - ends)];
  const onTheSpot = (turn: number, itself: number) => Math.ceil(Math.max(0, Math.abs(turn) - itself) / TURNED_BY_A_STEP);
  const [walks, turns] = [Math.max(1, Math.round(far / ((likes * stride) / 2))) + onTheSpot(first, TURNS_FIRST), onTheSpot(last, FACES)];
  return MORE_STEPS.filter(([more]) => walks + more > 0).flatMap(([more, spins]) => ROUNDS.map((round) => ({ ...gait, likes, stride, round, steps: { walking: walks + more, turning: turns + spins } })));
}

/** Takes whoever has no feet to walk on along a way. */
export function glideAlong(from: Placed, way: readonly Spot[], { heading, past = [] }: Gait): readonly Footing[] {
  const footings: Footing[] = [{ ...from, round: 0, share: 0 }];
  let at = from;
  const turned = (wanted: number) => at.heading + turnOf(wanted - at.heading) * GLIDES.turns;
  for (const { x, z } of [...past, ...way]) {
    for (let left = Math.hypot(x - at.x, z - at.z); left > 0; left -= GLIDES.step) {
      const share = Math.min(1, GLIDES.step / left);
      at = { x: at.x + (x - at.x) * share, z: at.z + (z - at.z) * share, heading: turned(Math.atan2(x - at.x, z - at.z)) };
      footings.push({ ...at, round: 0, share: 0 });
    }
  }
  for (let turns = 0; heading !== undefined && turns < FOOTINGS_A_SECOND / 2; turns += 1) {
    at = { ...at, heading: turned(heading) };
    footings.push({ ...at, round: 0, share: 0 });
  }
  return footings;
}

/** Where a body's two feet are, from between them, however far it is from standing to walking. */
class Feet {
  /** The rounds at which one foot passes the other. */
  readonly passes: readonly number[];
  private readonly legs: Legs;
  private readonly places: readonly number[];
  private readonly carrying: readonly number[];

  constructor(legs: Legs) {
    this.legs = legs;
    const { joints } = legs.walking.body;
    this.places = feetOf(joints, legs.walking.rows).map((foot) => joints.indexOf(foot));
    const { start, end } = legs.walking.rows;
    const rows = Array.from({ length: end - start }, (_, row) => row);
    const ahead = (foot: number, row: number) => this.of(foot, (row % rows.length) / rows.length, 1).z;
    const pushes = (foot: number, row: number) => ahead(foot, row) - ahead(foot, row + 1);
    const apart = (row: number) => ahead(0, row) - ahead(1, row);
    this.carrying = rows.map((row) => (pushes(0, row) > pushes(1, row) ? 0 : 1));
    this.passes = rows.filter((row) => apart(row) * apart(row + 1) <= 0).map((row) => row / rows.length);
  }

  /** Which foot is behind as the body stands. */
  get behind(): number {
    return this.of(0, 0, 0).z < this.of(1, 0, 0).z ? 0 : 1;
  }

  /** Which foot is on that side of the body as it stands: its right for a turn that way, more than 0, or its left. */
  onSide(turn: number): number {
    return (this.of(0, 0, 0).x - this.of(1, 0, 0).x) * turn > 0 ? 0 : 1;
  }

  /** Which foot carries the body at that moment of a round: the one that pushes the ground back faster. The one that lands takes over as the one behind begins to lift, so the pace stays even. */
  carries(round: number): number {
    return this.carrying[Math.floor((round % 1) * this.carrying.length)] ?? 0;
  }

  of(foot: number, round: number, share: number): Foot {
    const { standing, walking } = this.legs;
    const { start, end } = walking.rows;
    const place = this.places[foot] ?? 0;
    const still = jointAt(standing.body.joints[place], standing.row);
    const steps = jointAt(walking.body.joints[place], start + (round % 1) * (end - start));
    return { x: still.x + (steps.x - still.x) * share, z: still.z + (steps.z - still.z) * share };
  }
}

/** Where a foot was, and where it is a moment later. */
interface Push {
  readonly before: Foot;
  readonly after: Foot;
}

/** A way to walk: how long each step is, as a share of a whole one, how many there are on the way and on the spot at its end, and how far a round of whole ones takes a body. */
interface Pacing extends Gait {
  readonly length: number;
  /** How long they are where nothing asks for another length. */
  readonly likes: number;
  readonly steps: { readonly walking: number; readonly turning: number };
  readonly stride: number;
  /** Which way round it turns where either would do: 1 or -1. */
  readonly round: number;
}

/** Steps as they come, with no end in sight to fit them to. */
const AS_THEY_COME = { steps: { walking: Infinity, turning: 0 }, round: ROUNDS[0] } as const;

/** One walk as it goes: worked out moment by moment. */
class Walk {
  private readonly feet: Feet;
  private readonly from: Spot;
  private readonly way: readonly Spot[];
  private readonly gait: Pacing;
  private at: Placed;
  private round: number;
  private share = 0;
  /** How far it gets in a second. */
  private pace = 0;
  private spin = 0;
  private stands: number;
  /** How many steps it has taken, one with every foot that lands: the moment to stop, as the body still has to get over it. */
  private taken = 0;
  private next = 0;
  /** Whether it ever had to turn so far that it could do so either way round. */
  hadToChoose = false;
  /** Whether it is so near to its end that it only walks on as it looks. */
  private ending = false;

  constructor(feet: Feet, from: Placed, way: readonly Spot[], gait: Pacing) {
    this.feet = feet;
    this.from = from;
    this.way = way;
    this.gait = gait;
    this.at = from;
    // The foot behind goes first, just as it passes the other. Whoever turns round goes first with the foot on that side, or they would swing over into whatever they turn away from.
    const turns = this.off(this.ahead);
    this.stands = 1 - (Math.abs(turns) > TURNS_FIRST ? feet.onSide(turns) : feet.behind);
    this.round = feet.passes.find((round) => feet.carries(round) === this.stands) ?? 0;
  }

  /** The same walk from here on, by another way. */
  onwards(way: readonly Spot[], gait: Pacing): Walk {
    const walk = new Walk(this.feet, this.at, way, gait);
    [walk.round, walk.share, walk.pace, walk.spin, walk.stands] = [this.round, this.share, this.pace, this.spin, this.stands];
    return walk;
  }

  /** As far as past so many of the places on its way. */
  goPast(places: number): readonly Footing[] {
    const footings: Footing[] = [this.footing];
    while (Math.abs(this.off(this.ahead)) > TURNS_FIRST && this.go(footings, this.shuffle, this.ahead, TURNING.standing));
    while (this.next < places && this.go(footings, this.gait.length, this.ahead, TURNING.walking));
    return footings;
  }

  footings(): readonly Footing[] {
    const footings: Footing[] = [this.footing];
    const go = (wanted: number, heading: number, fastest: number) => this.go(footings, wanted, heading, fastest);
    const { length, heading, steps } = this.gait;
    const stands = this.share === 0;
    while (stands && this.taken < steps.walking && Math.abs(this.off(this.ahead)) > TURNS_FIRST && go(this.shuffle, this.ahead, TURNING.standing));
    while (this.taken < steps.walking && go(length, this.ahead, TURNING.walking));
    const faces = heading ?? this.at.heading;
    while (this.taken < steps.walking + steps.turning && go(this.shuffle, faces, TURNING.standing));
    while (this.share > 0 && go(0, faces, TURNING.standing));
    return footings;
  }

  /** One moment on; false once it has gone on for too long. */
  private go(footings: Footing[], wanted: number, heading: number, fastest: number): boolean {
    this.step(wanted, heading, fastest);
    footings.push(this.footing);
    return footings.length < LONGEST * FOOTINGS_A_SECOND;
  }

  /** How long its steps on the spot are. */
  private get shuffle(): number {
    return SHUFFLE * this.gait.likes;
  }

  private get footing(): Footing {
    return { ...this.at, round: this.round % 1, share: stepped(this.share) };
  }

  /** The way to the next point it goes past, or to the end. */
  private get ahead(): number {
    while (this.next < this.way.length - 1 && (this.left(this.next) < this.gait.stride / 3 || this.isBeyond(this.next))) this.next += 1;
    this.ending ||= this.next === this.way.length - 1 && this.left(this.next) < AT_THE_END;
    const { x, z } = this.way[this.next] ?? this.at;
    return this.ending ? this.at.heading : Math.atan2(x - this.at.x, z - this.at.z);
  }

  /** Whether it has come past a point on its way, however far to a side: whoever walks briskly can't turn sharply enough to come right by each, and would go round and round one they missed. */
  private isBeyond(point: number): boolean {
    const [before, { x, z }] = [this.way[point - 1] ?? this.from, this.way[point] ?? this.at];
    return (this.at.x - x) * (x - before.x) + (this.at.z - z) * (z - before.z) > 0;
  }

  private left(point: number): number {
    const { x, z } = this.way[point] ?? this.at;
    return Math.hypot(x - this.at.x, z - this.at.z);
  }

  /** How far one would still have to turn. */
  private off(heading: number): number {
    const off = turnOf(heading - this.at.heading);
    this.hadToChoose ||= Math.abs(off) > EITHER_WAY;
    return Math.abs(off) > EITHER_WAY && Math.sign(off) !== this.gait.round ? off + this.gait.round * 2 * Math.PI : off;
  }

  private step(wanted: number, heading: number, fastest: number): void {
    const { round, share, stands } = this;
    const nears = PASSES / SETTLES;
    this.share += Math.max(-nears, Math.min(nears, unstepped(wanted) - share));
    this.round += this.strides(share, wanted);
    this.stands = this.feet.carries(this.round);
    if (this.stands !== stands) this.taken += 1;
    const { before, after } = this.push(round, share, this.round);
    const turned = { ...this.at, heading: this.at.heading + this.turns(heading, fastest) };
    const [stood, stays] = [onGround(this.at, before), onGround(turned, after)];
    this.at = { ...turned, x: turned.x + stood.x - stays.x, z: turned.z + stood.z - stays.z };
  }

  /** How far through its round the legs go now, so that the foot it stands on takes the body on at the pace it means to have. */
  private strides(shareBefore: number, wanted: number): number {
    const { rounds, stride } = this.gait;
    const whole = rounds * PASSES;
    const builds = (rounds * stride * PASSES) / SETTLES;
    this.pace += Math.max(-builds, Math.min(builds, wanted * rounds * stride - this.pace));
    const [none, all] = [0, whole].map((on) => ahead(this.push(this.round, shareBefore, this.round + on))) as [number, number];
    const share = all > none ? (this.pace * PASSES - none) / (all - none) : 1;
    return whole * Math.max(LEGS.slowest, Math.min(LEGS.fastest, share));
  }

  /** How the foot that carries the body moves under it from one moment to the next; as one takes over from the other, the one that takes the body further. */
  private push(roundBefore: number, shareBefore: number, round: number): Push {
    const [was, is] = [this.feet.carries(roundBefore), this.feet.carries(round)];
    const by = (foot: number): Push => ({ before: this.feet.of(foot, roundBefore, stepped(shareBefore)), after: this.feet.of(foot, round, stepped(this.share)) });
    const first = by(was);
    if (is === was) return first;
    const then = by(is);
    return ahead(then) > ahead(first) ? then : first;
  }

  /** How far it turns now: only as fast as it can still stop turning in time. */
  private turns(heading: number, fastest: number): number {
    const off = this.off(heading);
    const spin = Math.sign(off) * Math.min(fastest, Math.sqrt((2 * fastest * Math.abs(off)) / TURNING.builds / 2));
    const builds = (fastest / TURNING.builds) * PASSES;
    this.spin += Math.max(-builds, Math.min(builds, spin - this.spin));
    return this.spin * PASSES;
  }
}

/** How far ahead such a push takes a body. */
const ahead = ({ before, after }: Push) => before.z - after.z;

function jointAt(joint: Float32Array | undefined, row: number): Foot {
  const whole = Math.floor(row);
  const share = row - whole;
  const [x, z] = [joint?.[whole * 3] ?? 0, joint?.[whole * 3 + 2] ?? 0];
  // Asked for thousands of times for every walk that is tried, so written out for both axes.
  return share === 0 ? { x, z } : { x: x + ((joint?.[whole * 3 + 3] ?? x) - x) * share, z: z + ((joint?.[whole * 3 + 5] ?? z) - z) * share };
}

/** Where on the ground a foot is, of a body placed there. */
function onGround({ x, z, heading }: Placed, foot: Foot): { readonly x: number; readonly z: number } {
  return { x: x + foot.x * Math.cos(heading) + foot.z * Math.sin(heading), z: z - foot.x * Math.sin(heading) + foot.z * Math.cos(heading) };
}

/** Slow at both ends. Steps drawn out beyond whole ones stay as they are. */
const stepped = (share: number) => (share >= 1 ? share : eased(share));

/** The share that `stepped` makes this one of. */
const unstepped = (share: number) => (share >= 1 || share <= 0 ? share : 0.5 - Math.sin(Math.asin(1 - 2 * share) / 3));
