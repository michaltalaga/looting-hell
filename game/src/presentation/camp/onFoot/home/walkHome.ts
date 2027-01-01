import type { RelicHome } from "../../../../application/view/viewModel";
import type { Goods } from "../../loot/goods";
import { movesOfThrowing } from "../../loot/handing";
import type { PoseLayer } from "../../road/poses";
import { POSES } from "../../road/poses";
import type { RoadPlan } from "../../road/roadPlan";
import type { Clock } from "../going/clock";
import type { Goings } from "../goings";
import type { Gait } from "../rooms";
import { LADEN, STROLL } from "../rooms";
import { wayHome } from "../routes";
import { apart } from "../wayRound";
import { AtTheGate } from "./gate/atTheGate";
import type { GateStop } from "./gate/gateStop";
import { LookingOn, MOURNING, WATCHING } from "./lookingOn";
import type { Sight } from "./lookingOn";
import { RelicOnItsWay } from "./relicOnItsWay";
import type { WindowFor } from "./relicWindow";
import { roundIt } from "./rows";
import { Selling } from "./selling";
import type { Buyers } from "./selling";
import type { Lies } from "./settingDownThere";
import { SETS_DOWN } from "./settingDownThere";
import { Stowing } from "./stowing";

/** Those who come home from a battle on their own feet, whoever leads them first, the relic they bring, if any, whether they have dead to bury, and what all of them stop for at the gate, one thing after another. */
export interface Company {
  readonly walkers: readonly string[];
  readonly relic: RelicHome | null;
  readonly mourns: boolean;
  readonly stops: readonly GateStop[];
}

/** What walking home needs of the camp. */
export interface WalkHomePaths {
  readonly plan: RoadPlan;
  readonly goings: Goings;
  /** What they have on them, and the time all of it goes by. */
  readonly goods: Goods;
  readonly clock: Clock;
  readonly buyers: Buyers;
  /** Whether somebody has all of these moves at hand; those they lack are made ready. */
  readonly hasReady: (id: string, moves: readonly string[]) => boolean;
  windowOf(lootId: string): WindowFor;
  /** Where somebody who lives in the camp puts away what they are given, or what something is built with is put down; null where there is no place for it. */
  keepsAt(whose: string): Lies | null;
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

/** Those who are on their way home: who, in the order they come in, whether nobody sees them yet, as a place to go has still to be found for each, and who has still to be told where to go next. */
interface UnderWay extends Company {
  readonly everybody: readonly string[];
  readonly isHidden: boolean;
  readonly toPlace: readonly string[];
}

/**
 * Those who come home from a battle on foot, all together. They stop at the gate for whoever waits for them there; then
 * everybody goes on by themselves: whoever has something to sell sells it, whoever was given something puts it away, whoever brings something to build with takes it to where that is to be built, whoever wanted a relic they won carries it to its
 * window and sets it in, and the others go there to see that, or to the graves where they have dead to bury. Then everybody
 * goes where they belong. It draws nothing.
 */
export class WalkHome {
  private readonly paths: WalkHomePaths;
  private readonly relic: RelicOnItsWay;
  private readonly gate: AtTheGate;
  private readonly selling: Selling;
  private readonly stowing: Stowing;
  private readonly lookingOn: LookingOn;
  private underWay: UnderWay | null = null;
  /** The relic brought home, as long as whoever brings it has to do with it, and whether they have set out for its window; null while there is none. */
  private brings: (RelicHome & { readonly hasSetOut: boolean }) | null = null;
  /** For how long somebody has been kept waiting for a window, and for how long what is looked on at has been over by now, in seconds. */
  private waited = 0;
  private over = 0;

  constructor(paths: WalkHomePaths) {
    const { goings, goods, clock, plan, buyers } = paths;
    const isWithThem = (id: string) => goings.ownPlaceOf(id) !== null && !paths.isBusy(id);
    this.paths = paths;
    this.relic = new RelicOnItsWay(paths);
    this.gate = new AtTheGate({ goings, clock, gaitOf: (id) => this.gaitOf(id), isWithThem });
    this.selling = new Selling({ goings, goods, buyers, from: plan.gate, isWithThem });
    this.stowing = new Stowing({ goings, goods, keepsAt: (whose) => paths.keepsAt(whose), hasReady: paths.hasReady, isWithThem });
    this.lookingOn = new LookingOn(goings, (id) => paths.isBusy(id));
  }

  /** Who brings a relic home now, and which; null while nobody does. */
  get bringer(): RelicHome | null {
    return this.brings;
  }

  /** Whether they have yet to come home: nobody sees them meanwhile. */
  get isExpected(): boolean {
    return this.underWay?.isHidden === true;
  }

  /** Whether they have yet to come home, or are still at the gate, where others would have to come by. */
  get isAtTheGate(): boolean {
    return this.isExpected || this.isMet;
  }

  /** Whether somebody waits for them at the gate, or they stand round there for that. */
  get isMet(): boolean {
    return this.gate.isGoingOn;
  }

  /** What somebody does besides as they come up to the gate or stand there, laid over however they are; null for nothing. */
  doneBesides(id: string): PoseLayer | null {
    return this.gate.doneBesides(id);
  }

  /** The relic that has yet to come to stand in its window; null: all of them stand in theirs. */
  get relicOut(): string | null {
    return this.brings && (!this.brings.hasSetOut || this.relic.isOut) ? this.brings.lootId : null;
  }

  /** Has them come home, all those before them being there at once. */
  begin(company: Company): void {
    const { walkers, relic, mourns, stops } = company;
    if (!relic && !mourns && stops.length === 0 && !walkers.some((id) => this.paths.goods.loadOf(id))) return this.comeIn(walkers);
    this.end();
    this.brings = relic && { ...relic, hasSetOut: false };
    this.waited = this.over = 0;
    const bearer = relic ? [relic.bearerId] : [];
    // A relic comes first, with the others behind it. But those who go to the graves don't walk behind it: it comes after them, as they are quicker.
    const inOrder = mourns ? [...walkers, ...bearer] : [...bearer, ...walkers];
    // Whoever is to step up to somebody at the gate goes ahead of all: they would have to come through the others there.
    const everybody = [...new Set([...stops.flatMap(({ caller }) => caller?.id ?? []), ...inOrder])];
    this.underWay = { ...company, everybody, isHidden: true, toPlace: stops.length > 0 ? [] : [...bearer, ...walkers] };
    for (const id of everybody) this.paths.goings.lend(id, () => null);
    this.gate.begin(stops, everybody);
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    this.paths.clock.pass(seconds);
    this.paths.goods.pass();
    if (this.underWay?.isHidden) this.gather(this.underWay, seconds);
    if (this.underWay?.isHidden) return;
    this.goOnFromTheGate();
    this.placeNext(seconds);
    this.haveMoreToPlace(this.selling.pass());
    this.putAway();
    if (this.brings) this.relic.pass(seconds, this.paths.windowOf(this.brings.lootId), this.underWay?.mourns === true || this.areLookingOn);
    if (this.brings?.hasSetOut && !this.relic.isGoingOn) this.brings = null;
    this.seeThemOff(seconds);
  }

  /** Has all of it be over at once: everybody is where they belong, what they had is sold, and the relic in its window. */
  end(): void {
    for (const id of this.underWay?.everybody ?? []) this.paths.goings.putInPlace(id);
    this.underWay = this.brings = null;
    this.gate.end();
    this.selling.end();
    this.stowing.end();
    this.lookingOn.end();
    this.relic.end();
  }

  /** Finds everybody a place to go, one in each picture, as that takes a while; then all of them come in. */
  private gather(underWay: UnderWay, seconds: number): void {
    if (!this.areReady(underWay)) return;
    if (this.gate.isGoingOn) {
      if (!this.gate.areSent()) return;
    } else if (this.placeNext(seconds)) return;
    for (const id of underWay.everybody) this.paths.goings.giveBack(id, true);
    this.underWay = { ...underWay, toPlace: [], isHidden: false };
    this.comeIn(this.gate.isGoingOn ? this.gate.inOrder(this.paths.plan.throat) : underWay.everybody);
  }

  /** Whether all of them have the moves at hand that say how much room they take, on their way and there. */
  private areReady({ everybody, relic, stops, mourns }: UnderWay): boolean {
    const doings = mourns ? MOURNING : WATCHING;
    const movesOf = (id: string) => (id === relic?.bearerId ? RelicOnItsWay.moves : [STROLL.stands.clip, STROLL.walk, POSES[LookingOn.doingOf(id, { doings })].clip]);
    const atTheGate = (id: string) => stops.flatMap((stop) => stop.movesOf(id));
    const hosts = stops.flatMap((stop) => stop.hosts.map(({ id }) => id));
    return [...everybody.map((id) => this.paths.hasReady(id, [...movesOf(id), ...atTheGate(id), ...this.movesForGoods(id)])), ...hosts.map((id) => this.paths.hasReady(id, atTheGate(id)))].every(Boolean);
  }

  private movesForGoods(id: string): readonly string[] {
    const { goods } = this.paths;
    const { stands, walk } = this.gaitOf(id);
    const load = goods.loadOf(id);
    return [stands.clip, walk, ...(load ? movesOfThrowing(load) : []), ...(goods.toPutAway.some((held) => held.id === id) ? SETS_DOWN : [])];
  }

  private gaitOf(id: string): Gait {
    return this.brings?.bearerId === id ? LADEN : this.paths.goods.gaitOf(id);
  }

  /** Once nothing keeps them at the gate any more, everybody is to be told where to go. */
  private goOnFromTheGate(): void {
    const { underWay } = this;
    const wasGoingOn = this.gate.isGoingOn;
    this.gate.pass();
    if (underWay && wasGoingOn && !this.gate.isGoingOn) this.haveMoreToPlace([...(underWay.relic ? [underWay.relic.bearerId] : []), ...underWay.walkers]);
  }

  /** Has everybody go on with what isn't sold, but for those who have still to be told where to go. Whoever has done with it goes back to what they do, or on, if they have come home. */
  private putAway(): void {
    const { goings, goods } = this.paths;
    const { walkers = [], toPlace = [] } = this.underWay ?? {};
    const isToBeTold = (id: string) => walkers.includes(id) && (this.gate.isGoingOn || toPlace.includes(id));
    const done = this.stowing.pass(goods.toPutAway.filter(({ id }) => !isToBeTold(id)));
    for (const id of done) if (!walkers.includes(id)) goings.send(id, null);
    this.haveMoreToPlace(done.filter((id) => walkers.includes(id)));
  }

  private haveMoreToPlace(ids: readonly string[]): void {
    if (this.underWay && ids.length > 0) this.underWay = { ...this.underWay, toPlace: [...this.underWay.toPlace, ...ids] };
  }

  /** Tells the next one where to go from here, if that is known by now; false once nobody is left to tell. */
  private placeNext(seconds: number): boolean {
    const [next, ...others] = this.underWay?.toPlace ?? [];
    if (!this.underWay || next === undefined) return false;
    const isTold = next === this.brings?.bearerId ? this.setsOutWithRelic(this.brings, seconds) : this.goesOn(next, this.underWay);
    if (isTold) this.underWay = { ...this.underWay, toPlace: others };
    return true;
  }

  /** Has whoever brings the relic set out for its window; false while it isn't known whether they can. */
  private setsOutWithRelic(brings: RelicHome, seconds: number): boolean {
    const window = this.paths.windowOf(brings.lootId);
    this.waited += seconds;
    if (window === "not yet" && this.waited < PATIENCE) return false;
    const sent = window && window !== "not yet" ? this.relic.bring(brings.bearerId, window) : false;
    if (sent === "not yet") return false;
    // Where there is nowhere to set it in, it is where it is kept, and whoever wanted it walks home like everybody else.
    this.brings = sent ? { ...brings, hasSetOut: true } : null;
    if (!sent) this.paths.goings.send(brings.bearerId, null);
    return true;
  }

  /** Has somebody go on to whatever they have to do first: bring what is built with, sell what they have, look on, or go where they belong. False while it isn't known yet where there is room for them. */
  private goesOn(id: string, { walkers, mourns }: UnderWay): boolean {
    const { goings, goods } = this.paths;
    const held = goods.toPutAway.find((each) => each.id === id);
    if (held) return this.stowing.call(held);
    const passage = goings.passageFor(walkers);
    const sells = this.selling.call(id, passage);
    if (sells !== false) return sells === true;
    if (goods.loadOf(id)) goods.forget(id);
    const sight = this.sight(mourns);
    if (sight) return this.lookingOn.call(id, sight, passage);
    goings.send(id, null);
    return true;
  }

  /** What those who come home go to see; null where there is nothing, or nothing any more. */
  private sight(mourns: boolean): Sight | null {
    if (mourns) return this.underWay?.isHidden || this.paths.isLayingToRest() ? { places: (apart) => this.paths.plan.graveyard.lookingIn(apart), doings: MOURNING } : null;
    const { window, stands } = this.relic;
    return window && stands ? { places: roundIt(window, apart(window, stands) + BEHIND, this.paths.plan.road), doings: WATCHING, rounds: IN_PROCESSION } : null;
  }

  /** Whether all who are to see the relic set in are there. */
  private get areLookingOn(): boolean {
    return this.underWay?.toPlace.length === 0 && !this.selling.isAnybody && this.lookingOn.areThere;
  }

  /** Those who look on go where they belong once it has been over for a while. */
  private seeThemOff(seconds: number): void {
    if (!this.lookingOn.isAnybody) return;
    const isOver = this.lookingOn.areThere && !(this.underWay?.mourns ? this.paths.isLayingToRest() : this.relic.isOut);
    this.over = isOver ? this.over + seconds : 0;
    if (this.over >= LINGERS) this.lookingOn.leave();
  }

  private comeIn(ids: readonly string[]): void {
    const { goings, plan } = this.paths;
    goings.comeIn(ids, (nth) => wayHome(plan, nth));
  }
}
