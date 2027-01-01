import type { Goods } from "../../loot/goods";
import type { Held } from "../../loot/loot";
import { besideOf } from "../../road/ground";
import type { Goings } from "../goings";
import { Performer } from "../performer";
import type { Gait } from "../rooms";
import { LADEN } from "../rooms";
import { HANDS_COME_DOWN, standing, stays } from "../walking";
import type { Lies } from "./settingDownThere";
import { beforeIt, POSES_OF_SETTING_DOWN, SETS_DOWN, setsDown } from "./settingDownThere";

/** Whoever can't get to where it belongs looks again so often whether they can by now, in seconds. */
const LOOKS = 0.5;
/** They wait for that in their own place, or this near to it, in metres, where they have no room there for what they have in their arms. */
const OWN_PLACE = { step: 0.4, steps: 8, ways: [0, 45, -45, 90, -90, 135, -135, 180] } as const;

/** Whoever has something to put away: where they are on their way to with it, or null while they wait with it, and until when they are at setting it down, once they are. */
interface Stower {
  readonly lies: Lies | null;
  readonly over: number | null;
}

interface Needs {
  readonly goings: Goings;
  readonly goods: Goods;
  /** Where the things of somebody, or what something is built with, are to be set down; null where there is no place for it. */
  readonly keepsAt: (whose: string) => Lies | null;
  readonly hasReady: (id: string, moves: readonly string[]) => boolean;
  readonly isWithThem: (id: string) => boolean;
}

/**
 * Whoever has something in their arms that isn't sold carries it to where it belongs and sets it down there: whoever the band
 * gave what they had asked for, to where they keep such things, and one of the band, to whoever wants to build with it.
 * Without a place for what is theirs they stand with it in their own.
 */
export class Stowing {
  private readonly needs: Needs;
  private stowers: ReadonlyMap<string, Stower> = new Map();
  /** When whoever waits with something looks again whether they can get there. */
  private looksAt = 0;

  constructor(needs: Needs) {
    this.needs = needs;
  }

  /** Has these go on with what they have; says who is done, and stands there with nothing more to do. */
  pass(held: readonly Held[]): readonly string[] {
    const { goings, goods, isWithThem } = this.needs;
    const done = [...this.stowers].filter(([, { over }]) => over !== null && goods.now >= over).map(([id]) => id);
    for (const id of done) goings.giveBack(id, true);
    const theirs = held.filter(({ id }) => isWithThem(id) && !done.includes(id));
    this.stowers = new Map([...this.stowers].filter(([id, { over }]) => !done.includes(id) && (over !== null || theirs.some((each) => each.id === id))));
    const waiting = theirs.filter(({ id }) => (this.stowers.get(id)?.over ?? null) === null);
    const gone = waiting.filter((each) => this.isBuiltAlready(each));
    for (const { id } of gone) goods.isRidOf(id);
    const unbound = waiting.filter((each) => !gone.includes(each) && !this.isBound(each));
    if (unbound.length > 0 && goods.now >= this.looksAt) {
      this.looksAt = goods.now + LOOKS;
      for (const each of unbound) this.call(each);
    }
    return [...done, ...gone.map(({ id }) => id)];
  }

  /** Has somebody set out with what they have, or wait with it while they can't get there; false as long as that isn't known. */
  call({ id, whose }: Held): boolean {
    const lies = this.needs.keepsAt(whose);
    const sent = lies ? this.goesThere(id, lies) : false;
    if (sent === false) this.waits(id);
    return sent !== "not yet";
  }

  /** All of it is where it belongs at once, and so is whoever brought it there. */
  end(): void {
    for (const id of this.stowers.keys()) this.needs.goings.putInPlace(id);
    this.stowers = new Map();
    this.looksAt = 0;
  }

  /** What one of the band brings somebody to build with has no place any more once that is being built. */
  private isBuiltAlready({ id, whose }: Held): boolean {
    return id !== whose && this.needs.keepsAt(whose) === null;
  }

  /** Whether somebody is on their way to where it belongs, and sets it down once they are there. Its place may go elsewhere meanwhile, as what it is beside is built on. */
  private isBound({ id, whose }: Held): boolean {
    const { goings, keepsAt, hasReady } = this.needs;
    const [lies, bound] = [keepsAt(whose), this.stowers.get(id)?.lies];
    if (!lies || !bound || !isSame(bound, lies)) return false;
    if (goings.isInPlace(id) && hasReady(id, SETS_DOWN)) this.setsItDown({ id, whose }, lies);
    return true;
  }

  /** Sends somebody there with it; false where they can't get there now. */
  private goesThere(id: string, lies: Lies): boolean | "not yet" {
    const { goings, hasReady } = this.needs;
    const stands = hasReady(id, SETS_DOWN) ? goings.firstClearFor(id, beforeIt(lies), POSES_OF_SETTING_DOWN) : "not yet";
    if (!stands || stands === "not yet") return stands ?? false;
    goings.send(id, { ...stands, doing: "stand", goes: this.gaitOf(id) });
    this.note(id, { lies, over: null });
    return true;
  }

  /** Sends somebody to stand with it as near to their own place as they have room, unless they do so already. */
  private waits(id: string): void {
    const { goings } = this.needs;
    const own = goings.ownPlaceOf(id);
    if (!own || this.stowers.get(id)?.lies === null) return;
    const near = Array.from({ length: OWN_PLACE.steps }, (_, step) => OWN_PLACE.ways.map((way) => ({ ...besideOf({ ...own, turn: own.turn + way }, { x: 0, out: step * OWN_PLACE.step, turn: 0 }), turn: own.turn }))).flat();
    const place = own.high === undefined && !own.up ? goings.firstClearFor(id, near, [LADEN.stands]) : null;
    if (place === "not yet") return;
    goings.send(id, place && { ...place, doing: "stand", goes: this.gaitOf(id) });
    this.note(id, { lies: null, over: null });
  }

  /** Whoever keeps it takes their time with it, and one of the band, who comes out of Hell with it, doesn't. */
  private gaitOf(id: string): Gait {
    const { goods } = this.needs;
    return id === goods.keeper ? LADEN : goods.gaitOf(id);
  }

  private setsItDown(held: Held, lies: Lies): void {
    const { goings, goods } = this.needs;
    const { now } = goods;
    const { x, z, turn } = goings.stanceOf(held.id) ?? lies;
    const stands = { x, z, turn };
    const act = setsDown(stands, lies);
    const performer = new Performer(standing(stands, LADEN.stands), now);
    const over = performer.thereafter(now, act, stays(standing(stands), HANDS_COME_DOWN));
    goings.lend(held.id, () => performer.at(goods.now));
    goods.putAway(held, now + act.letsGo, over);
    this.note(held.id, { lies, over });
  }

  private note(id: string, stower: Stower): void {
    this.stowers = new Map(this.stowers).set(id, stower);
  }
}

const isSame = (one: Lies, other: Lies): boolean => one.x === other.x && one.z === other.z && one.turn === other.turn;
