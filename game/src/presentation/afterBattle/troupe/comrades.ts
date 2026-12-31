import type { Fate } from "../../../application/view/viewModel";
import type { Room } from "../../battle/room/room";
import { between } from "../../battle/room/room";
import { emptyHanded, laidBeside, takesUp } from "../../camp/onFoot/layingDown";
import type { Act } from "../../camp/onFoot/performer";
import { firstFree } from "../../camp/onFoot/placesRound";
import type { FreePlace } from "../../camp/onFoot/placesRound";
import { posesIn, roomThere, WALKS } from "../../camp/onFoot/rooms";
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
/** What is on its way to the ground, or up from there again, is looked at so often, in seconds. */
const LAID_AT = 0.1;
/** No more places to kneel are tried than this for one where what they hold has room beside them, each so far from those before, in metres. */
const PLACES_TRIED = 8;
const ELSEWHERE = 0.15;
/** Whoever stands within this of a place, in metres, is there, and needn't take a step to it. */
const THERE = 0.04;
/** A comrade already beside somebody else is as good as this much further off, in metres. */
const RATHER_NOT = 4;
/** And one who is only getting to their feet yet as if they were this much further off for each second that takes, in metres: so far another gets meanwhile. */
const MEANWHILE = 1.5;
/** How long the dead lie limp, and the living move, before their fate is put into words, and how long a comrade stays bowed over them, in seconds. */
const WORDLESS = { dead: 2.1, living: 0.75 } as const;
const BOWED = { dead: 2.6, living: 0.3 } as const;
const SOMEWHERE: Standing = { x: 0, z: 0, turn: 0 };
/** What somebody shows as they kneel down, and once they do. */
const KNEELS = kneels(SOMEWHERE).flatMap(posesIn);

/** When somebody begins to get to their feet, and when they stand there with all they hold in hand, by the field's time, in seconds. */
interface GettingUp {
  readonly from: number;
  readonly until: number;
}

/** Those who go to their fallen comrades, and what becomes of these while they are there. */
export class Comrades {
  private readonly field: Field;
  private readonly fallen: Fallen;
  /** Who is with which of the fallen. */
  private readonly beside = new Map<string, string>();
  /** The last time each of them got to their feet. */
  private readonly gettingUp = new Map<string, GettingUp>();

  constructor(field: Field, fallen: Fallen) {
    this.field = field;
    this.fallen = fallen;
  }

  /** The nearest one on their feet goes to a fallen fighter, who clings to life, and kneels; says when they are there. */
  attend(fallenId: string, now: number): number {
    const fallen = this.fallen.of(fallenId);
    if (!fallen || this.field.isFateKnown(fallenId)) return 0;
    this.field.performerOf(fallenId).instead(now, clings(fallen));
    const comrade = this.nearest(fallen.spot, now);
    if (!comrade) return 0;
    const performer = this.field.performerOf(comrade);
    const setsOff = this.onTheirFeet(comrade, now);
    const place = this.besideFallen(fallenId, fallen, comrade, setsOff);
    const footings = this.field.steps(comrade, performer.at(setsOff), place, PACE.worried, setsOff);
    this.beside.set(comrade, fallenId);
    const kneelsAt = endOf(footings, place);
    const [down, busy] = kneels(kneelsAt, this.besideTheir(comrade, kneelsAt, this.takenRound(fallenId, comrade, setsOff)).place);
    performer.from(setsOff, walks(footings), down, busy);
    return setsOff - now + walks(footings).lasts + down.lasts;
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
      this.gettingUp.set(comrade, { from: now + BOWED[kind], until: performer.instead(now, ...rises(performer.at(now), BOWED[kind])) });
      // One who lives gets up themselves; nobody walks away from the dead.
      if (kind === "living") this.goBack(comrade, now);
    }
    const over = isUpAfter(fate) && fallen.laid ? this.armAgain(fallenId, fallen.laid) : met;
    if (isUpAfter(fate)) this.gettingUp.set(fallenId, { from: now, until: over });
    return { wordless: WORDLESS[kind], lasts: over - now };
  }

  /** Nobody is beside anybody any more. */
  leave(): void {
    this.beside.clear();
    this.gettingUp.clear();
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

  /** When somebody stands with all they hold in hand and may go elsewhere: now, or once they have got to their feet, which they do at once if they still bow over anybody. Nobody is called away in the middle of it: what lies on the ground would be in their hand at once, and their arms still stretched out over the fallen. */
  private onTheirFeet(id: string, now: number): number {
    const { from = Infinity, until = now } = this.gettingUp.get(id) ?? {};
    if (now >= from) return Math.max(now, until);
    const performer = this.field.performerOf(id);
    const there = performer.at(now);
    return there.putDown ? performer.instead(now, ...rises(there, 0)) : now;
  }

  private nearest(place: GroundPoint, now: number): string | null {
    const isUpIn = (id: string) => Math.max(0, (this.gettingUp.get(id)?.until ?? now) - now);
    const far = (id: string) => this.field.far(id, place, now) + (this.beside.has(id) ? RATHER_NOT : 0) + MEANWHILE * isUpIn(id);
    return this.field.able.toSorted((a, b) => far(a) - far(b))[0] ?? null;
  }

  /** Where a comrade kneels by a fallen fighter, facing them, near enough to lay hands on them and yet in nobody's way, theirs neither if they get up, with room for what they lay down; on the side away from the viewer if there is any. */
  private besideFallen(fallenId: string, { spot }: Lying, comrade: string, now: number): Standing {
    const kneeling = this.field.rooms(comrade, KNEELS, "hands");
    const steps = Array.from({ length: Math.round((BESIDE.furthest - BESIDE.nearest) / BESIDE.step) + 1 }, (_, step) => BESIDE.nearest + step * BESIDE.step);
    const sides = [1, -1].toSorted((one, other) => besideOf(spot, { x: other, out: 0, turn: 0 }).z - besideOf(spot, { x: one, out: 0, turn: 0 }).z);
    const places = sides.flatMap((side) => steps.flatMap((across) => BESIDE.along.map((out) => {
      const place = besideOf(spot, { x: side * across, out, turn: 0 });
      return { ...place, turn: turnToward(place, besideOf(spot, { x: 0, out, turn: 0 })) };
    })));
    const taken = this.takenRound(fallenId, comrade, now);
    let [best, left]: [{ readonly place: Standing; readonly touches: number } | null, readonly Standing[]] = [null, places];
    for (let tried = 0; tried < PLACES_TRIED && best?.touches !== 0; tried += 1) {
      const found = firstFree(left, kneeling, taken);
      if (!found) break;
      const { place } = found;
      // They come there and leave with all they hold in hand.
      const armed = roomThere(this.field.rooms(comrade, WALKS), place);
      const touches = inAll([found.free, this.besideTheir(comrade, place, taken).free, ...taken.map((room) => between(armed, room))]);
      if (!best || touches < best.touches) best = { place, touches };
      left = left.filter((other) => apart(other, place) >= ELSEWHERE);
    }
    return best?.place ?? spot;
  }

  /** What takes room round a comrade who kneels by a fallen fighter: whatever these may do yet, and everybody else. */
  private takenRound(fallenId: string, comrade: string, now: number): readonly Room[] {
    return [this.fallen.bodyOf(fallenId), ...this.field.takenBut([comrade], now)];
  }

  /** Where a comrade who kneels there lays down what they hold: as near to them as can be, clear of them and of all this, on its way to the ground and up again too. */
  private besideTheir(comrade: string, there: Standing, taken: readonly Room[]): FreePlace {
    const themselves = roomThere(this.field.rooms(comrade, KNEELS), there);
    return freest(LAYS_DOWN.map((way) => {
      const { place, free } = laidBeside(there, [there.turn + way], this.field.laid(comrade), [themselves, ...taken]);
      const onItsWay = this.onItsWay(comrade, kneels(there, place));
      return { place, free: Math.min(free, ...taken.map((room) => between(onItsWay, room))) };
    }));
  }

  /** The room that takes which somebody holds, as they lay it down and as they take it up again, whether soon or after a while. */
  private onItsWay(id: string, [down, busy]: readonly [down: Act, busy: Act]): Room {
    const up = [0, busy.lasts].flatMap((since) => rises(busy.at(since), 0));
    return [down, ...up].flatMap(({ lasts, at }) => Array.from({ length: Math.floor(lasts / LAID_AT) + 1 }, (_, look) => at(look * LAID_AT))).filter(({ putDown }) => putDown && putDown.share < 1).flatMap((stance) => this.field.laid.onItsWay(id, stance));
  }
}

/** How deep somebody is in things altogether, in metres, by how much each leaves them free. */
const inAll = (free: readonly number[]): number => free.reduce((deep, each) => deep + Math.max(0, -each), 0);
