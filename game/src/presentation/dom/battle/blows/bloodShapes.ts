import type { Point } from "../../ink";
import { closedCurve } from "../../ink";
import { fraction } from "../../../battle/fraction";

/** How far a splash's edge lies from its middle, more or less, in its own units; its tongues reach further. */
export const SPLASH_REACH = 100;
const TAU = Math.PI * 2;
/** The blot a splash leaves in its middle: how large it is, how unevenly round, and by how many points. */
const BLOT = { reach: 0.86, uneven: 0.13, points: 11 } as const;
/** Where a tongue leaves the blot, and where it has grown thin: how far out, and how broad to either side. */
const ROOT = { out: 0.62, half: 0.36 } as const;
const NECK = { out: 0.92, half: 0.12 } as const;
/** Drops that came off a tongue: none further out than this, and each so many times as long as wide. */
const FURTHEST_DROP = 2;
const DROP_LENGTH = 1.5;

/** Which way a splash was thrown, as an angle from the right downwards, and in how many tongues. */
export interface Throw {
  readonly toward: number;
  readonly tongues: number;
}

/** The outline of a splash round 0, 0, as an SVG path: a blot thrown out in tongues, longer the way it was thrown, each round at its end, and the drops that came off them. Splashes with other keys look otherwise. */
export function splashOutline(key: number, { toward, tongues }: Throw): string {
  let drawn = 0;
  /** Another number between these two, the same one each time for the same key. */
  const roll = (from: number, to: number) => from + (to - from) * fraction(key * 1000 + (drawn += 1));
  const parts = [blot(roll)];
  for (let index = 0; index < tongues; index += 1) {
    const angle = ((index + roll(-0.35, 0.35)) / tongues) * TAU;
    const along = (0.5 + 0.5 * Math.cos(angle - toward)) ** 1.5;
    const length = roll(0.95, 1.12 + 0.6 * along);
    const half = roll(0.06, 0.13);
    parts.push(tongue(angle, length, half));
    let out = length;
    while (roll(0, 1) < 0.15 + 0.6 * along && out < FURTHEST_DROP) {
      out += roll(0.2, 0.42);
      parts.push(drop(turned(angle, out, roll(-0.08, 0.08)), angle, half * roll(0.45, 0.85)));
    }
  }
  return parts.join("");
}

/** The outline of blood that has run down this far from 0, 0, as an SVG path: broad where it begins, thin on its way, with a drop at its end. */
export function trickleOutline(length: number, half: number): string {
  const [waist, foot] = [half * 0.45, half * 0.8];
  return `M${-half} -3Q${-waist} ${length / 2} ${-foot} ${length}A${foot} ${foot} 0 0 0 ${foot} ${length}Q${waist} ${length / 2} ${half} -3Z`;
}

function blot(roll: (from: number, to: number) => number): string {
  const { reach, uneven, points } = BLOT;
  return closedCurve(Array.from({ length: points }, (_, index) => scaled(turned((index / points) * TAU, reach * roll(1 - uneven, 1 + uneven), 0))));
}

/** A tongue this long, its end this broad to either side, drawn round the way the blot is. */
function tongue(angle: number, length: number, half: number): string {
  const at = (out: number, aside: number) => written(turned(angle, out, aside));
  const end = half * SPLASH_REACH;
  return `M${at(ROOT.out, -ROOT.half)}C${at(NECK.out, -NECK.half)} ${at(length * 0.85, -half / 2)} ${at(length, -half)}` +
    `A${end} ${end} 0 0 1 ${at(length, half)}C${at(length * 0.85, half / 2)} ${at(NECK.out, NECK.half)} ${at(ROOT.out, ROOT.half)}Z`;
}

/** A drop, longer the way it flew. */
function drop([x, y]: Point, angle: number, half: number): string {
  const [long, wide, tilt] = [half * DROP_LENGTH * SPLASH_REACH, half * SPLASH_REACH, (angle * 360) / TAU];
  const end = (side: 1 | -1) => written([x + side * half * DROP_LENGTH * Math.cos(angle), y + side * half * DROP_LENGTH * Math.sin(angle)]);
  return `M${end(1)}A${long} ${wide} ${tilt} 0 1 ${end(-1)}A${long} ${wide} ${tilt} 0 1 ${end(1)}Z`;
}

/** The spot this far out from the middle along an angle, and this far aside from there. */
const turned = (angle: number, out: number, aside: number): Point => [Math.cos(angle) * out - Math.sin(angle) * aside, Math.sin(angle) * out + Math.cos(angle) * aside];
const scaled = ([x, y]: Point): Point => [x * SPLASH_REACH, y * SPLASH_REACH];
const written = (point: Point): string => scaled(point).map((value) => value.toFixed(2)).join(" ");
