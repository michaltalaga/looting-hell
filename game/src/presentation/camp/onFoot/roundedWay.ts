import { within } from "../../../domain/shares";
import type { GroundPoint, Standing } from "../road/ground";
import { turnToward } from "../road/ground";
import { apart } from "./wayRound";

/** A bend is made of pieces this long, in metres. */
const PIECE = 0.1;
/** Which way one faces is told from this far behind to this far ahead, in metres, so that it changes evenly. */
const LOOKS = 0.2;
/** Of a stretch between two corners, each of them may take this share for its bend. */
const HALF = 0.5;
/** Whoever follows is as far behind as they are to be within this much, in metres. */
const EXACT = 1e-3;

/** A way over the ground whose corners are bends, for whatever can't turn on the spot. It is measured along its own length, and goes on straight before its start and past its end. */
export class RoundedWay {
  /** How long it is, in metres. */
  readonly long: number;
  private readonly points: readonly GroundPoint[];
  /** How far along each of the points is. */
  private readonly far: readonly number[];

  /** Goes past these places, and round each corner with this radius, in metres, or a smaller one where there is no room for it. The points before them, if any, are taken as they are. */
  constructor(corners: readonly GroundPoint[], radius: number, gone: readonly GroundPoint[] = []) {
    this.points = [...gone, ...bent(corners, radius)];
    const far = [0];
    for (const [index, point] of this.points.slice(1).entries()) far.push((far[index] ?? 0) + apart(this.points[index] ?? point, point));
    this.far = far;
    this.long = far.at(-1) ?? 0;
  }

  /** The same way up to so far along it, and from there on past these places instead. */
  turnedOff(along: number, corners: readonly GroundPoint[], radius: number): RoundedWay {
    return new RoundedWay([this.placeAt(along), ...corners], radius, this.points.slice(0, this.firstPast(along)));
  }

  /** The place so far along, and the way one faces there who goes on. */
  at(along: number): Standing {
    return { ...this.placeAt(along), turn: turnToward(this.placeAt(along - LOOKS), this.placeAt(along + LOOKS)) };
  }

  /** How far along somebody is who follows whoever is `along` it, this far behind them as the crow flies. */
  behind(along: number, by: number): number {
    const ahead = this.placeAt(along);
    let follows = along - by;
    // Round a bend the way is longer than the straight line, so they are a little further back than that.
    for (let tries = 0; tries < 4; tries += 1) follows -= by - apart(ahead, this.placeAt(follows));
    return follows;
  }

  /** Where they are then, exactly this far off. Where the way doubles back so sharply that no place on it is, they swing round whoever is ahead, off the way, from the one side of the bend to the other. */
  trailing(along: number, by: number): Standing {
    const [ahead, follows] = [this.placeAt(along), this.at(this.behind(along, by))];
    const far = apart(ahead, follows);
    if (Math.abs(far - by) < EXACT) return follows;
    return { ...follows, x: ahead.x + ((follows.x - ahead.x) * by) / far, z: ahead.z + ((follows.z - ahead.z) * by) / far };
  }

  /** How far along it comes nearest to a place. */
  nearest(place: GroundPoint): number {
    const passes = this.points.slice(1).map((to, index) => {
      const share = shareNearest(this.points[index] ?? to, to, place);
      const along = (this.far[index] ?? 0) + share * ((this.far[index + 1] ?? 0) - (this.far[index] ?? 0));
      return { along, by: apart(this.placeAt(along), place) };
    });
    return passes.reduce((best, pass) => (pass.by < best.by ? pass : best), { along: 0, by: Infinity }).along;
  }

  /** Which of the points is the first that lies further along. */
  private firstPast(along: number): number {
    let [low, high] = [0, this.far.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((this.far[middle] as number) > along) high = middle;
      else low = middle + 1;
    }
    return low;
  }

  private placeAt(along: number): GroundPoint {
    const next = Math.min(this.points.length - 1, Math.max(1, this.firstPast(along)));
    const [from, to] = [this.points[next - 1], this.points[next]] as [GroundPoint, GroundPoint];
    const [start, end] = [this.far[next - 1], this.far[next]] as [number, number];
    const share = (along - start) / (end - start);
    return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
  }
}

/** The same way with an arc in place of every corner. */
function bent(corners: readonly GroundPoint[], radius: number): readonly GroundPoint[] {
  const places = corners.filter((corner, index) => index === 0 || apart(corner, corners[index - 1] ?? corner) > PIECE);
  return places.flatMap((corner, index) => {
    const [before, after] = [places[index - 1], places[index + 1]];
    return before && after ? arc(before, corner, after, radius) : [corner];
  });
}

/** The arc that takes a corner. */
function arc(before: GroundPoint, corner: GroundPoint, after: GroundPoint, radius: number): readonly GroundPoint[] {
  const [comes, goes] = [toward(before, corner), toward(corner, after)];
  const turned = Math.atan2(comes.x * goes.z - comes.z * goes.x, comes.x * goes.x + comes.z * goes.z);
  const half = Math.tan(Math.abs(turned) / 2);
  if (half < 1e-3) return [corner];
  // Where the arc leaves the straight, counted back from the corner.
  const cut = Math.min(radius * half, HALF * apart(before, corner), HALF * apart(corner, after));
  const real = cut / half;
  const from = { x: corner.x - comes.x * cut, z: corner.z - comes.z * cut };
  const side = Math.sign(turned);
  const middle = { x: from.x - comes.z * real * side, z: from.z + comes.x * real * side };
  const pieces = Math.max(2, Math.ceil((real * Math.abs(turned)) / PIECE));
  return Array.from({ length: pieces + 1 }, (_, piece) => {
    const by = (turned * piece) / pieces;
    const [x, z] = [from.x - middle.x, from.z - middle.z];
    return { x: middle.x + x * Math.cos(by) - z * Math.sin(by), z: middle.z + x * Math.sin(by) + z * Math.cos(by) };
  });
}

/** How far on the straight line from one place to another it comes nearest to a third, as a share of it. */
function shareNearest(from: GroundPoint, to: GroundPoint, place: GroundPoint): number {
  const [x, z] = [to.x - from.x, to.z - from.z];
  return within(((place.x - from.x) * x + (place.z - from.z) * z) / (x * x + z * z || 1));
}

/** The way from one place to another, one metre long. */
function toward(from: GroundPoint, to: GroundPoint): GroundPoint {
  const long = apart(from, to);
  return { x: (to.x - from.x) / long, z: (to.z - from.z) / long };
}
