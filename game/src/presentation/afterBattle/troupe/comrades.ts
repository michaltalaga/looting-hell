import type { Fate } from "../../../application/view/viewModel";
import type { Room } from "../../battle/room/room";
import { between } from "../../battle/room/room";
import { emptyHanded, laidBeside, takesUp } from "../../camp/onFoot/layingDown";
import type { Act } from "../../camp/onFoot/performer";
import { firstFree } from "../../camp/onFoot/placesRound";
import { posesIn, roomThere } from "../../camp/onFoot/rooms";
import { endOf, walks } from "../../camp/onFoot/walking";
import { apart } from "../../camp/onFoot/wayRound";
import type { GroundPoint, Standing } from "../../camp/road/ground";
import { besideOf, turnToward } from "../../camp/road/ground";
import { clings, isUpAfter, kneels, rises } from "./acts";
import type { Lying } from "./acts";
import type { Fallen } from "./fallen";
import { freest, meets } from "./fallen";
import type { Field } from "./field";
import { PACE } from "./field";

/** Where a comrade kneels: beside the chest of the fallen one, as near as this and no further than that, or a little up or down from it, in metres. Whoever gets up with something long, such as an arquebus, needs them as far off as 1.5 m. */
const BESIDE = { nearest: 0.5, furthest: 1.6, step: 0.05, along: [-0.3, -0.45, -0.15, -0.6, 0] } as const;
/** What a comrade lays down as they kneel lies wherever there is room for it, to their right if there is, in degrees from the way they face. */
const LAYS_DOWN = [-90, -120, -60, 180, -150, 150, 90, 120, 60] as const;
/** What is on its way to the ground is looked at so often, in seconds. */
const LAID_AT = 0.1;
/** Whoever stands within this of a place, in metres, is there, and needn't take a step to it. */
const THERE = 0.04;
/** A comrade already beside somebody else is as good as this much further off, in metres. */
const RATHER_NOT = 4;
/** How long the dead lie limp, and the living move, before their fate is put into words, and how long a comrade stays bowed over them, in seconds. */
const WORDLESS = { dead: 2.1, living: 0.75 } as const;
const BOWED = { dead: 2.6, living: 0.3 } as const;
const SOMEWHERE: Standing = { x: 0, z: 0, turn: 0 };
/** What somebody shows as they kneel down, and once they do. */
const KNEELS = kneels(SOMEWHERE).flatMap(posesIn);

/** Those who go to their fallen comrades, and what becomes of these while they are there. */
export class Comrades {
  private readonly field: Field;
  private readonly fallen: Fallen;
  /** Who is with which of the fallen. */
  private readonly beside = new Map<string, string>();

  constructor(field: Field, fallen: Fallen) {
    this.field = field;
    this.fallen = fallen;
  }

  /** The nearest one on their feet with nothing in their arms goes to a fallen fighter, who clings to life, and kneels; says when they are there. */
  attend(fallenId: string, now: number): number {
    const fallen = this.fallen.of(fallenId);
    if (!fallen || this.field.isFateKnown(fallenId)) return 0;
    this.field.performerOf(fallenId).instead(now, clings(fallen));
    const comrade = this.nearest(fallen.spot, now);
    if (!comrade) return 0;
    const performer = this.field.performerOf(comrade);
    const place = this.besideFallen(fallenId, fallen, comrade, now);
    const footings = this.field.steps(comrade, performer.at(now), place, PACE.worried, now);
    this.beside.set(comrade, fallenId);
    const kneelsAt = endOf(footings, place);
    const [down, busy] = kneels(kneelsAt, this.besideTheir(comrade, kneelsAt, [this.fallen.bodyOf(fallenId), ...this.field.takenBut([comrade], now)]));
    performer.instead(now, walks(footings), down, busy);
    return walks(footings).lasts + down.lasts;
  }

  /** A fallen fighter meets their fate; says for how long that is seen before it may be put into words, and how long all of it lasts, in seconds. */
  tell(fallenId: string, fate: Fate, now: number): { readonly wordless: number; readonly lasts: number } {
    const fallen = this.fallen.of(fallenId);
    if (!fallen || this.field.isFateKnown(fallenId)) return { wordless: 0, lasts: 0 };
    this.field.meets(fallenId, fate);
    const kind = fate === "dead" ? "dead" : "living";
    const met = this.field.performerOf(fallenId).instead(now, meets(fallen, fate));
    for (const [comrade, other] of this.beside) {
      if (other !== fallenId) continue;
      const performer = this.field.performerOf(comrade);
      performer.instead(now, ...rises(performer.at(now), BOWED[kind]));
      // One who lives gets up themselves; nobody walks away from the dead.
      if (kind === "living") this.goBack(comrade, now);
    }
    const over = isUpAfter(fate) && fallen.laid ? this.armAgain(fallenId, fallen.laid) : met;
    return { wordless: WORDLESS[kind], lasts: over - now };
  }

  /** Whoever is still beside somebody goes back to their place, but for these, who have somewhere else to go. */
  allGoBack(now: number, but: readonly string[] = []): void {
    for (const id of [...this.beside.keys()]) if (!but.includes(id)) this.goBack(id, now);
    this.leave();
  }

  /** Nobody is beside anybody any more. */
  leave(): void {
    this.beside.clear();
  }

  /** Somebody leaves the one they are beside, once done there, for their own place. */
  private goBack(id: string, now: number): void {
    this.field.goHome(id, now);
    this.beside.delete(id);
  }

  /** Somebody who has got up takes up again what fell from their hands, and turns to whoever looks on; says when they hold it. */
  private armAgain(id: string, laid: Standing): number {
    const performer = this.field.performerOf(id);
    const up = performer.freeAt;
    const steps = apart(performer.at(up), laid) < THERE ? [] : this.field.steps(id, performer.at(up), laid, PACE.worried, up);
    if (steps.length > 0) {
      const stepsUp = walks(steps);
      performer.thereafter(up, { ...stepsUp, at: (seconds) => emptyHanded(stepsUp.at(seconds), laid) });
    }
    const armed = performer.thereafter(up, takesUp(endOf(steps, laid), laid));
    this.field.goHome(id, armed);
    return armed;
  }

  private nearest(place: GroundPoint, now: number): string | null {
    const far = (id: string) => this.field.far(id, place, now) + (this.beside.has(id) ? RATHER_NOT : 0);
    return this.field.able.filter((id) => !this.field.isLaden(id)).toSorted((a, b) => far(a) - far(b))[0] ?? null;
  }

  /** Where a comrade kneels by a fallen fighter, facing them, near enough to lay hands on them and yet in nobody's way, theirs neither if they get up; on the side away from the viewer if there is room. */
  private besideFallen(fallenId: string, { spot }: Lying, comrade: string, now: number): Standing {
    const kneeling = this.field.rooms(comrade, KNEELS, "hands");
    const steps = Array.from({ length: Math.round((BESIDE.furthest - BESIDE.nearest) / BESIDE.step) + 1 }, (_, step) => BESIDE.nearest + step * BESIDE.step);
    const sides = [1, -1].toSorted((one, other) => besideOf(spot, { x: other, out: 0, turn: 0 }).z - besideOf(spot, { x: one, out: 0, turn: 0 }).z);
    const places = sides.flatMap((side) => steps.flatMap((across) => BESIDE.along.map((out) => {
      const place = besideOf(spot, { x: side * across, out, turn: 0 });
      return { ...place, turn: turnToward(place, besideOf(spot, { x: 0, out, turn: 0 })) };
    })));
    return firstFree(places, kneeling, [this.fallen.bodyOf(fallenId), ...this.field.takenBut([comrade], now)])?.place ?? spot;
  }

  /** Where a comrade who kneels there lays down what they hold: as near to them as can be, clear of them and of all this, on its way to the ground too. */
  private besideTheir(comrade: string, there: Standing, taken: readonly Room[]): Standing {
    const themselves = roomThere(this.field.rooms(comrade, KNEELS), there);
    return freest(LAYS_DOWN.map((way) => {
      const { place, free } = laidBeside(there, [there.turn + way], this.field.laid(comrade), [themselves, ...taken]);
      const onItsWay = this.onItsWay(comrade, kneels(there, place)[0]);
      return { place, free: Math.min(free, ...taken.map((room) => between(onItsWay, room))) };
    })).place;
  }

  /** The room that takes which somebody holds, as they lay it down. */
  private onItsWay(id: string, down: Act): Room {
    return Array.from({ length: Math.floor(down.lasts / LAID_AT) + 1 }, (_, look) => down.at(look * LAID_AT)).flatMap((stance) => this.field.laid.onItsWay(id, stance));
  }
}
