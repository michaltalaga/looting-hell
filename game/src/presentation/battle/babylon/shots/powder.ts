import { Vector3 } from "@babylonjs/core";
import { fraction } from "../../fraction";
import { WIND } from "../atmosphere/fires";
import type { Loosed } from "./loosed";

/** One part of what a gun blows out of its muzzle: where it is, how wide, in metres, how hot, from 1 (white-hot) to 0 (cold smoke), how thick, from 1 down to 0 (gone), how far round it lies, in radians, and how much light it catches, from 0 (the underside of the cloud) to 1. */
export interface Puff {
  readonly at: Vector3;
  readonly width: number;
  readonly heat: number;
  readonly thick: number;
  readonly turn: number;
  readonly lit: number;
}

interface Range {
  readonly least: number;
  readonly most: number;
}

/** The burst of fire at the muzzle: how long it is seen, in seconds, and its tongues, each this far ahead of the muzzle and this wide at its largest, in metres. */
const FLASH = { lasts: 0.12, tongues: [[0.02, 0.15], [0.12, 0.25], [0.27, 0.29], [0.43, 0.24], [0.59, 0.17], [0.74, 0.1]] } as const;
/** Smoke, thrown out ahead and soon held back by the air, then swelling, rising and drifting away: speeds in metres a second, lives in seconds, widths in metres. */
const SMOKE = {
  puffs: 26,
  life: { least: 1.4, most: 3.2 },
  speed: { least: 0.6, most: 6 },
  /** How far to the sides it is thrown for each metre ahead. */
  spread: 0.24,
  /** How fast the air holds it back: this share of its speed goes each second, over and over. */
  drag: 4.5,
  rises: 0.16,
  /** How far round a puff turns in its life, as a share of a whole turn. */
  turns: 0.12,
  width: { least: 0.12, most: 0.95 },
  thick: 0.62,
  /** The share of its life it takes to come up, hidden by the fire until then. */
  comesUp: 0.05,
} as const;
/** Burning grains of powder that fly out with it and die in the air. */
const GRAINS = { count: 14, life: { least: 0.14, most: 0.4 }, speed: { least: 3, most: 10 }, spread: 0.3, width: { least: 0.012, most: 0.028 } } as const;
const GRAVITY = 9.81;
/** Numbers drawn for each puff and grain. */
const DRAWS = 5;

/** One shot's smoke, for as long as any of it hangs in the air. */
interface Blast {
  readonly from: Vector3;
  readonly way: Vector3;
  readonly number: number;
  readonly age: number;
}

/** The fire and smoke of guns that have gone off. The same shots always smoke alike. */
export class Powder {
  private blasts: readonly Blast[] = [];
  private fired = 0;

  /** All there is of it now, each shot's from its smoke to its fire. */
  get puffs(): readonly Puff[] {
    return this.blasts.flatMap(puffsOf);
  }

  /** Of what has just left fighters' weapons, only a gun's shot fires: arrows and bolts need no powder. */
  fire(loosed: readonly Loosed[]): void {
    const shots = loosed.filter(({ missile }) => missile === "ball");
    if (shots.length === 0) return;
    this.blasts = [...this.blasts, ...shots.map(({ from, way }, index) => ({ from, way, number: this.fired + index, age: 0 }))];
    this.fired += shots.length;
  }

  step(seconds: number): void {
    if (this.blasts.length > 0) this.blasts = this.blasts.map((blast) => ({ ...blast, age: blast.age + seconds })).filter(({ age }) => age < SMOKE.life.most);
  }

  /** It is gone at once, as when the battle goes back to an earlier moment. */
  clear(): void {
    this.blasts = [];
  }
}

function puffsOf(blast: Blast): readonly Puff[] {
  const { from, way, number, age } = blast;
  const drawn = (part: number, which: number) => fraction((number * (SMOKE.puffs + GRAINS.count) + part) * DRAWS + which);
  /** Thrown out ahead, to a side and up by numbers drawn for this part, at this speed. */
  const thrown = (part: number, speed: number, spread: number) => {
    const [round, out] = [drawn(part, 0) * Math.PI * 2, Math.sqrt(drawn(part, 1)) * spread];
    const aside = new Vector3(way.z, 0, -way.x).scale(Math.cos(round) * out);
    return way.add(aside).addInPlaceFromFloats(0, Math.sin(round) * out, 0).scaleInPlace(speed);
  };
  const smoke = Array.from({ length: SMOKE.puffs }, (_, part): Puff | null => {
    const lived = age / between(SMOKE.life, drawn(part, 2));
    if (lived >= 1) return null;
    // Each puff is thrown a bit less far than the next, so that the smoke is a cloud drawn out from the muzzle.
    const speed = between(SMOKE.speed, ((part + drawn(part, 3)) / SMOKE.puffs) ** 1.5);
    const gone = (1 - Math.exp(-SMOKE.drag * age)) / SMOKE.drag;
    const at = from.add(thrown(part, speed, SMOKE.spread).scaleInPlace(gone)).addInPlace(WIND.scale(age * lived)).addInPlaceFromFloats(0, SMOKE.rises * age, 0);
    const width = between(SMOKE.width, Math.sqrt(lived)) * (0.7 + 0.6 * drawn(part, 4));
    return { at, width, heat: 0, thick: SMOKE.thick * Math.min(1, lived / SMOKE.comesUp) * (1 - lived) ** 1.4, turn: (drawn(part, 0) + lived * SMOKE.turns) * Math.PI * 2, lit: 0.5 + Math.sin(drawn(part, 0) * Math.PI * 2) * 0.5 * Math.sqrt(drawn(part, 1)) };
  });
  const grains = Array.from({ length: GRAINS.count }, (_, index): Puff | null => {
    const part = SMOKE.puffs + index;
    const lived = age / between(GRAINS.life, drawn(part, 2));
    if (lived >= 1) return null;
    const at = from.add(thrown(part, between(GRAINS.speed, drawn(part, 3)), GRAINS.spread).scaleInPlace(age)).addInPlaceFromFloats(0, (-GRAVITY * age * age) / 2, 0);
    return { at, width: between(GRAINS.width, drawn(part, 4)), heat: 1 - lived * 0.7, thick: 1, turn: 0, lit: 1 };
  });
  const burnt = age / FLASH.lasts;
  const fire = burnt < 1 ? FLASH.tongues.map(([ahead, width]): Puff => ({ at: from.add(way.scale(ahead * (0.6 + burnt * 0.6))), width: width * (1 - burnt * 0.45), heat: 1 - burnt * 0.8, thick: 1 - burnt ** 2, turn: 0, lit: 1 })) : [];
  return [...smoke, ...grains, ...fire].filter((puff) => puff !== null);
}

const between = ({ least, most }: Range, share: number) => least + (most - least) * share;
