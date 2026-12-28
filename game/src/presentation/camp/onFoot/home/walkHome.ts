import type { RelicHome } from "../../../../application/view/viewModel";
import type { RoadPlan } from "../../road/roadPlan";
import { alongTheFence } from "../../road/cemetery";
import { POSES } from "../../road/poses";
import type { Goings } from "../goings";
import { STROLL } from "../rooms";
import { wayHome } from "../routes";
import { apart } from "../wayRound";
import { LookingOn, roundIt } from "./lookingOn";
import type { Sight } from "./lookingOn";
import { RelicOnItsWay } from "./relicOnItsWay";
import type { WindowFor } from "./relicWindow";

/** Those who come home from a battle on their own feet, whoever leads them first, the relic they bring, if any, and whether they have dead to bury. */
export interface Company {
  readonly walkers: readonly string[];
  readonly relic: RelicHome | null;
  readonly mourns: boolean;
}

/** What walking home needs of the camp. */
export interface WalkHomePaths {
  readonly plan: RoadPlan;
  readonly goings: Goings;
  /** Whether somebody has all of these moves at hand; those they lack are made ready. */
  readonly hasReady: (id: string, moves: readonly string[]) => boolean;
  windowOf(lootId: string): WindowFor;
  /** Whether somebody carries now, or is about to. */
  isBusy(id: string): boolean;
  /** Whether any of the dead still has to be buried. */
  isLayingToRest(): boolean;
}

/** Nobody is kept from coming home for longer than this, in seconds, by a window that isn't there yet. */
const PATIENCE = 8;
/** The nearest of those who see a relic set in are so far behind whoever does that, in metres. */
const BEHIND = 1.4;
/** Once it is over they stay for so long, in seconds. */
const LINGERS = 4;
/** Whoever goes with a relic goes no faster than it is carried: with so many rounds of steps a second. */
const IN_PROCESSION = 0.76;
/** What people do who see a relic set in, and who see somebody buried. */
const WATCHING = ["stand", "pray", "fold-arms", "stand"] as const;
const MOURNING = ["pray", "stand", "pray"] as const;

/** Those who have yet to come home, whom nobody sees meanwhile: for whom a place to go has still to be found, and for how long they have been kept waiting for that, in seconds. */
interface Gathering extends Company {
  readonly toPlace: readonly string[];
  readonly since: number;
}

/**
 * Those who come home from a battle on foot, all together. Where they bring a relic, whoever wanted it carries it to its
 * window and sets it in, and the others go there with them to see that. Where they have dead to bury, they go to the graves
 * instead, and the relic is set in all the same. Then everybody goes where they belong. It draws nothing.
 */
export class WalkHome {
  private readonly paths: WalkHomePaths;
  private readonly relic: RelicOnItsWay;
  private readonly lookingOn: LookingOn;
  private gathering: Gathering | null = null;
  /** The relic brought home, as long as whoever brings it has to do with it; null while there is none. */
  private brings: RelicHome | null = null;
  /** Whether those who look on do so at the graves, and for how long it has been over by now, in seconds. */
  private mourns = false;
  private over = 0;

  constructor(paths: WalkHomePaths) {
    this.paths = paths;
    this.relic = new RelicOnItsWay(paths);
    this.lookingOn = new LookingOn(paths.goings, (id) => paths.isBusy(id));
  }

  /** Who brings a relic home now, and which; null while nobody does. */
  get bringer(): RelicHome | null {
    return this.brings;
  }

  /** Whether any of them have yet to come home, whom nobody sees meanwhile. */
  get isGathering(): boolean {
    return this.gathering !== null;
  }

  /** The relic that has yet to come to stand in its window; null: all of them stand in theirs. */
  get relicOut(): string | null {
    return this.brings && (this.gathering || this.relic.isOut) ? this.brings.lootId : null;
  }

  /** Has them come home, all those before them being there at once. */
  begin(company: Company): void {
    const { walkers, relic, mourns } = company;
    if (!relic && !mourns) return this.comeIn(walkers);
    this.end();
    this.brings = relic;
    this.mourns = mourns;
    this.over = 0;
    this.gathering = { ...company, toPlace: walkers, since: 0 };
    for (const id of this.everybodyIn(company)) this.paths.goings.lend(id, () => null);
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    if (this.gathering) this.gather(this.gathering, seconds);
    if (this.gathering) return;
    if (this.brings) this.relic.pass(seconds, this.paths.windowOf(this.brings.lootId), this.mourns || this.lookingOn.areThere);
    if (!this.relic.isGoingOn) this.brings = null;
    this.seeThemOff(seconds);
  }

  /** Has all of it be over at once: everybody is where they belong, and the relic in its window. */
  end(): void {
    for (const id of this.gathering ? this.everybodyIn(this.gathering) : []) this.paths.goings.putInPlace(id);
    this.gathering = this.brings = null;
    this.lookingOn.end();
    this.relic.end();
  }

  /** Finds everybody a place to go, one in each picture, as that takes a while; then all of them come in. */
  private gather(gathering: Gathering, seconds: number): void {
    const { walkers, relic, toPlace, since } = gathering;
    const { goings } = this.paths;
    this.gathering = { ...gathering, since: since + seconds };
    if (!this.areReady(gathering)) return;
    if (relic && !this.relic.isGoingOn) {
      const window = this.paths.windowOf(relic.lootId);
      if (window === "not yet" && since < PATIENCE) return;
      if (window && window !== "not yet" && this.relic.bring(relic.bearerId, window) !== false) return;
      // There is nowhere to set it in: it is where it is kept, and whoever wanted it walks home like everybody else.
      this.gathering = { ...gathering, relic: null, walkers: this.everybodyIn(gathering) };
      this.brings = null;
      return;
    }
    const [next, ...others] = toPlace;
    const sight = this.sight();
    if (next !== undefined && sight) {
      if (this.lookingOn.call(next, sight, goings.passageFor(walkers))) this.gathering = { ...gathering, toPlace: others };
      return;
    }
    const everybody = this.everybodyIn(gathering);
    for (const id of everybody) goings.giveBack(id, true);
    this.gathering = null;
    this.comeIn(everybody);
  }

  /** Whether all of them have the moves at hand that say how much room they take, on their way and there. */
  private areReady({ walkers, relic }: Gathering): boolean {
    const movesOf = (id: string) => [STROLL.stands.clip, STROLL.walk, POSES[LookingOn.doingOf(id, { doings: this.doings })].clip];
    return [...(relic ? [this.paths.hasReady(relic.bearerId, RelicOnItsWay.moves)] : []), ...walkers.map((id) => this.paths.hasReady(id, movesOf(id)))].every(Boolean);
  }

  private get doings(): Sight["doings"] {
    return this.mourns ? MOURNING : WATCHING;
  }

  /** What those who come home go to see; null where there is nothing. */
  private sight(): Sight | null {
    if (this.mourns) return { places: alongTheFence, doings: this.doings };
    const { window, stands } = this.relic;
    return window && stands ? { places: roundIt(window, apart(window, stands) + BEHIND, this.paths.plan.road), doings: this.doings, rounds: IN_PROCESSION } : null;
  }

  /** Those who look on go where they belong once it has been over for a while. */
  private seeThemOff(seconds: number): void {
    if (!this.lookingOn.isAnybody) return;
    const isOver = this.lookingOn.areThere && !(this.mourns ? this.paths.isLayingToRest() : this.relic.isOut);
    this.over = isOver ? this.over + seconds : 0;
    if (this.over >= LINGERS) this.lookingOn.leave();
  }

  /** A relic comes first, with the others behind it. But those who go to the graves don't walk behind it: it comes after them, as they are quicker. */
  private everybodyIn({ walkers, relic }: Pick<Company, "walkers" | "relic">): readonly string[] {
    const bearer = relic ? [relic.bearerId] : [];
    return this.mourns ? [...walkers, ...bearer] : [...bearer, ...walkers];
  }

  private comeIn(ids: readonly string[]): void {
    const { goings, plan } = this.paths;
    goings.comeIn(ids, (nth) => wayHome(plan, nth));
  }
}
