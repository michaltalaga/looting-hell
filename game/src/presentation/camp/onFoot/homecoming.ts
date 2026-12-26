import type { Room } from "../../battle/room/room";
import { graveOf } from "../road/cemetery";
import type { GraveWork } from "../road/graveWork";
import { isCovered, UNTOUCHED } from "../road/graveWork";
import type { Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import type { Pose } from "../road/poses";
import type { RoadPlan } from "../road/roadPlan";
import type { Bearers, Gone, Litter, Route, Steps } from "./carrying";
import { APART, Carrying, liesIn, movesOf } from "./carrying";
import type { Goings } from "./goings";
import { Gravedigging } from "./gravedigging";
import type { Stance } from "./performer";
import { BY_STRETCHER, startOf, wayToBed, wayToGrave } from "./routes";
import type { Takes, Track } from "./takingTurns";
import { LOOKS, takesAlong, willMeet } from "./takingTurns";
import type { Obstacle } from "./wayRound";
import { apart } from "./wayRound";

/** Somebody who fell in battle and is brought home: to their grave, by its number, or to where their bed would be. */
export type Brought =
  | { readonly id: string; readonly grave: number }
  | { readonly id: string; readonly bed: Standing };

/** Whoever sees to the dead, and whoever looks after the wounded, by their ids; null where there is nobody. */
export interface Helpers {
  readonly priest: string | null;
  readonly gravedigger: string | null;
  readonly carer: string | null;
}

/** Those who can carry, by their ids: some come out of the gate of Hell with whoever they carry, others are about the camp and walk up there first. */
export interface Hands {
  readonly atGate: readonly string[];
  readonly inCamp: readonly string[];
}

/** What bringing somebody home needs of the camp. */
export interface HomecomingPaths {
  readonly plan: RoadPlan;
  readonly goings: Goings;
  /** How somebody walks with the moves of a bearer; null while they haven't all of them at hand, and for one who has no such moves. */
  stepsOf(id: string, bearer: keyof Bearers<unknown>): Steps | null;
  /** Whether somebody has all of these moves at hand; those they lack are made ready. */
  hasReady(id: string, moves: readonly string[]): boolean;
  /** What this one of the band has to go round. */
  inTheWayOf(id: string): readonly Obstacle[];
  /** Whoever helps with those brought home here. */
  helpers(): Helpers;
}

/** So many are carried at once, at most. */
export const AT_ONCE = 4;
/** Those who are carried come out of the gate of Hell this far behind each other, and wait as far behind each other before the cemetery, in metres. */
const BEHIND = APART + 3.4;
/** Where the priest stands beside a grave to bless it, and how long that takes, in seconds. */
const BLESSING = { at: { x: 1.0, out: -0.1, turn: -90 }, takes: 6.6 } as const;
/** Whoever looks after the wounded stands here while others are carried to their beds, from where they kneel: at the head of the beds, on the side where there is none. */
const OFF_THE_BEDS = { x: -1.95, out: -0.35, turn: 0 } as const;
/** Those with a stretcher stop for whoever is to come too near to them within so many looks from now: longer than they take to stop, or to get all of the stretcher across somebody's way from where they stand. */
const LOOKS_AHEAD = 4 * LOOKS;
/** Once stopped, they go on only when the way will be free for this many looks more, or they would set off and stop again at every moment, their feet dragged along. */
const GOES_ON = LOOKS;
/** A bed nearer to a stretcher than this is that stretcher, in metres. */
const SAME_PLACE = 0.2;
const BEARERS = ["front", "rear"] as const;

/** What goes on round somebody who is brought home, one after another. */
type Doing = "waits" | "carried" | "blessed" | "buried" | "over";

interface Homecomer {
  readonly brought: Brought;
  readonly bearers: Bearers<string>;
  /** Which of the bearers come from the camp, and whether they have been sent up to the gate of Hell yet; the others come out of it with them. */
  readonly fromCamp: readonly string[];
  readonly isSentFor: boolean;
  readonly carrying: Carrying | null;
  readonly doing: Doing;
  /** For how long they have been blessed, in seconds. */
  readonly since: number;
}

/**
 * Those who fell, brought home from the gate of Hell on stretchers: the wounded to their beds, the dead to the
 * cemetery, where a grave is dug for each while they are on their way, the priest blesses them and the grave is filled in.
 * All of that goes on by itself: nobody waits for it.
 */
export class Homecoming {
  private readonly paths: HomecomingPaths;
  private readonly digging: Gravedigging;
  private comers: readonly Homecomer[] = [];
  /** How long ago those who carry last looked out for others, in seconds, and whether they do now: every frame would be a waste. */
  private sinceLook = 0;
  private isLookingOut = false;
  /** Whether whoever looks after the wounded has been told to make room for the stretchers. */
  private isRoomMade = false;

  constructor(paths: HomecomingPaths) {
    this.paths = paths;
    this.digging = new Gravedigging(paths.goings, () => paths.helpers().gravedigger);
  }

  /**
   * Has these brought home, those bound for a bed first, each by two of these `hands`, and says who is: nobody where there
   * are no two. Where there are fewer hands than all of them need, whoever isn't dead is left to walk, and the same two go
   * back for the next of the dead.
   */
  bring(brought: readonly Brought[], hands: Hands): readonly string[] {
    const pairs = pairsOf(hands).slice(0, AT_ONCE);
    const walk = Math.max(0, brought.length - pairs.length);
    const carried = pairs.length === 0 ? [] : brought.filter((each, index) => "grave" in each || index >= walk);
    const comers = carried.map((each, index): Homecomer => {
      const bearers = pairs[index % pairs.length] as Bearers<string>;
      const isFirst = index < pairs.length;
      return { brought: each, bearers, fromCamp: [bearers.front, bearers.rear].filter((id) => !isFirst || hands.inCamp.includes(id)), isSentFor: false, carrying: null, doing: "waits", since: 0 };
    });
    this.comers = [...this.comers, ...comers];
    for (const { brought: { id } } of comers) this.lend(id);
    for (const { bearers, fromCamp } of comers.slice(0, pairs.length)) for (const bearer of BEARERS) if (!fromCamp.includes(bearers[bearer])) this.lend(bearers[bearer]);
    this.seeToGraves();
    return comers.map(({ brought: { id } }) => id);
  }

  /** Goes on only with those who are still to be brought to the same place, by two who still can. The rest are where they belong from now on, with nothing more to be seen of how they get there. */
  keepOnly(isStillBrought: (brought: Brought) => boolean, canCarry: (id: string) => boolean): void {
    const goesOn = ({ brought, bearers, doing }: Homecomer) => doing === "over" || (isStillBrought(brought) && (doing === "buried" || BEARERS.every((bearer) => canCarry(bearers[bearer]))));
    const all = this.comers;
    if (all.every(goesOn)) return;
    this.comers = all.filter(goesOn);
    for (const [index, comer] of all.entries()) if (!goesOn(comer)) this.callOff(comer, all.slice(0, index).filter(goesOn));
    const { priest, carer } = this.paths.helpers();
    for (const helper of [priest, carer]) this.dismiss(helper);
    this.seeToGraves();
  }

  /** Has it all be over at once: everybody is where they belong. */
  end(): void {
    for (const { brought, bearers } of this.comers) for (const id of [brought.id, bearers.front, bearers.rear]) this.paths.goings.putInPlace(id);
    if (this.comers.length > 0) { for (const helper of Object.values(this.paths.helpers())) if (helper !== null) this.paths.goings.putInPlace(helper); }
    this.comers = [];
    this.seeToGraves();
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    this.sinceLook += seconds;
    this.isLookingOut = this.sinceLook >= 1 / LOOKS;
    if (this.isLookingOut) this.sinceLook = 0;
    for (const [index, comer] of this.comers.entries()) this.replace(index, this.goneOn(comer, index, seconds));
    this.comers = this.comers.filter((comer) => comer.doing !== "over" || this.isLainOn(comer));
    this.seeToGraves();
    this.digging.pass(seconds);
    this.callCarer();
  }

  /** How somebody is who is carried or carries; null for anybody else, for whoever hasn't come out of the gate yet, for whoever lies in a bed they were brought to, and for the dead once earth covers them. */
  stanceOf(id: string): Stance | null {
    const isAtIt = (comer: Homecomer) => comer.doing === "carried" || comer.doing === "blessed" || (comer.brought.id === id && this.isLowered(comer));
    return this.comers.filter(isAtIt).map(({ carrying }) => carrying?.stanceOf(id) ?? null).find((stance) => stance !== null) ?? null;
  }

  /** What whoever digs does at every moment of it, so that the spade goes with the earth; null for anybody else, and while nobody digs. */
  digs(id: string): Pose | null {
    return this.digging.poseOf(id);
  }

  /** The stretchers seen in the camp. One that somebody was laid down on stays there as their bed, and one let down into a grave is buried with them. */
  get litters(): readonly Litter[] {
    return this.comers.flatMap((comer) => (comer.carrying && ("bed" in comer.brought || comer.doing === "carried" || this.isLowered(comer)) ? [comer.carrying.litter] : []));
  }

  /** The room of the stretchers that stand somewhere for a while, or are going to, with their bearers. */
  get rooms(): readonly Room[] {
    return this.comers.flatMap(({ carrying, doing }) => (carrying && (doing === "carried" || doing === "blessed") ? roomOfStand(carrying) : []));
  }

  /** Whether a stretcher stands there in place of a bed, or is on its way there. */
  isBed(bed: Standing): boolean {
    return this.comers.some(({ brought }) => "bed" in brought && apart(brought.bed, bed) < SAME_PLACE);
  }

  /** The graves of those who are still to be buried, by their numbers, and how far the work at each has got. */
  get graves(): ReadonlyMap<number, GraveWork> {
    return this.digging.graves;
  }

  /** Whether somebody lies in their grave, still to be seen there. */
  private isLowered({ brought, doing }: Homecomer): boolean {
    return "grave" in brought && (doing === "blessed" || (doing === "buried" && !isCovered(this.graves.get(brought.grave) ?? UNTOUCHED)));
  }

  /** Whether anything is still going on. */
  get isGoingOn(): boolean {
    return this.comers.some(({ doing }) => doing !== "over");
  }

  /** Whether somebody is on their way home, or about to be, or isn't buried yet. */
  isCarried(id: string): boolean {
    return this.comers.some(({ brought, doing }) => brought.id === id && doing !== "over");
  }

  /** Whether somebody carries now, or is about to. */
  isBusy(id: string): boolean {
    return this.comers.some((comer) => isAtWork(comer) && isBearer(comer, id));
  }

  /** Whether the bed somebody was brought on is still out: a sleeper who gets up leaves it. */
  private isLainOn({ brought }: Homecomer): boolean {
    return "bed" in brought && this.paths.goings.bedsOut.some((bed) => apart(bed, brought.bed) < SAME_PLACE);
  }

  private replace(index: number, comer: Homecomer): void {
    if (this.comers[index] !== comer) this.comers = this.comers.with(index, comer);
  }

  private goneOn(comer: Homecomer, index: number, seconds: number): Homecomer {
    if (comer.doing === "waits") return this.setOff(comer, index);
    if (comer.doing === "carried") return this.carried(comer, index, seconds);
    if (comer.doing === "blessed") return this.blessed(comer, seconds);
    return comer.doing === "buried" ? this.buried(comer) : comer;
  }

  /** They come out of the gate behind those who walk, once their bearers are there, with their moves at hand, and those before them are far enough ahead. Nobody is seen to be brought by bearers whose moves can't be had. */
  private setOff(comer: Homecomer, index: number): Homecomer {
    const { brought, bearers, fromCamp, isSentFor } = comer;
    // All are asked for at once, so that nobody waits for one after another.
    const isReady = [this.paths.hasReady(brought.id, liesIn("grave" in brought)), ...BEARERS.map((bearer) => this.paths.hasReady(bearers[bearer], movesOf(bearer).all))].every(Boolean);
    const earlier = this.comers.slice(0, index);
    const before = earlier.at(-1);
    if (before && before.doing !== "over" && (before.carrying?.gone ?? 0) < BEHIND) return comer;
    if (fromCamp.length > 0 && !isSentFor) {
      if (earlier.some((other) => haveSameBearers(other, comer))) return comer;
      const start = startOf(this.paths.plan);
      for (const bearer of BEARERS) if (fromCamp.includes(bearers[bearer])) this.paths.goings.send(bearers[bearer], { ...start[bearer], doing: "stand" });
      return { ...comer, isSentFor: true };
    }
    if (!isReady || !fromCamp.every((id) => this.paths.goings.isInPlace(id)) || !this.isGateFree(index)) return comer;
    const steps = { front: this.paths.stepsOf(bearers.front, "front"), rear: this.paths.stepsOf(bearers.rear, "rear") };
    if (!steps.front || !steps.rear) {
      this.callOff(comer, earlier);
      return { ...comer, doing: "over" };
    }
    for (const bearer of BEARERS) this.lend(bearers[bearer]);
    const carrying = new Carrying({ id: brought.id, isDead: "grave" in brought }, bearers, this.routeOf(comer, index), { front: steps.front, rear: steps.rear });
    this.clearTheWay(carrying);
    return { ...comer, carrying, doing: "carried" };
  }

  /** Which way somebody is brought, round what is there now, from the gate of Hell or from where they have come to. */
  private routeOf(comer: Homecomer, index: number, gone?: Gone): Route {
    const { brought } = comer;
    const { plan } = this.paths;
    const around = this.paths.inTheWayOf(brought.id);
    const inLine = this.boundLike(comer, index).filter(({ doing }) => doing !== "over").length;
    const behind = Math.max(0, inLine - 1) * BEHIND;
    return "grave" in brought ? wayToGrave(plan, graveOf(brought.grave), around, behind, gone) : wayToBed(plan, brought.bed, around, inLine > 0 ? behind : null, gone);
  }

  /** Whether everybody who walks home is out of the gate of Hell, and far enough from it for a stretcher to follow. */
  private isGateFree(index: number): boolean {
    const { front, rear } = startOf(this.paths.plan);
    return !this.paths.goings.isAnybodyToCome && this.isFree([front, rear].map((at) => Array.from({ length: LOOKS_AHEAD }, () => at)), index);
  }

  private carried(comer: Homecomer, index: number, seconds: number): Homecomer {
    const { brought, bearers, carrying } = comer;
    const { goings } = this.paths;
    if (!carrying) return comer;
    if (this.isLookingOut) this.lookOut(comer, carrying, index);
    const [was, wasDown] = [carrying.isThere, carrying.isDown];
    carrying.pass(seconds);
    if ("grave" in brought && carrying.isThere && !was) this.callPriest(brought.grave);
    if ("bed" in brought && carrying.isDown && !wasDown) goings.giveBack(brought.id, true);
    if (!carrying.isOver) return comer;
    if ("grave" in brought) return { ...comer, doing: "blessed", since: 0 };
    this.letGo(bearers);
    return { ...comer, doing: "over" };
  }

  /** They go on from where they wait once it is their turn and the way is free, and stop for whoever crosses it. */
  private lookOut(comer: Homecomer, carrying: Carrying, index: number): void {
    if (carrying.isHeldUp && this.isLetIn(comer, index) && this.mayGoOn(comer, carrying, index, Infinity, "letThrough")) {
      carrying.letThrough();
      this.clearTheWay(carrying);
    }
    if (carrying.isYielding) {
      if (!carrying.isStopped || !this.mayGoOn(comer, carrying, index, LOOKS_AHEAD + GOES_ON, "goOn")) return;
    } else if (carrying.isThere || this.isFree(carrying.ahead(LOOKS_AHEAD, "goOn"), index)) return;
    carrying.giveWay(!carrying.isYielding);
    this.clearTheWay(carrying);
  }

  /** Whether those who wait may go on so far now. Before they do, they look for a way round what has come to stand on theirs meanwhile: only then, as that takes a while. */
  private mayGoOn(comer: Homecomer, carrying: Carrying, index: number, ...ahead: Parameters<Carrying["ahead"]>): boolean {
    const isFree = () => this.isFree(carrying.ahead(...ahead), index);
    if (!isFree()) return false;
    const { soFar } = carrying;
    if (soFar) carrying.turnTo(this.routeOf(comer, index, soFar));
    return isFree();
  }

  /** Whoever sets off from now on waits for this stretcher to go by; one that stands for somebody is gone round instead, also by those already on their way. */
  private clearTheWay(carrying: Carrying): void {
    for (const room of roomOfStand(carrying)) this.paths.goings.standsInTheWay(room);
    this.paths.goings.giveWayTo(`stretcher of ${carrying.carried.id}`, carrying.isYielding ? [] : carrying.ahead(), BY_STRETCHER);
  }

  /** Those brought before somebody to the same kind of place: a bed or a grave. */
  private boundLike({ brought }: Homecomer, index: number): readonly Homecomer[] {
    return this.comers.slice(0, index).filter((other) => "grave" in other.brought === "grave" in brought);
  }

  /** Whether it is somebody's turn: whoever is brought to a bed before them lies in it, or the grave before theirs is filled in and theirs is dug, and their bearers are on their way back. */
  private isLetIn(comer: Homecomer, index: number): boolean {
    const isDug = !("grave" in comer.brought) || this.digging.isDug(comer.brought.grave);
    return isDug && this.boundLike(comer, index).every(({ bearers, doing }) => doing === "over" && !BEARERS.some((bearer) => this.paths.goings.isToBeSent(bearers[bearer])));
  }

  /** Whether nobody on the move, nor any stretcher that set off before this one, comes too near to one that goes these ways from now on. */
  private isFree(tracks: readonly Track[], index: number): boolean {
    const looks = Math.max(...tracks.map(({ length }) => length));
    const stretchers = this.comers.slice(0, index).flatMap(({ carrying, doing }) => (carrying && (doing === "carried" || doing === "blessed") ? carrying.ahead(looks) : []));
    const take = (track: Track): Takes => takesAlong(track, BY_STRETCHER);
    const ours = tracks.map(take);
    return ![...this.paths.goings.takesAhead(looks), ...stretchers.map(take)].some((other) => ours.some((track) => willMeet(track, other)));
  }

  /** Tells whoever digs whose graves there is work at. */
  private seeToGraves(): void {
    this.digging.see(this.comers.flatMap(({ brought, doing }) => ("grave" in brought && doing !== "over" ? [{ grave: brought.grave, isLaid: doing === "buried" }] : [])));
  }

  /** Whoever looks after the wounded is out of the way of the stretchers until the last of them stands by the others. */
  private callCarer(): void {
    const { carer } = this.paths.helpers();
    const kneels = carer === null ? null : this.paths.goings.ownPlaceOf(carer);
    const isRoomNeeded = this.comers.some(({ brought, doing }) => "bed" in brought && doing !== "over");
    if (carer === null || !kneels || !(isRoomNeeded || this.isRoomMade)) return;
    this.isRoomMade = isRoomNeeded;
    this.paths.goings.send(carer, isRoomNeeded ? { ...besideOf(kneels, OFF_THE_BEDS), doing: "stand" } : null);
  }

  /** The bearers stand by until the priest has come and is done. */
  private blessed(comer: Homecomer, seconds: number): Homecomer {
    const { priest } = this.paths.helpers();
    if (priest !== null && !this.paths.goings.isInPlace(priest)) return comer;
    const since = comer.since + seconds;
    if (priest !== null && since < BLESSING.takes) return { ...comer, since };
    this.dismiss(priest);
    this.letGo(comer.bearers);
    return { ...comer, doing: "buried" };
  }

  private buried(comer: Homecomer): Homecomer {
    return "grave" in comer.brought && this.digging.isFilled(comer.brought.grave) ? { ...comer, doing: "over" } : comer;
  }

  private callPriest(grave: number): void {
    const { priest } = this.paths.helpers();
    if (priest !== null) this.paths.goings.send(priest, { ...besideOf(graveOf(grave), BLESSING.at), doing: "bless" });
  }

  private dismiss(id: string | null): void {
    if (id !== null) this.paths.goings.send(id, null);
  }

  private lend(id: string): void {
    this.paths.goings.lend(id, () => this.stanceOf(id));
  }

  /** Has somebody be where they were to be brought. Their bearers stay with whom they carry of those brought `earlier`, if anybody. */
  private callOff(comer: Homecomer, earlier: readonly Homecomer[]): void {
    if (!earlier.some((other) => haveSameBearers(other, comer))) this.letGo(comer.bearers);
    this.paths.goings.putInPlace(comer.brought.id);
  }

  /** The bearers go back to where they belong. */
  private letGo(bearers: Bearers<string>): void {
    for (const bearer of BEARERS) {
      this.paths.goings.giveBack(bearers[bearer]);
      this.paths.goings.send(bearers[bearer], null);
    }
  }
}

/** Two for each stretcher: those at the gate of Hell together, and those in the camp; one of each only where there are no others. */
function pairsOf({ atGate, inCamp }: Hands): readonly Bearers<string>[] {
  const inTwos = (ids: readonly string[]) => Array.from({ length: Math.floor(ids.length / 2) }, (_, pair) => ({ front: ids[pair * 2] as string, rear: ids[pair * 2 + 1] as string }));
  const pairs = [...inTwos(atGate), ...inTwos(inCamp)];
  return pairs.length > 0 ? pairs : inTwos([...atGate, ...inCamp]);
}

/** Whether two have still to carry somebody, or stand by them, and whether somebody is one of those two. */
const isAtWork = ({ doing }: Homecomer): boolean => doing === "waits" || doing === "carried" || doing === "blessed";
const isBearer = ({ bearers }: Homecomer, id: string): boolean => bearers.front === id || bearers.rear === id;
const haveSameBearers = (one: Homecomer, other: Homecomer): boolean => isAtWork(one) && (isBearer(one, other.bearers.front) || isBearer(one, other.bearers.rear));

/** The room of a stretcher that stands somewhere for a while, or is going to, with its bearers; none while it goes by. */
const roomOfStand = ({ stand }: Carrying): readonly Room[] => (stand ? [BY_STRETCHER.map((slice) => ({ ...slice, ...stand }))] : []);
