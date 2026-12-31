import type { Goods } from "../../loot/goods";
import { besideOf } from "../../road/ground";
import type { Goings } from "../goings";
import { Performer } from "../performer";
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
  readonly id: string;
  readonly lies: Lies | null;
  readonly over: number | null;
}

interface Needs {
  readonly goings: Goings;
  readonly goods: Goods;
  /** Where somebody is to set down what they were given; null where they have no place for it. */
  readonly keepsAt: (id: string) => Lies | null;
  readonly hasReady: (id: string, moves: readonly string[]) => boolean;
  readonly isWithThem: (id: string) => boolean;
}

/** Whoever the band gave what they had asked for carries it to where they keep such things, sets it down there, and goes back to what they do. Without a place for it they stand with it in their own. */
export class Stowing {
  private readonly needs: Needs;
  private stower: Stower | null = null;
  /** When whoever waits with it looks again whether they can get there. */
  private looksAt = 0;

  constructor(needs: Needs) {
    this.needs = needs;
  }

  /** Has them go on with it. */
  pass(): void {
    const { goings, goods, keepsAt, hasReady, isWithThem } = this.needs;
    const { stower } = this;
    if (stower && stower.over !== null) {
      if (goods.now >= stower.over) this.goesBack(stower.id);
      return;
    }
    const id = goods.keeper;
    if (id === null || !isWithThem(id)) {
      this.stower = null;
      return;
    }
    const lies = keepsAt(id);
    // Its place may go elsewhere meanwhile, as what it is beside is built on.
    const isBound = lies !== null && stower?.id === id && stower.lies !== null && isSame(stower.lies, lies);
    if (isBound && goings.isInPlace(id) && hasReady(id, SETS_DOWN)) this.setsItDown(id, lies);
    if (isBound || goods.now < this.looksAt) return;
    this.looksAt = goods.now + LOOKS;
    if (!lies || !this.goesThere(id, lies)) this.waits(id);
  }

  /** It is where it belongs at once, and so is whoever brought it there. */
  end(): void {
    if (this.stower) this.needs.goings.putInPlace(this.stower.id);
    this.stower = null;
    this.looksAt = 0;
  }

  /** Sends somebody there with it; false where they can't get there now. */
  private goesThere(id: string, lies: Lies): boolean {
    const { goings, hasReady } = this.needs;
    const stands = hasReady(id, SETS_DOWN) ? goings.firstClearFor(id, beforeIt(lies), POSES_OF_SETTING_DOWN) : "not yet";
    if (stands === "not yet") return true;
    if (!stands) return false;
    goings.send(id, { ...stands, doing: "stand", goes: LADEN });
    this.stower = { id, lies, over: null };
    return true;
  }

  /** Sends somebody to stand with it as near to their own place as they have room, unless they do so already. */
  private waits(id: string): void {
    const { goings } = this.needs;
    const own = goings.ownPlaceOf(id);
    if (!own || (this.stower?.id === id && this.stower.lies === null)) return;
    const near = Array.from({ length: OWN_PLACE.steps }, (_, step) => OWN_PLACE.ways.map((way) => ({ ...besideOf({ ...own, turn: own.turn + way }, { x: 0, out: step * OWN_PLACE.step, turn: 0 }), turn: own.turn }))).flat();
    const place = own.high === undefined && !own.up ? goings.firstClearFor(id, near, [LADEN.stands]) : null;
    if (place === "not yet") return;
    goings.send(id, place && { ...place, doing: "stand", goes: LADEN });
    this.stower = { id, lies: null, over: null };
  }

  private setsItDown(id: string, lies: Lies): void {
    const { goings, goods } = this.needs;
    const { now } = goods;
    const { x, z, turn } = goings.stanceOf(id) ?? lies;
    const stands = { x, z, turn };
    const act = setsDown(stands, lies);
    const performer = new Performer(standing(stands, LADEN.stands), now);
    const over = performer.thereafter(now, act, stays(standing(stands), HANDS_COME_DOWN));
    goings.lend(id, () => performer.at(goods.now));
    goods.putAway(id, now + act.letsGo, over);
    this.stower = { id, lies, over };
  }

  private goesBack(id: string): void {
    const { goings } = this.needs;
    goings.giveBack(id, true);
    goings.send(id, null);
    this.stower = null;
  }
}

const isSame = (one: Lies, other: Lies): boolean => one.x === other.x && one.z === other.z && one.turn === other.turn;
