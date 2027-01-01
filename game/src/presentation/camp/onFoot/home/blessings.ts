import type { Room } from "../../../battle/room/room";
import type { Standing } from "../../road/ground";
import { besideOf, turnToward } from "../../road/ground";
import { POSES } from "../../road/poses";
import type { Goings } from "../goings";
import type { GraveWays } from "../graveWays";
import { digRoom } from "../inTheWay";
import { placesOutFrom } from "../placesRound";
import type { SettingDown } from "../settingDown/settingDown";
import { apart } from "../wayRound";
import type { Comers } from "./comers";

/** Has the priest say something over one of the dead, as they begin to bless them. `before`: how many they have blessed before at the same funeral. */
export type Eulogize = (priest: string, dead: string, before: number) => void;

/** What blessing the dead needs of the camp. */
interface Needs {
  readonly goings: Goings;
  readonly ways: GraveWays;
  readonly comers: Pick<Comers, "isBusy">;
  readonly priest: () => string | null;
  readonly eulogize: Eulogize;
  /** All the room whoever digs may take at a grave, by its number. */
  readonly roomToDig: (grave: number) => Room | "not yet";
}

/** Somebody who is being buried, the number of their grave, and whether those who carried them have left it. */
interface Buried {
  readonly id: string;
  readonly grave: number;
  readonly isLaid: boolean;
}

/** What the priest does, and at which grave. */
interface Task {
  readonly grave: number;
  readonly does: "waits" | "blesses";
}
/** The same with where they do it; null for where they belong. */
interface Doing extends Task {
  readonly at: Standing | null;
}

/** Where the priest stands beside a grave to bless it, but no nearer to the middle of a stretcher held there than so many metres, and how long that takes, in seconds. */
const BLESSING = { at: { x: 0.95, out: 0.1, turn: -90 }, clear: 0.74, takes: 6.6 } as const;
/** They wait for the stretcher no further from there than this many steps of `placesOutFrom`, about 5 m, and bless whoever is on it from where they wait where that is no further from the grave than this, in metres. */
const WAITS_WITHIN = 60;
const BLESSES_FROM = 3;

/**
 * What the priest does while the dead are brought: goes to the grave of the first of them ahead of the stretcher, waits near
 * it out of everybody's way, blesses the dead from there as soon as the stretcher stands by the grave, and goes straight on
 * to the grave of the next. Only once those who carried the last of them leave do they go back to where they belong. Where
 * the nearest room to wait is too far off, or there is none, they step up to the grave once the stretcher is there.
 */
export class Blessings {
  private readonly needs: Needs;
  private buried: readonly Buried[] = [];
  /** The graves with a stretcher held by them, and how it is set down there, by their numbers. */
  private readonly come = new Map<number, SettingDown>();
  /** For how long the dead have been blessed, in seconds, by the numbers of their graves. */
  private readonly blessed = new Map<number, number>();
  /** How many of the dead have been blessed since there was last nobody to bury. */
  private inAll = 0;
  private task: Doing | null = null;
  /** Whether the priest may stand in somebody's way who wasn't expected before. */
  private isInDoubt = false;

  constructor(needs: Needs) {
    this.needs = needs;
  }

  /** These are being buried now, in the order they come. */
  see(buried: readonly Buried[]): void {
    this.buried = buried;
    for (const known of [this.come, this.blessed]) for (const grave of known.keys()) if (!buried.some((one) => one.grave === grave)) known.delete(grave);
    if (buried.length === 0) this.inAll = 0;
  }

  moreAreBrought(): void {
    this.isInDoubt = true;
  }

  /** The stretcher is where it stays at this grave. */
  haveCome(grave: number, setDown: SettingDown): void {
    this.come.set(grave, setDown);
  }

  /** Whether whoever lies in this grave, or is held over it, has been blessed; nobody waits for that where there is no priest. */
  isBlessed(grave: number): boolean {
    return this.priest === null || this.sinceBegun(grave) >= BLESSING.takes;
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    const { priest } = this;
    if (priest === null) return;
    this.blessOn(priest, seconds);
    this.sendOn(priest);
  }

  /** The dead are blessed for so many seconds more, once the priest is there. */
  private blessOn(priest: string, seconds: number): void {
    const { task, needs: { goings, eulogize } } = this;
    const buried = this.buried.find(({ grave }) => grave === task?.grave);
    if (!buried || task?.does !== "blesses" || !goings.isInPlace(priest)) return;
    if (!this.blessed.has(buried.grave)) {
      eulogize(priest, buried.id, this.inAll);
      this.inAll += 1;
    }
    this.blessed.set(buried.grave, this.sinceBegun(buried.grave) + seconds);
  }

  /** For how long they have been blessed. */
  private sinceBegun(grave: number): number {
    return this.blessed.get(grave) ?? 0;
  }

  /** Sends the priest to what there is to do for them now, once for each: every call has them set off anew. */
  private sendOn(priest: string): void {
    const { task, needs: { goings } } = this;
    const next = this.next;
    const isSame = next?.grave === task?.grave && next?.does === task?.does;
    if (isSame && !(this.isInDoubt && next?.does === "waits")) return;
    const at = next && this.placeFor(next, priest);
    if (at === "not yet") return;
    this.task = next && { ...next, at };
    this.isInDoubt = false;
    goings.send(priest, at && { ...at, doing: next?.does === "blesses" ? "bless" : "stand" });
  }

  /** Has all of it be over at once. */
  end(): void {
    const { priest, needs: { goings } } = this;
    if (priest !== null) goings.putInPlace(priest);
    this.see([]);
    this.task = null;
  }

  /** Who blesses the dead; null where there is nobody, or they carry somebody themselves. */
  private get priest(): string | null {
    const id = this.needs.priest();
    return id === null || this.needs.comers.isBusy(id) ? null : id;
  }

  /** Whoever is there already is blessed first; with nobody left to bless, the priest stays by the last of them until those who carried them leave. */
  private get next(): Task | null {
    const toBless = this.buried.filter(({ grave, isLaid }) => !isLaid && !this.isBlessed(grave));
    const there = toBless.find(({ grave }) => this.come.has(grave));
    if (there) return { grave: there.grave, does: "blesses" };
    const [next] = toBless;
    if (next) return { grave: next.grave, does: "waits" };
    return this.buried.some(({ isLaid }) => !isLaid) ? this.task : null;
  }

  /** Where the priest does this: they bless whoever is there from where they have waited for them, unless that is too far off. */
  private placeFor({ grave, does }: Task, priest: string): Standing | "not yet" | null {
    const { task } = this;
    const waits = task?.does === "waits" && task.grave === grave && !this.isInDoubt ? task.at : this.waitingBy(grave, priest);
    if (does === "waits" || waits === "not yet") return waits;
    return waits && apart(waits, this.needs.ways.graveOf(grave)) <= BLESSES_FROM ? waits : this.besideGrave(grave);
  }

  /** Right beside the grave, clear of the stretcher as it is held there. */
  private besideGrave(grave: number): Standing {
    const { beside = 0, over = 0 } = this.come.get(grave) ?? {};
    return besideOf(this.needs.ways.graveOf(grave), { ...BLESSING.at, x: Math.max(BLESSING.at.x, beside - over + BLESSING.clear) });
  }

  /** As near to there as they are in the way neither of whoever is still to be carried to a grave, nor of whoever digs, nor in a grave that is still to be dug; null where there is no such place. */
  private waitingBy(grave: number, priest: string): Standing | "not yet" | null {
    const kept: Room[] = [];
    for (const { grave: other, isLaid } of this.buried) {
      const digs = this.needs.roomToDig(other);
      if (digs === "not yet") return digs;
      kept.push(digRoom(this.needs.ways.graveOf(other)), digs, ...(isLaid ? [] : [this.needs.ways.sweptInto(other)]));
    }
    const places = placesOutFrom(this.besideGrave(grave), WAITS_WITHIN).map((place) => ({ ...place, turn: turnToward(place, this.needs.ways.graveOf(grave)) }));
    return this.needs.goings.firstClearFor(priest, places, [POSES.stand, POSES.bless], kept);
  }
}
