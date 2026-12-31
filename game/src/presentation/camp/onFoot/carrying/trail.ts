import type { GroundPoint, Standing } from "../../road/ground";
import { turnedBetween, turnToward } from "../../road/ground";
import type { RoundedWay } from "../roundedWay";
import { APART } from "../stretcher";
import { apart } from "../wayRound";
import { within } from "../../../../domain/shares";

/** It is looked at where the one behind is every so many metres of the way, and as much more often as it takes to miss nothing of how they swing round a sharp bend: until they get no further than this from one look to the next, but never at places nearer to each other than that. */
const LOOKS = { every: 0.1, reach: 0.2, least: 1e-5 } as const;
/** Whoever goes behind turns by and by to where they go: they look the way they get from so far before to so far after, in metres. */
const TURNS_OVER = 0.3;

/** Where the two are once the one in front is so far along the way, and how far the one behind has come by then, in metres. */
export interface Trailed {
  readonly along: number;
  readonly ahead: GroundPoint;
  /** Where the one behind is. */
  readonly at: Standing;
  /** Less again for as long as they have to go back. */
  readonly gone: number;
}

/**
 * How the one behind follows with a stretcher whoever goes in front along a way. On a straight stretch they come as far as
 * the one in front, but round a bend they go less far, or back, or a long way round while the other one hardly moves.
 */
export class Trail {
  readonly looks: readonly Trailed[];
  private readonly way: RoundedWay;
  /** Which way the one behind looks at each of them. */
  private readonly turns: readonly number[];

  constructor(way: RoundedWay) {
    this.way = way;
    const lookAt = (along: number): Look => ({ along, ahead: way.at(along), at: way.trailing(along, APART), behind: way.behind(along, APART) });
    const every = Array.from({ length: Math.ceil(way.long / LOOKS.every) }, (_, index) => lookAt(index * LOOKS.every));
    const last = lookAt(way.long);
    const looks = [...every, last].flatMap((look, index) => (index === 0 ? [look] : [...between(every[index - 1] as Look, look, lookAt), look]));
    this.looks = looks.reduce<Trailed[]>((soFar, { along, ahead, at, behind }, index) => {
      const [before, from] = [looks[index - 1], soFar.at(-1)];
      const gone = before && from ? from.gone + apart(from.at, at) * (behind < before.behind ? -1 : 1) : behind;
      soFar.push({ along, ahead, at, gone });
      return soFar;
    }, []);
    this.turns = this.looks.map((_, index) => turnAt(this.looks, index));
  }

  /** Where the one behind is once the one in front is so far along, looking where they go: round a sharp bend that isn't along the way. */
  at(along: number): Standing {
    const { index, share } = this.passing(along);
    const [from, to] = [this.turns[index - 1] ?? this.turns[index], this.turns[index]] as [number, number];
    return { ...this.way.trailing(along, APART), turn: from + turnedBetween(from, to) * within(share) };
  }

  /** How far the one behind has come once the one in front is so far along. */
  goneAt(along: number): number {
    const { index, share } = this.passing(along);
    const [from, to] = [this.looks[index - 1] ?? this.looks[index], this.looks[index]] as [Trailed, Trailed];
    return from.gone + (to.gone - from.gone) * share;
  }

  /** Which of the looks is the first that is further along; as many as there are where none is. */
  nextAfter(along: number): number {
    let [low, high] = [0, this.looks.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((this.looks[middle] as Trailed).along > along) high = middle;
      else low = middle + 1;
    }
    return low;
  }

  /** Between which look, by its place among them, and the one before that is, and what share of the way from that one: beyond the first and the last it goes on as there. */
  private passing(along: number): { readonly index: number; readonly share: number } {
    const index = Math.min(this.looks.length - 1, Math.max(1, this.nextAfter(along)));
    const [from, to] = [this.looks[index - 1] ?? this.looks[index], this.looks[index]] as [Trailed, Trailed];
    return { index, share: to.along === from.along ? 1 : (along - from.along) / (to.along - from.along) };
  }
}

interface Look extends Omit<Trailed, "gone"> {
  /** How far along the way they would be, if they were on it. */
  readonly behind: number;
}

/** Which way the one behind looks then: to where they get from shortly before to shortly after, the nearer the more it counts, and the other way round where they go back. */
function turnAt(looks: readonly Trailed[], index: number): number {
  const sum = { x: 0, z: 0 };
  const goesOn = (step: 1 | -1) => {
    for (let [at, far] = [index, 0]; far < TURNS_OVER && looks[at + step]; at += step) {
      const [from, to] = [looks[Math.min(at, at + step)], looks[Math.max(at, at + step)]] as [Trailed, Trailed];
      const gone = to.gone - from.gone;
      const counts = Math.max(0, 1 - (far + Math.abs(gone) / 2) / TURNS_OVER) * Math.sign(gone);
      sum.x += (to.at.x - from.at.x) * counts;
      sum.z += (to.at.z - from.at.z) * counts;
      far += Math.abs(gone);
    }
  };
  goesOn(-1);
  goesOn(1);
  return Math.hypot(sum.x, sum.z) < LOOKS.least ? (looks[index] as Trailed).at.turn : turnToward({ x: 0, z: 0 }, sum);
}

/** The looks it takes between two of them. */
function between(from: Look, to: Look, lookAt: (along: number) => Look): readonly Look[] {
  if (apart(from.at, to.at) <= LOOKS.reach || to.along - from.along < LOOKS.least) return [];
  const middle = lookAt((from.along + to.along) / 2);
  return [...between(from, middle, lookAt), middle, ...between(middle, to, lookAt)];
}
