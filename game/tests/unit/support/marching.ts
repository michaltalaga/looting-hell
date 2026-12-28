import type { CastMember } from "../../../src/presentation/camp/babylon/band/cast";
import type { CampBand } from "../../../src/presentation/camp/babylon/campBand";

const FEET = ["ball_l", "ball_r"] as const;
/** Whoever goes on their own feet does it so, with something in both arms or without. */
const WALKS: ReadonlySet<string> = new Set(["walk", "carry-walk"]);
/** Somebody walks while their steps show more than this in how they are held. */
const STEPS_SHOW = 0.8;
/** Two are in step while their feet swing alike all through a stretch of so many seconds: as alike as this, from -1, one's left with the other's right, to 1, both the same. */
const STRETCH = 3;
const ALIKE = 0.9;
/** Whoever walks further off than this isn't seen with them, in metres. */
const NEAR = 5;
/** People who walk each in their own way come to be in step now and then. Those who are for more than this share of their way together march, unless that is over within two rounds of steps, as when they only pass each other, in seconds. */
const MARCHES = 0.5;
const SHORTEST = 2;

/** How many looks two walked beside each other for, and in how many of them they were in step. */
interface Pair {
  readonly together: number;
  readonly inStep: number;
}

const isWalking = ({ pose }: Pick<CastMember, "pose">): boolean => (pose.over ?? []).some(({ clip, share }) => WALKS.has(clip) && share > STEPS_SHOW);

/** Finds out who marches beside whom, as they are drawn: the same foot forward at the same moment all along. */
export class Marching {
  private readonly aSecond: number;
  /** How far ahead of the right foot the left one was of everybody at the latest looks, in metres, for as long as they have walked. */
  private readonly swings = new Map<string, readonly number[]>();
  private readonly pairs = new Map<string, Pair>();

  /** It is to look at them so many times a second. */
  constructor(aSecond: number) {
    this.aSecond = aSecond;
  }

  look(band: Pick<CampBand, "jointOf">, people: readonly Pick<CastMember, "id" | "x" | "z" | "turn" | "pose">[]): void {
    const looks = STRETCH * this.aSecond;
    const walking = people.filter(isWalking);
    for (const id of this.swings.keys()) if (!walking.some((one) => one.id === id)) this.swings.delete(id);
    for (const { id, turn } of walking) {
      const [left, right] = FEET.map((foot) => band.jointOf(id, foot));
      const facing = Math.PI - (turn * Math.PI) / 180;
      const ahead = left && right ? (left.x - right.x) * Math.sin(facing) + (left.z - right.z) * Math.cos(facing) : 0;
      this.swings.set(id, [...(this.swings.get(id) ?? []), ahead].slice(-looks));
    }
    const long = walking.filter(({ id }) => this.swings.get(id)?.length === looks);
    for (const [index, one] of long.entries()) {
      for (const other of long.slice(index + 1)) if (Math.hypot(one.x - other.x, one.z - other.z) < NEAR) this.note(one.id, other.id);
    }
  }

  private note(one: string, other: string): void {
    const name = [one, other].toSorted().join(" and ");
    const { together, inStep } = this.pairs.get(name) ?? { together: 0, inStep: 0 };
    const isInStep = alike(this.swings.get(one) ?? [], this.swings.get(other) ?? []) > ALIKE;
    this.pairs.set(name, { together: together + 1, inStep: inStep + (isInStep ? 1 : 0) });
  }

  /** Those who walked beside each other for long enough to tell. */
  get walkedTogether(): readonly string[] {
    return [...this.pairs].flatMap(([name, { together }]) => (this.isLong(together) ? [name] : []));
  }

  get all(): readonly string[] {
    return [...this.pairs].flatMap(([name, { together, inStep }]) => (this.isLong(inStep) && inStep / together > MARCHES ? [`${name} march for ${Math.round((100 * inStep) / together)}% of their way`] : []));
  }

  private isLong(looks: number): boolean {
    return looks >= SHORTEST * this.aSecond;
  }
}

/** How alike two swing, however far each does: from -1 to 1. */
function alike(one: readonly number[], other: readonly number[]): number {
  const [a, b] = [aboutTheirMiddle(one), aboutTheirMiddle(other)];
  return times(a, b) / Math.sqrt(times(a, a) * times(b, b));
}

function aboutTheirMiddle(swings: readonly number[]): readonly number[] {
  const middle = swings.reduce((sum, swing) => sum + swing, 0) / swings.length;
  return swings.map((swing) => swing - middle);
}

const times = (one: readonly number[], other: readonly number[]): number => one.reduce((sum, swing, index) => sum + swing * (other[index] ?? 0), 0);
