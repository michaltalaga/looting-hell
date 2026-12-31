import type { Point } from "../../../domain/battle/point";
import { Vector3 } from "../../space/vector3";
import type { Puff } from "../crowd/shots/powder";
import { fraction } from "../fraction";
import { WIND } from "../windOverBoard";
import type { BattleBearers, BattleComponents, BattleSystem } from "./components";

/** Sparks over a fire: how many, how long each lives, in seconds, how fast it rises and how much further it is carried than the wind goes, how wide it is, in metres, early on and later, and how far it swings to and fro. */
const SPARKS = { count: 14, life: { least: 1.1, most: 2.3 }, rises: { least: 0.9, most: 1.7 }, carried: 1.4, width: { early: 0.06, late: 0.036 }, swings: 0.1, burnsOut: 0.93 } as const;
/** Its smoke: how many puffs, how long each lives, how high it rises, how far it is carried, how wide it grows, and how thick it is at most. */
const SMOKE = { count: 6, life: 3.4, rises: 1.9, carried: 2.1, width: { least: 0.24, most: 0.82 }, thick: 0.5, comesUp: 0.12 } as const;
/** Only so many fires smoke at once, those nearest to what the viewer looks at. */
const MOST_FIRES = 8;
/** Numbers drawn for each spark and puff. */
const DRAWS = 5;
/** The time goes round once in this many seconds, so that it stays exact however long a battle lasts. */
const ROUND = 3600;

/** Has sparks and smoke rise from whatever burns, and from nothing else: neither lamps nor what only glows. */
export class FireSmoke implements BattleSystem {
  private time = 0;
  private burning: readonly BattleComponents["burns"][] = [];
  private aim: Point = { x: 0, z: 0 };

  /** The viewer looks at this spot now. */
  lookAt(aim: Point): void {
    this.aim = aim;
  }

  follow(bearers: BattleBearers, seconds: number): void {
    this.time = (this.time + seconds) % ROUND;
    const away = ({ at }: BattleComponents["burns"]) => Math.hypot(at.x - this.aim.x, at.z - this.aim.z);
    const fires = bearers.bearing("burns").map(({ says }) => says);
    const nearest = new Set(fires.toSorted((one, other) => away(one) - away(other)).slice(0, MOST_FIRES));
    // In the same order whoever is nearest, as a puff's shape goes by its place in the list.
    this.burning = fires.filter((fire) => nearest.has(fire));
  }

  /** What hangs in the air over the fires now: each fire's smoke, then its sparks. */
  get puffs(): readonly Puff[] {
    return this.burning.flatMap((fire) => risingFrom(fire, this.time));
  }
}

function risingFrom({ at, width }: BattleComponents["burns"], time: number): readonly Puff[] {
  // Each fire has numbers of its own, by where it burns.
  const own = Math.round(at.x * 97 + at.z * 1009);
  const drawn = (part: number, which: number) => fraction((own + part) * DRAWS + which);
  const smoke = Array.from({ length: SMOKE.count }, (_, part): Puff => {
    const age = (time / SMOKE.life + part / SMOKE.count + drawn(part, 0) * 0.1) % 1;
    const off = new Vector3((drawn(part, 1) - 0.5) * width * 0.3, width * 1.2 + age * SMOKE.rises, (drawn(part, 2) - 0.5) * width * 0.2);
    return { at: at.add(off).add(WIND.scale(age * SMOKE.carried)), width: SMOKE.width.least + (SMOKE.width.most - SMOKE.width.least) * age, heat: 0, thick: SMOKE.thick * Math.min(1, age / SMOKE.comesUp) * (1 - age) ** 0.9, turn: 0, lit: 0.3 };
  });
  const sparks = Array.from({ length: SPARKS.count }, (_, index): Puff => {
    const part = SMOKE.count + index;
    const life = between(SPARKS.life, drawn(part, 0));
    const age = (time / life + drawn(part, 1)) % 1;
    const swing = Math.sin(time * 2.4 + part) * SPARKS.swings * age;
    const off = new Vector3((drawn(part, 2) - 0.5) * width * 0.9 + swing, 0.15 + between(SPARKS.rises, drawn(part, 3)) * life * age, (drawn(part, 4) - 0.5) * width * 0.5);
    return { at: at.add(off).add(WIND.scale(age * SPARKS.carried)), width: age < 0.45 && part % 5 < 3 ? SPARKS.width.early : SPARKS.width.late, heat: 0.35 + 0.6 * (1 - age), thick: age > SPARKS.burnsOut ? 0 : 1, turn: 0, lit: 1 };
  });
  return [...smoke, ...sparks];
}

const between = ({ least, most }: { readonly least: number; readonly most: number }, share: number): number => least + (most - least) * share;
